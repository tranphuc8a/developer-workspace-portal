import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DetachedProcessDriver, UNKNOWN_EXIT_SIGNAL } from '../../src/process/detached-runner';
import type { ProcessCommand } from '../../src/host';

const posix = process.platform !== 'win32';

function command(script: string): ProcessCommand {
  return {
    executable: 'sh',
    args: ['-c', script],
    cwd: process.cwd(),
    env: { PATH: process.env.PATH ?? '' },
    useShell: false,
  };
}

function collector() {
  const chunks: { text: string; stream: string }[] = [];
  return {
    chunks,
    handler: (text: string, stream = 'stdout') => void chunks.push({ text, stream }),
    text: (stream: string) =>
      chunks
        .filter((c) => c.stream === stream)
        .map((c) => c.text)
        .join(''),
  };
}

async function until(check: () => boolean, timeoutMs = 4000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() > deadline) throw new Error('condition not reached in time');
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

describe.runIf(posix)('DetachedProcessDriver', () => {
  let directory: string;
  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'dwp-detached-'));
  });
  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  it('delivers stdout and stderr, reports the exit code and removes its files', async () => {
    const driver = new DetachedProcessDriver({ directory, pollMs: 10 });
    const output = collector();
    const identity = await driver.start(command('echo out; echo err >&2; exit 3'), output.handler);
    expect(await driver.waitForExit(identity)).toEqual({ exitCode: 3, signal: null });
    expect(output.text('stdout')).toBe('out\n');
    expect(output.text('stderr')).toBe('err\n');
    expect(readdirSync(directory)).toEqual([]);
    expect(await driver.inspect()).toEqual([]);
  });

  it('runs a shell command line when useShell is set', async () => {
    const driver = new DetachedProcessDriver({ directory, pollMs: 10 });
    const output = collector();
    const identity = await driver.start(
      { ...command(''), executable: 'echo', args: ['a', '&&', 'echo', 'b'], useShell: true },
      output.handler,
    );
    expect((await driver.waitForExit(identity)).exitCode).toBe(0);
    expect(output.text('stdout')).toBe('a\nb\n');
  });

  it('rejects a missing working directory and reports a missing executable as exit 127', async () => {
    const driver = new DetachedProcessDriver({ directory, pollMs: 10 });
    await expect(
      driver.start({ ...command('true'), cwd: join(directory, 'nope') }),
    ).rejects.toThrow();
    const identity = await driver.start({
      ...command(''),
      executable: 'dwp-no-such-binary',
      args: [],
    });
    expect((await driver.waitForExit(identity)).exitCode).toBe(127);
  });

  it('a later driver adopts the process: output continues without replay and the exit code is read', async () => {
    const first = new DetachedProcessDriver({ directory, pollMs: 10 });
    const before = collector();
    const identity = await first.start(
      command('echo one; sleep 0.5; echo two; exit 4'),
      before.handler,
    );
    await until(() => before.text('stdout') === 'one\n');
    first.detach(identity);
    expect(await first.inspect()).toEqual([]);

    const second = new DetachedProcessDriver({ directory, pollMs: 10 });
    const after = collector();
    expect(await second.adopt(identity, after.handler)).toBe(true);
    expect(await second.waitForExit(identity)).toEqual({ exitCode: 4, signal: null });
    expect(after.text('stdout')).toBe('two\n');
    expect(before.text('stdout')).toBe('one\n');
    expect(readdirSync(directory)).toEqual([]);
  });

  it('keeps what was written while no backend was following', async () => {
    const first = new DetachedProcessDriver({ directory, pollMs: 10 });
    const identity = await first.start(command('sleep 0.2; echo late; sleep 0.4'));
    first.detach(identity);
    await new Promise((resolve) => setTimeout(resolve, 350));
    const second = new DetachedProcessDriver({ directory, pollMs: 10 });
    const output = collector();
    expect(await second.adopt(identity, output.handler)).toBe(true);
    expect((await second.waitForExit(identity)).exitCode).toBe(0);
    expect(output.text('stdout')).toBe('late\n');
  });

  it('stops an adopted process tree and reports an unknown exit', async () => {
    const first = new DetachedProcessDriver({ directory, pollMs: 10 });
    const identity = await first.start(command('sleep 30 & sleep 30'));
    first.detach(identity);
    const second = new DetachedProcessDriver({ directory, pollMs: 10 });
    expect(await second.adopt(identity)).toBe(true);
    await second.stop(identity, 50);
    expect(await second.waitForExit(identity)).toEqual({
      exitCode: null,
      signal: UNKNOWN_EXIT_SIGNAL,
    });
  });

  it('does not adopt a finished process, a reused pid or one without a start time', async () => {
    const driver = new DetachedProcessDriver({ directory, pollMs: 10 });
    const identity = await driver.start(command('true'));
    await driver.waitForExit(identity);
    const other = new DetachedProcessDriver({ directory, pollMs: 10 });
    expect(await other.adopt(identity)).toBe(false);
    expect(await other.adopt({ ...identity, pid: process.pid, startTicks: 1 })).toBe(false);
    const { startTicks: _ignored, ...withoutTicks } = { ...identity, pid: process.pid };
    void _ignored;
    expect(await other.adopt(withoutTicks)).toBe(false);
  });

  it('empties a fully read output file that grew past the limit', async () => {
    const driver = new DetachedProcessDriver({ directory, pollMs: 10, maxRawBytes: 1024 });
    const output = collector();
    const identity = await driver.start(
      command('i=0; while [ $i -lt 40 ]; do printf "%0100d\\n" $i; i=$((i+1)); sleep 0.01; done'),
      output.handler,
    );
    expect((await driver.waitForExit(identity)).exitCode).toBe(0);
    expect(output.text('stdout').split('\n').filter(Boolean)).toHaveLength(40);
  });
});
