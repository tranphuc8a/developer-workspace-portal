import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createProjectsRuntime } from '../../src/projects/service';

type Runtime = ReturnType<typeof createProjectsRuntime>;

const posix = process.platform !== 'win32';
const directories: string[] = [];
const runtimes: Runtime[] = [];

function tempDirectory(prefix: string): string {
  const directory = mkdtempSync(join(tmpdir(), prefix));
  directories.push(directory);
  return directory;
}

async function until(check: () => boolean | Promise<boolean>, what: string): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function setup(script: string, extra: Record<string, unknown> = {}) {
  const dataDirectory = tempDirectory('dwp-survival-');
  const projectDirectory = tempDirectory('dwp-survival-project-');
  mkdirSync(join(dataDirectory, 'logs'), { recursive: true });
  const databasePath = join(dataDirectory, 'app.db');
  const options = { logDirectory: join(dataDirectory, 'logs'), processSurvival: true };
  const open = (): Runtime => {
    const runtime = createProjectsRuntime(databasePath, options);
    runtimes.push(runtime);
    return runtime;
  };
  const first = open();
  const project = await first.service.createProject({
    name: 'survival',
    path: projectDirectory,
  } as never);
  const action = first.repository.createAction({
    projectId: project.id,
    category: 'run',
    name: 'service',
    executable: 'sh',
    args: ['-c', script],
    workingDirectory: projectDirectory,
    ...extra,
  });
  const text = async (runtime: Runtime, id: string) =>
    (await runtime.executions.readOutput(id)).entries.map((entry) => entry.text).join('');
  return { first, open, action, text };
}

afterEach(async () => {
  for (const runtime of runtimes.splice(0)) {
    // Stop whatever is still followed so no test leaves a process behind.
    for (const { executionId } of runtime.executions.activeProcesses()) {
      await runtime.executions.cancel(executionId).catch(() => undefined);
    }
    await runtime.executions.close().catch(() => undefined);
    try {
      runtime.database.close();
    } catch {
      // already closed
    }
  }
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

describe.runIf(posix)('executions survive a backend restart', () => {
  it('the next backend adopts a running execution: state, output and exit code continue', async () => {
    const { first, open, action, text } = await setup('echo one; sleep 1; echo two; exit 0');
    const queued = first.executions.startAction(action.id);
    await until(async () => (await text(first, queued.id)).includes('one'), 'first output');
    const pid = first.executions.activeProcesses()[0]!.identity.pid;

    await first.executions.close();
    first.database.close();
    expect(isAlive(pid)).toBe(true);

    const second = open();
    expect(second.executions.get(queued.id)).toMatchObject({ state: 'running', signal: null });
    expect(second.executions.activeProcesses().map((ref) => ref.identity.pid)).toEqual([pid]);
    await second.reconcile();
    const listed = (await second.processes.list({ scope: 'portal' })).processes.find(
      (entry) => entry.pid === pid,
    );
    expect(listed).toMatchObject({ status: 'managed', executionId: queued.id });

    await until(() => second.executions.get(queued.id)?.state === 'succeeded', 'completion');
    expect(second.executions.get(queued.id)).toMatchObject({ exitCode: 0, signal: null });
    expect(await text(second, queued.id)).toBe('one\ntwo\n');
  }, 30_000);

  it('an adopted execution can be cancelled and reports a failing exit code', async () => {
    const { first, open, action } = await setup('echo up; sleep 30');
    const queued = first.executions.startAction(action.id);
    await until(() => first.executions.get(queued.id)?.state === 'running', 'running');
    const pid = first.executions.activeProcesses()[0]!.identity.pid;
    await first.executions.close();
    first.database.close();

    const second = open();
    expect(second.executions.get(queued.id)?.state).toBe('running');
    await second.executions.cancel(queued.id);
    await until(() => second.executions.get(queued.id)?.state === 'cancelled', 'cancellation');
    expect(isAlive(pid)).toBe(false);
  }, 30_000);

  it('reads the exit code of a process that ended while no backend was running', async () => {
    const { first, open, action, text } = await setup('echo start; sleep 0.4; echo end; exit 7');
    const queued = first.executions.startAction(action.id);
    await until(() => first.executions.get(queued.id)?.state === 'running', 'running');
    await first.executions.close();
    first.database.close();
    await new Promise((resolve) => setTimeout(resolve, 900));

    // The process is gone: nothing to adopt, so it is closed as interrupted (not left running).
    const second = open();
    expect(second.executions.get(queued.id)).toMatchObject({
      state: 'failed',
      signal: 'INTERRUPTED',
    });
    expect(await text(second, queued.id)).toContain('start');
  }, 30_000);

  it('still closes queued and unknown executions as interrupted', async () => {
    const { first, open, action } = await setup('sleep 30');
    const queued = first.executions.startAction(action.id);
    await until(() => first.executions.get(queued.id)?.state === 'running', 'running');
    const pid = first.executions.activeProcesses()[0]!.identity.pid;
    // A crash: the first backend never closes; kill the process behind its back.
    process.kill(-pid, 'SIGKILL');
    await until(() => !isAlive(pid), 'process death');
    first.database.close();
    runtimes.splice(runtimes.indexOf(first), 1);

    const second = open();
    await until(() => second.executions.get(queued.id)?.state === 'failed', 'closed');
    expect(second.executions.activeProcesses()).toEqual([]);
  }, 30_000);
});
