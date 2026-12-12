import { allocateLoopbackPort } from "./node-adapter";
import type { FailureReason, ProcessAdapter, ProcessHandle, ServiceDefinition, SpawnContext } from "./types";
import { makeFailure } from "./types";

export interface LaunchedService {
  handle: ProcessHandle;
  port?: number;
}

export type LaunchResult = { ok: true; launched: LaunchedService } | { ok: false; reason: FailureReason };

type ExitInfo = Awaited<ProcessHandle["exited"]>;

const DEFAULT_POLL_MS = 100;
const DEFAULT_START_TIMEOUT_MS = 30000;
const DEFAULT_STOP_TIMEOUT_MS = 5000;
const FORCE_KILL_WAIT_MS = 5000;
const CANCEL_CHECK_MS = 25;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function unrefTimer(timer: ReturnType<typeof setTimeout>): void {
  timer.unref?.();
}

function describeExit(info: ExitInfo | undefined): string {
  return `exit code ${info?.code} signal ${info?.signal}`;
}

export function delay(ms: number): Promise<void> {
  // Timer sengaja ref agar jeda restart tidak membuat proses utama keluar lebih dulu.
  return new Promise<void>((resolve) => {
    setTimeout(resolve, Math.max(0, ms));
  });
}

function delayUnref(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, Math.max(0, ms));
    unrefTimer(timer);
  });
}

export async function sleepCancellable(ms: number, signal: { cancelled: boolean }): Promise<boolean> {
  const end = Date.now() + ms;
  while (!signal.cancelled) {
    const remaining = end - Date.now();
    if (remaining <= 0) {
      return true;
    }
    await delay(Math.min(CANCEL_CHECK_MS, remaining));
  }
  return false;
}

async function waitForExit(handle: ProcessHandle, ms: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const exited = handle.exited.then(
    () => true,
    () => true,
  );
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), Math.max(0, ms));
    unrefTimer(timer);
  });
  try {
    return await Promise.race([exited, timeout]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

function safeKill(handle: ProcessHandle, signal: "SIGTERM" | "SIGKILL"): void {
  try {
    handle.kill(signal);
  } catch {
    // process already gone or not signalable
  }
}

export async function terminateHandle(handle: ProcessHandle, stopTimeoutMs: number): Promise<void> {
  safeKill(handle, "SIGTERM");
  if (await waitForExit(handle, stopTimeoutMs)) {
    return;
  }
  safeKill(handle, "SIGKILL");
  await waitForExit(handle, FORCE_KILL_WAIT_MS);
}

export async function launchService(definition: ServiceDefinition, adapter: ProcessAdapter): Promise<LaunchResult> {
  let port: number | undefined;
  if (definition.needsPort) {
    try {
      port = await allocateLoopbackPort();
    } catch (error) {
      return { ok: false, reason: makeFailure("port_unavailable", errorMessage(error)) };
    }
  }

  const env: Record<string, string> = port !== undefined ? { BINDER_SERVICE_PORT: String(port) } : {};
  const context: SpawnContext = { serviceId: definition.id, port, env };

  let handle: ProcessHandle;
  try {
    handle = await adapter.spawn(definition, context);
  } catch (error) {
    return { ok: false, reason: makeFailure("spawn_failed", errorMessage(error)) };
  }

  const launched: LaunchedService = { handle, port };
  const healthCheck = definition.healthCheck;

  if (!healthCheck) {
    // Tanpa health check, tunggu jendela singkat agar keluar segera dan galat spawn asinkron tertangkap.
    const settleMs = Math.min(50, definition.startTimeoutMs ?? 50);
    type EarlyExit = { exited: true; info: ExitInfo | undefined } | { exited: false; info: undefined };
    const exitedEarly: Promise<EarlyExit> = handle.exited.then(
      (info) => ({ exited: true, info }),
      () => ({ exited: true, info: undefined }),
    );
    const stillRunning: Promise<EarlyExit> = delay(settleMs).then(() => ({ exited: false, info: undefined }));
    const early = await Promise.race([exitedEarly, stillRunning]);
    if (early.exited) {
      return { ok: false, reason: makeFailure("process_exited", describeExit(early.info)) };
    }
    return { ok: true, launched };
  }

  const pollMs = definition.healthPollMs ?? DEFAULT_POLL_MS;
  const startTimeoutMs = definition.startTimeoutMs ?? DEFAULT_START_TIMEOUT_MS;
  const stopTimeoutMs = definition.stopTimeoutMs ?? DEFAULT_STOP_TIMEOUT_MS;

  let hasExited = false;
  let exitInfo: ExitInfo | undefined;
  handle.exited.then(
    (info) => {
      hasExited = true;
      exitInfo = info;
    },
    () => {
      hasExited = true;
    },
  );

  const deadline = Date.now() + startTimeoutMs;
  while (true) {
    if (hasExited) {
      return { ok: false, reason: makeFailure("process_exited", describeExit(exitInfo)) };
    }
    let healthy = false;
    try {
      const remainingBefore = Math.max(0, deadline - Date.now());
      healthy =
        (await Promise.race([
          healthCheck({ serviceId: definition.id, port, pid: handle.pid }),
          delayUnref(remainingBefore).then(() => false),
        ])) === true;
    } catch {
      healthy = false;
    }
    if (healthy) {
      return { ok: true, launched };
    }
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      break;
    }
    await delay(Math.min(pollMs, remaining));
  }

  await terminateHandle(handle, stopTimeoutMs);
  return {
    ok: false,
    reason: makeFailure("start_timeout", `service ${definition.id} not healthy within ${startTimeoutMs}ms`),
  };
}
