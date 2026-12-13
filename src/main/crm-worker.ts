// CRM worker runtime resolution and job client for the BINDER main process.
// The CRM worker is a Python sidecar. The app starts it as a child process.
// This module does not start the process. It only finds the files and talks HTTP.

import { join } from "node:path";

/** Shows where the Python runtime comes from. */
export type CrmWorkerRuntimeLabel = "bundled" | "development";

/** Describes how to start the worker. */
export interface CrmWorkerRuntime {
  pythonPath: string;
  entryPath: string;
  /** Root folder of the bundled Python. It is null in development. */
  bundleRoot: string | null;
  label: CrmWorkerRuntimeLabel;
}

/** Input for resolveCrmWorkerRuntime. All values come from the caller. */
export interface ResolveCrmWorkerInput {
  isPackaged: boolean;
  resourcesPath: string;
  platform: NodeJS.Platform;
  /** Path to the worker entry file in the repository. */
  devEntryPath: string;
  env: Record<string, string | undefined>;
  exists: (path: string) => boolean;
}

/** A job for the worker. The kind field is required. */
export interface CrmWorkerJob {
  kind: string;
  readonly [key: string]: unknown;
}

/** Job output fields. Each job kind documents its own fields. */
export interface CrmWorkerJobOutput {
  readonly [key: string]: unknown;
}

/** Result of a job. The error field holds a short code, not a body. */
export type CrmWorkerJobResult = { ok: true; result: CrmWorkerJobOutput } | { ok: false; error: string };

/** Worker health, parsed at the boundary. */
export interface CrmWorkerHealth {
  ok: boolean;
  service: string;
  gateway: string;
  runtime: string | null;
  python: string;
  counts: { leads: number; campaigns: number; waiting: number } | null;
  jobs: { done: number; refused: number };
  /** Queue runner counters. Running names the job kind, never a payload. */
  runner: {
    claimed: number;
    done: number;
    failed: number;
    paused: number;
    recovered: number;
    cycles: number;
    maxCycle: number;
    running: string | null;
    pollFailures: number;
    heartbeatFailures: number;
    health: string;
    backoffMs: number;
  };
}

interface JsonRecord {
  readonly [key: string]: unknown;
}

const DEFAULT_JOB_TIMEOUT_MS = 30000;
const HEALTH_TIMEOUT_MS = 2000;
const MAX_ERROR_LENGTH = 200;
const UNAVAILABLE_ERROR = "worker_unavailable";
const LOOPBACK_HOST = "127.0.0.1";

// Return the trimmed value. Return the fallback if the value is missing or empty.
function trimmedOr(value: string | undefined, fallback: string): string {
  if (typeof value !== "string") {
    return fallback;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

// Narrow an unknown value to a plain object.
function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Narrow an unknown value to a non-empty string of limited length.
function isBoundedString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_ERROR_LENGTH;
}

// Read a JSON body without throwing. Return null if it is not an object.
async function readJsonBody(response: Response): Promise<JsonRecord | null> {
  const body = await response.json().catch(() => null);
  return isRecord(body) ? body : null;
}

function numberField(record: JsonRecord, key: string): number {
  const value = record[key];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/**
 * Find the Python executable and the worker entry file.
 * Return null if a required file is missing.
 * A packaged app never uses the system Python.
 */
export function resolveCrmWorkerRuntime(input: ResolveCrmWorkerInput): CrmWorkerRuntime | null {
  if (input.isPackaged) {
    const bundleRoot = join(input.resourcesPath, "crm-worker");
    const pythonPath = join(bundleRoot, "bin", input.platform === "win32" ? "python.exe" : "python3");
    const entryPath = join(bundleRoot, "worker", "crm_worker.py");
    if (!input.exists(pythonPath) || !input.exists(entryPath)) {
      return null;
    }
    return { pythonPath, entryPath, bundleRoot, label: "bundled" };
  }

  // Development: use the system Python unless the developer sets an override.
  // The command name python3 is not a file path, so do not check it.
  const pythonPath = trimmedOr(input.env.BINDER_CRM_WORKER_PYTHON, "python3");
  const entryPath = trimmedOr(input.env.BINDER_CRM_WORKER_ENTRY, input.devEntryPath);
  if (!input.exists(entryPath)) {
    return null;
  }
  return { pythonPath, entryPath, bundleRoot: null, label: "development" };
}

/**
 * Build the environment variables for the worker process.
 * The result contains no secrets.
 */
export function crmWorkerEnv(runtime: CrmWorkerRuntime, platform: NodeJS.Platform): Record<string, string> {
  const env: Record<string, string> = {
    PYTHONDONTWRITEBYTECODE: "1",
    PYTHONNOUSERSITE: "1",
    PYTHONUTF8: "1",
  };
  if (runtime.bundleRoot !== null) {
    env.PYTHONHOME = runtime.bundleRoot;
    const libPath = join(runtime.bundleRoot, "lib");
    if (platform === "linux") {
      env.LD_LIBRARY_PATH = libPath;
    } else if (platform === "darwin") {
      env.DYLD_LIBRARY_PATH = libPath;
    }
  }
  return env;
}

/**
 * Send one job to the worker.
 * This function never throws.
 * The result never contains the token or the raw response body.
 */
export async function runCrmWorkerJob(input: {
  port: number;
  controlToken: string;
  job: CrmWorkerJob;
  timeoutMs?: number;
}): Promise<CrmWorkerJobResult> {
  try {
    const response = await fetch(`http://${LOOPBACK_HOST}:${input.port}/jobs`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${input.controlToken}`,
      },
      body: JSON.stringify(input.job),
      signal: AbortSignal.timeout(input.timeoutMs ?? DEFAULT_JOB_TIMEOUT_MS),
    });
    const body = await readJsonBody(response);
    if (!body) {
      return { ok: false, error: UNAVAILABLE_ERROR };
    }
    if (body.ok === true && isRecord(body.result)) {
      return { ok: true, result: body.result };
    }
    return {
      ok: false,
      error: isBoundedString(body.error) ? body.error : UNAVAILABLE_ERROR,
    };
  } catch {
    return { ok: false, error: UNAVAILABLE_ERROR };
  }
}

/**
 * Read the worker health data.
 * Return null if the request fails or the body is not an object.
 */
export async function readCrmWorkerHealth(port: number): Promise<CrmWorkerHealth | null> {
  try {
    const response = await fetch(`http://${LOOPBACK_HOST}:${port}/health`, {
      method: "GET",
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    if (!response.ok) {
      return null;
    }
    const body = await readJsonBody(response);
    if (!body || typeof body.service !== "string" || typeof body.gateway !== "string") return null;
    const counts = isRecord(body.counts)
      ? {
          leads: numberField(body.counts, "leads"),
          campaigns: numberField(body.counts, "campaigns"),
          waiting: numberField(body.counts, "waiting"),
        }
      : null;
    const jobs = isRecord(body.jobs) ? body.jobs : {};
    const runner = isRecord(body.runner) ? body.runner : {};
    return {
      ok: body.ok === true,
      service: body.service,
      gateway: body.gateway,
      runtime: typeof body.runtime === "string" ? body.runtime : null,
      python: typeof body.python === "string" ? body.python : "",
      counts,
      jobs: { done: numberField(jobs, "done"), refused: numberField(jobs, "refused") },
      runner: {
        claimed: numberField(runner, "claimed"),
        done: numberField(runner, "done"),
        failed: numberField(runner, "failed"),
        paused: numberField(runner, "paused"),
        recovered: numberField(runner, "recovered"),
        cycles: numberField(runner, "cycles"),
        maxCycle: numberField(runner, "maxCycle"),
        running: typeof runner.running === "string" ? runner.running : null,
        pollFailures: numberField(runner, "pollFailures"),
        heartbeatFailures: numberField(runner, "heartbeatFailures"),
        health: typeof runner.health === "string" ? runner.health : "unknown",
        backoffMs: numberField(runner, "backoffMs"),
      },
    };
  } catch {
    return null;
  }
}
