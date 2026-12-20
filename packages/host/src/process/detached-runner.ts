import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import {
  closeSync,
  existsSync,
  fstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  rmSync,
  truncateSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import type {
  ManagedProcessIdentity,
  OutputStream,
  ProcessCommand,
  ProcessDriver,
  ProcessExitResult,
  ProcessOutputHandler,
} from '../host';
import { readProcessStartTicks } from './inspector';

/**
 * POSIX process driver whose processes outlive the backend and can be followed again by the next
 * one (`adopt`). Three things make that possible:
 *
 * - **Output goes to files, not pipes.** The child writes stdout/stderr to append-only files in
 *   `directory`; the driver tails them. A pipe would break (SIGPIPE/EPIPE) when the backend exits,
 *   and whatever was written while no backend ran would be lost.
 * - **The read position is persisted** (`<id>.pos`), so a later backend continues where the previous
 *   one stopped instead of replaying or skipping output.
 * - **A tiny `sh` shim records the exit code** (`<id>.exit`), because only the parent can wait for
 *   a process: an adopted one is not our child, so its status is read from that file. The path is
 *   passed as `$0`, never through the environment of the command.
 *
 * The identity (pid + kernel start time) guards against pid reuse; a process without a readable
 * start time is never adopted.
 */

export interface DetachedProcessDriverOptions {
  /** Where the output, position and exit files live. Created when missing. */
  directory: string;
  /** How often the output files and adopted processes are checked. Default 80 ms. */
  pollMs?: number;
  /** A fully read output file larger than this is emptied. Default 8 MiB. */
  maxRawBytes?: number;
}

/** Runs the command given as arguments and stores its exit code in the file named by `$0`. */
const SHIM = '"$@"; code=$?; printf %s "$code" > "$0"; exit "$code"';
const READ_CHUNK_BYTES = 64 * 1024;
/** `ProcessExitResult.signal` of an adopted process that ended without leaving an exit code. */
export const UNKNOWN_EXIT_SIGNAL = 'UNKNOWN';

interface Tail {
  stream: OutputStream;
  path: string;
  fd: number;
  offset: number;
  decoder: StringDecoder;
}

interface Tracked {
  identity: ManagedProcessIdentity;
  completion: Promise<ProcessExitResult>;
  hasExited: boolean;
  tails: Tail[];
  onOutput: ProcessOutputHandler | undefined;
  timer: NodeJS.Timeout | undefined;
  /** Stops following without touching the process (backend shutdown). */
  release: () => void;
}

function isMissingProcessError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ESRCH';
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export class DetachedProcessDriver implements ProcessDriver {
  private readonly processes = new Map<string, Tracked>();
  private readonly directory: string;
  private readonly pollMs: number;
  private readonly maxRawBytes: number;

  constructor(options: DetachedProcessDriverOptions) {
    this.directory = options.directory;
    this.pollMs = options.pollMs ?? 80;
    this.maxRawBytes = options.maxRawBytes ?? 8 * 1024 * 1024;
    mkdirSync(this.directory, { recursive: true });
  }

  async start(
    command: ProcessCommand,
    onOutput?: ProcessOutputHandler,
  ): Promise<ManagedProcessIdentity> {
    if (!command.executable.trim()) {
      throw new TypeError('Process executable must not be empty.');
    }
    if (!command.cwd.trim()) {
      throw new TypeError('Process working directory must not be empty.');
    }
    const id = randomUUID();
    const files = this.filesOf(id);
    // Append mode: after the driver empties a fully read file the child keeps writing at its end.
    const out = openSync(files.out, 'a');
    const err = openSync(files.err, 'a');
    const inner = command.useShell
      ? ['/bin/sh', '-c', [command.executable, ...command.args].join(' ')]
      : [command.executable, ...command.args];
    let child;
    try {
      child = spawn('/bin/sh', ['-c', SHIM, files.exit, ...inner], {
        cwd: command.cwd,
        env: { ...command.env },
        detached: true,
        stdio: ['ignore', out, err],
      });
    } finally {
      closeSync(out);
      closeSync(err);
    }

    let resolveCompletion!: (result: ProcessExitResult) => void;
    const completion = new Promise<ProcessExitResult>((resolve) => {
      resolveCompletion = resolve;
    });
    try {
      await new Promise<void>((resolve, reject) => {
        child.once('spawn', resolve);
        child.once('error', reject);
      });
      if (child.pid === undefined) {
        throw new Error('The operating system did not assign a process ID.');
      }
    } catch (error) {
      this.removeFiles(id);
      throw error;
    }

    const startTicks = readProcessStartTicks(child.pid);
    const identity: ManagedProcessIdentity = {
      id,
      pid: child.pid,
      startedAt: Date.now(),
      commandHash: createHash('sha256')
        .update(
          JSON.stringify({ executable: command.executable, args: command.args, cwd: command.cwd }),
        )
        .digest('hex'),
      ...(startTicks === undefined ? {} : { startTicks }),
    };
    const tracked = this.track(identity, completion, onOutput, { out: 0, err: 0 });
    child.once('exit', (exitCode, signal) => {
      // Detached: the process and its files now belong to whoever adopts it.
      if (tracked.hasExited || this.processes.get(id) !== tracked) return;
      this.finish(tracked, { exitCode, signal }, resolveCompletion);
    });
    // The backend is shutting down and leaves the process running: let the event loop end.
    tracked.release = () => {
      this.stopFollowing(tracked);
      child.unref();
    };
    return identity;
  }

  /**
   * Follows a process started by a previous backend again: output continues from the stored
   * position and `waitForExit` resolves when it ends. Resolves false (nothing is tracked) when the
   * process is gone, its pid now belongs to another process, or its files are missing.
   */
  async adopt(identity: ManagedProcessIdentity, onOutput?: ProcessOutputHandler): Promise<boolean> {
    if (this.processes.has(identity.id)) return true;
    const files = this.filesOf(identity.id);
    if (!this.isAlive(identity) || !existsSync(files.out) || !existsSync(files.err)) return false;
    let resolveCompletion!: (result: ProcessExitResult) => void;
    const completion = new Promise<ProcessExitResult>((resolve) => {
      resolveCompletion = resolve;
    });
    const tracked = this.track(identity, completion, onOutput, this.readPositions(identity.id));
    const watch = setInterval(() => {
      if (tracked.hasExited || this.isAlive(identity)) return;
      clearInterval(watch);
      this.finish(tracked, this.readExit(identity.id), resolveCompletion);
    }, this.pollMs);
    tracked.release = () => {
      clearInterval(watch);
      this.stopFollowing(tracked);
    };
    return true;
  }

  /** Stops following `identity` without stopping the process, so a later backend can adopt it. */
  detach(identity: ManagedProcessIdentity): void {
    const tracked = this.processes.get(identity.id);
    if (!tracked || tracked.hasExited) return;
    this.drain(tracked);
    tracked.release();
    this.processes.delete(identity.id);
  }

  async waitForExit(identity: ManagedProcessIdentity): Promise<ProcessExitResult> {
    return this.requireTracked(identity).completion;
  }

  async stop(identity: ManagedProcessIdentity, gracePeriodMs: number): Promise<void> {
    if (!Number.isFinite(gracePeriodMs) || gracePeriodMs < 0) {
      throw new RangeError('Process grace period must be a non-negative number.');
    }
    const tracked = this.requireTracked(identity);
    this.signalGroup(identity.pid, 'SIGTERM');
    if (gracePeriodMs > 0) await delay(gracePeriodMs);
    this.signalGroup(identity.pid, 'SIGKILL');
    await tracked.completion;
  }

  async inspect(): Promise<readonly ManagedProcessIdentity[]> {
    return [...this.processes.values()]
      .filter(({ hasExited }) => !hasExited)
      .map(({ identity }) => identity);
  }

  // --- internals --------------------------------------------------------------------------------

  private filesOf(id: string): { out: string; err: string; exit: string; pos: string } {
    const base = join(this.directory, id);
    return { out: `${base}.out`, err: `${base}.err`, exit: `${base}.exit`, pos: `${base}.pos` };
  }

  private removeFiles(id: string): void {
    for (const path of Object.values(this.filesOf(id))) rmSync(path, { force: true });
  }

  private track(
    identity: ManagedProcessIdentity,
    completion: Promise<ProcessExitResult>,
    onOutput: ProcessOutputHandler | undefined,
    positions: { out: number; err: number },
  ): Tracked {
    const files = this.filesOf(identity.id);
    const tail = (stream: OutputStream, path: string, offset: number): Tail => ({
      stream,
      path,
      fd: openSync(path, 'r'),
      offset,
      decoder: new StringDecoder('utf8'),
    });
    const tracked: Tracked = {
      identity,
      completion,
      hasExited: false,
      tails: [tail('stdout', files.out, positions.out), tail('stderr', files.err, positions.err)],
      onOutput,
      timer: undefined,
      release: () => this.stopFollowing(tracked),
    };
    tracked.timer = setInterval(() => this.drain(tracked), this.pollMs);
    this.processes.set(identity.id, tracked);
    return tracked;
  }

  /** Reads everything new from both output files and remembers how far it got. */
  private drain(tracked: Tracked): void {
    let advanced = false;
    for (const tail of tracked.tails) {
      let size: number;
      try {
        size = fstatSync(tail.fd).size;
      } catch {
        continue;
      }
      if (size < tail.offset) tail.offset = 0;
      const buffer = Buffer.allocUnsafe(READ_CHUNK_BYTES);
      while (tail.offset < size) {
        const read = readSync(tail.fd, buffer, 0, READ_CHUNK_BYTES, tail.offset);
        if (read <= 0) break;
        tail.offset += read;
        advanced = true;
        const text = tail.decoder.write(buffer.subarray(0, read));
        if (text.length > 0) this.emit(tracked, text, tail.stream);
      }
      // Everything was read: empty a large file so a long-running service cannot fill the disk.
      if (tail.offset >= this.maxRawBytes) {
        try {
          if (fstatSync(tail.fd).size === tail.offset) {
            truncateSync(tail.path, 0);
            tail.offset = 0;
          }
        } catch {
          // keep the file; it is emptied on a later pass
        }
      }
    }
    if (advanced) this.writePositions(tracked);
  }

  private emit(tracked: Tracked, text: string, stream: OutputStream): void {
    try {
      tracked.onOutput?.(text, stream);
    } catch {
      // a failing consumer must not stop the tail
    }
  }

  private writePositions(tracked: Tracked): void {
    const [out, err] = tracked.tails;
    try {
      writeFileSync(
        this.filesOf(tracked.identity.id).pos,
        JSON.stringify({ out: out?.offset ?? 0, err: err?.offset ?? 0 }),
      );
    } catch {
      // without a stored position a later backend replays the file from its start
    }
  }

  private readPositions(id: string): { out: number; err: number } {
    try {
      const parsed = JSON.parse(readFileSync(this.filesOf(id).pos, 'utf8')) as Record<
        string,
        unknown
      >;
      const number = (value: unknown) =>
        typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : 0;
      return { out: number(parsed.out), err: number(parsed.err) };
    } catch {
      return { out: 0, err: 0 };
    }
  }

  private readExit(id: string): ProcessExitResult {
    try {
      const text = readFileSync(this.filesOf(id).exit, 'utf8').trim();
      if (/^\d{1,3}$/.test(text)) return { exitCode: Number(text), signal: null };
    } catch {
      // no exit file: the shim was killed before it could write one
    }
    return { exitCode: null, signal: UNKNOWN_EXIT_SIGNAL };
  }

  private isAlive(identity: ManagedProcessIdentity): boolean {
    if (identity.startTicks === undefined) return false;
    return readProcessStartTicks(identity.pid) === identity.startTicks;
  }

  private stopFollowing(tracked: Tracked): void {
    if (tracked.timer) clearInterval(tracked.timer);
    tracked.timer = undefined;
    for (const tail of tracked.tails) {
      try {
        closeSync(tail.fd);
      } catch {
        // already closed
      }
    }
    tracked.tails = [];
  }

  private finish(
    tracked: Tracked,
    result: ProcessExitResult,
    resolve: (result: ProcessExitResult) => void,
  ): void {
    tracked.hasExited = true;
    this.drain(tracked);
    for (const tail of tracked.tails) {
      const rest = tail.decoder.end();
      if (rest.length > 0) this.emit(tracked, rest, tail.stream);
    }
    tracked.release();
    this.removeFiles(tracked.identity.id);
    resolve(result);
  }

  private requireTracked(identity: ManagedProcessIdentity): Tracked {
    const tracked = this.processes.get(identity.id);
    if (!tracked || tracked.identity.pid !== identity.pid) {
      throw new Error(`Process ${identity.id} is not managed by this process driver.`);
    }
    return tracked;
  }

  private signalGroup(pid: number, signal: NodeJS.Signals): void {
    try {
      process.kill(-pid, signal);
    } catch (error) {
      if (!isMissingProcessError(error)) throw error;
    }
  }
}
