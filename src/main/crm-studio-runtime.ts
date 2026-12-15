// The local CRM Studio runtime, owned by the Electron main process.
//
// One runtime per computer. It constructs the PGlite database service and the
// supervisor, registers the five services in dependency order, and stops them
// in reverse order on app shutdown. Activation is local only: the bundled
// services run on this computer, so a joined server never shows this panel as
// if it controlled the joined host.
//
// Graph, in start order: crm-database (in process), crm-worker (child),
// crm-gateway (the in process database gateway endpoint), crm-whatsapp (the
// WAHA NOWEB sidecar child), crm-studio-ui (child), crm-mcp (the Python
// sidecar that hosts the six CRM MCP plugins, 39 tools).
// Children reach the database only through the gateway. Activation starts
// the WhatsApp gateway process only; it creates no session and pairs no
// number.
//
// The licence gate runs before any service starts. A refusal starts nothing
// and reports `license-expired`. Status payloads carry state, reason codes,
// and service states only. No licence key, token, account handle, or path.

import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFile, mkdir, readdir, readFile, rename, stat } from "node:fs/promises";
import { join } from "node:path";
import type {
  CrmBatchActionInput,
  CrmBatchActionResult,
  CrmBatchesStatus,
  CrmCancelJobInput,
  CrmCancelJobResult,
  CrmJobsStatus,
  CrmKillSwitchInput,
  CrmLicenceSaveResult,
  CrmLicenceStatus,
  CrmMcpPluginReason,
  CrmMcpPluginsStatus,
  CrmMigrationStatus,
  CrmPaymentApplications,
  CrmPlanBatchesInput,
  CrmPlanBatchesResult,
  CrmPostingIdInput,
  CrmPostingInput,
  CrmPostingResult,
  CrmPostingStatus,
  CrmPostingUpdateInput,
  CrmResetScrapeResult,
  CrmRunTundaSweepResult,
  CrmScrapeAllResult,
  CrmScrapeCredentialDeleteResult,
  CrmScrapeCredentialInput,
  CrmScrapeCredentialSaveResult,
  CrmScrapeCredentialSource,
  CrmScrapeCredentialsStatus,
  CrmScrapeCredentialTestResult,
  CrmScrapeResetStatus,
  CrmScrapeSettingsInput,
  CrmScrapeSettingsStatus,
  CrmSendGateInput,
  CrmStudioActionResult,
  CrmStudioDraftInput,
  CrmStudioLeadDetail,
  CrmStudioLeadSegmentInput,
  CrmStudioLeads,
  CrmStudioLeadsInput,
  CrmStudioOverview,
  CrmStudioReason,
  CrmStudioSetStageInput,
  CrmStudioStatus,
  CrmTundaSweepStatus,
  CrmWhatsappLinkStatus,
  McpServerConfig,
} from "@openbot/contracts/ipc";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { redactText, registerSecretValue } from "@openbot/logging";
import {
  type CrmDatabase,
  CrmDatabaseError,
  createCrmDatabase,
} from "../../plugins/crm-studio/foundation/database/src/index";
import {
  type ProcessHandle,
  type ServiceDefinition,
  Supervisor,
} from "../../plugins/crm-studio/foundation/supervisor/index";
import {
  approveCrmBatches,
  emptyCrmBatchesStatus,
  planCrmBatches,
  readCrmBatchesStatus,
  setCrmKillSwitch,
} from "./crm-batches";
import { CrmDatabaseGateway } from "./crm-database-gateway";
import {
  type CrmEnqueueResult,
  cancelCrmJob,
  emptyCrmJobsStatus,
  emptyCrmScrapeResetStatus,
  emptyCrmScrapeSettingsStatus,
  enqueueCrmJob,
  readCrmJobsStatus,
  readCrmScrapeResetStatus,
  readCrmScrapeSettings,
  resetCrmScrape,
  scrapeAllCrmJobs,
  setCrmScrapeSettings,
} from "./crm-jobs";
import {
  type CrmLicenceCipher,
  type CrmLicenceInfo,
  checkCrmLicence,
  readCrmLicenceStatus,
  saveCrmLicenceCode,
} from "./crm-licence";
import {
  type CrmMcpHealth,
  type CrmMcpPluginStatus,
  crmMcpEntryPath,
  crmMcpPluginStatus,
  crmMcpServerConfigs,
  readCrmMcpHealth,
} from "./crm-mcp";
import { CrmMigration } from "./crm-migration";
import { type CrmPaymentSession, checkCrmPaymentGate } from "./crm-payment-gate";
import { readCrmPaymentApplications } from "./crm-payments";
import {
  approveCrmPosting,
  cancelCrmPosting,
  createCrmPosting,
  emptyCrmPostingStatus,
  publishNowCrmPosting,
  readCrmPostingStatus,
  setCrmSendGate,
  updateCrmPosting,
} from "./crm-posting";
import {
  type CrmScrapeApiBases,
  type CrmScrapeCredentialStore,
  crmScrapeCredentialsStatus,
  crmScrapeWorkerCredentials,
  deleteCrmScrapeCredential,
  emptyCrmScrapeCredentialsStatus,
  readCrmScrapeCredentials,
  saveCrmScrapeCredential,
  testCrmScrapeCredential,
} from "./crm-scrape-credentials";
import {
  addCrmStudioLeadSegment,
  approveCrmStudioDraft,
  type CrmStudioExecute,
  rejectCrmStudioDraft,
  removeCrmStudioLeadSegment,
  setCrmStudioLeadStage,
} from "./crm-studio-actions";
import {
  type CrmStudioQuery,
  emptyCrmStudioLeadDetail,
  emptyCrmStudioLeads,
  emptyCrmStudioOverview,
  readCrmStudioLead,
  readCrmStudioLeads,
  readCrmStudioOverview,
} from "./crm-studio-data";
import { emptyCrmTundaSweepStatus, queueCrmTundaSweep, readCrmTundaSweepStatus } from "./crm-tunda-sweep";
import {
  CrmWhatsappGateway,
  loadOrCreateWhatsappApiKey,
  type WhatsappMessage,
  WhatsappSendGuard,
  type WhatsappSendMode,
  WhatsappWebhookReceiver,
  whatsappSidecarEnv,
} from "./crm-whatsapp";
import {
  type CrmWorkerHealth,
  type CrmWorkerJob,
  type CrmWorkerJobResult,
  type CrmWorkerRuntime,
  crmWorkerEnv,
  readCrmWorkerHealth,
  runCrmWorkerJob,
} from "./crm-worker";

const CRM_SERVICE_IDS = [
  "crm-database",
  "crm-worker",
  "crm-gateway",
  "crm-whatsapp",
  "crm-studio-ui",
  "crm-mcp",
] as const;
export type CrmServiceId = (typeof CRM_SERVICE_IDS)[number];

interface CrmChildSpawnInput {
  serviceId: string;
  port: number;
  /** First stdin line for the host: role, gateway port and token, Studio text. Null for the WhatsApp sidecar, which reads its environment only. */
  configLine: string | null;
  env: Record<string, string>;
  /** Entry override. The WhatsApp sidecar runs its launcher; other children run the service host. */
  entryPath?: string;
  /** Arguments after the executable. The Python worker passes its entry file here. */
  args?: string[];
  /** utilityProcess for bundled Node children, a plain process for the Python worker. */
  kind?: "utility" | "process";
  cwd?: string;
  /** Executable override for the node spawner. Electron utilityProcess ignores it. */
  execPath?: string;
  onLine: (stream: "stdout" | "stderr", line: string) => void;
}

export type CrmChildSpawner = (input: CrmChildSpawnInput) => ProcessHandle;

type CrmStudioText = Record<string, string>;

export interface CrmStudioRuntimeOptions {
  /** `<userData>/crm-studio`. Data, backups, runtime, and logs live inside. */
  rootDir: string;
  accountEmail: () => string | null;
  accountEmailVerified?: () => boolean;
  /** Test seam for the owner email hashes. */
  ownerEmailHashes?: readonly string[];
  spawnChild: CrmChildSpawner;
  studioText: () => CrmStudioText;
  /** Test seam for the licence public key. */
  licencePublicKeyHex?: string;
  /** The existing secure store cipher. The stored licence code is sealed with it. */
  licenceCipher?: CrmLicenceCipher;
  /**
   * The WAHA entry (`dist/main.js`) and its loopback launcher. A null entry
   * means the bundle is absent; the WhatsApp service then fails honestly
   * instead of reporting a gateway that is not there.
   */
  whatsappEntryPath?: string | null;
  whatsappLauncherPath?: string;
  /** System node for development and tests. Packaged runs use utilityProcess. */
  whatsappExecPath?: string;
  whatsappSessionName?: string;
  /** Send guard. Test mode with the configured numbers is the app default. */
  whatsappSendMode?: WhatsappSendMode;
  whatsappTestNumbers?: readonly string[];
  onWhatsappMessage?: (message: WhatsappMessage) => void;
  /** How often the main process re-reads a connected or waiting WhatsApp link. Tests shorten it. */
  whatsappWatchIntervalMs?: number;
  /**
   * The Python worker runtime. Undefined means development: system python3
   * with the repository worker entry, labelled development in health. Null
   * means the bundle is absent; the worker service then fails honestly and
   * never falls back to a system Python in a packaged install.
   */
  workerRuntime?: CrmWorkerRuntime | null;
  /**
   * Called after activation and after stop, so agent sessions refresh and
   * pick up or drop the six built-in CRM MCP servers. Registration itself is
   * derived in `mcpServers()`: same ids and names every activation.
   */
  /**
   * Job queue runner limits for the Python worker. Tests shorten the claim
   * delay and the timeout. The worker validates every bound again.
   */
  crmJobRunner?: {
    pollMs?: number;
    claimDelayMs?: number;
    maxPerCycle?: number;
    timeoutMs?: number;
    staleMs?: number;
    maxAttempts?: number;
    /** Synthetic clock for quiet hours and sweep proof. Tests only. */
    clockIso?: string;
  };
  /**
   * Scrape route presence flags and direct limits for the Python worker.
   * Presence only, never a token. Production passes nothing in group 1,
   * so the official API and Apify read as not connected. Tests inject
   * flags and an exact allowHosts fixture entry. The worker validates
   * every bound again.
   */
  crmScrape?: {
    officialApiSources?: readonly string[];
    apifyConnected?: boolean;
    minIntervalMs?: number;
    randomIntervalMs?: readonly [number, number];
    timeoutMs?: number;
    maxBytes?: number;
    allowHosts?: readonly string[];
    /** Official API and Apify bases. Tests point them at a local mock. */
    apiBases?: CrmScrapeApiBases;
    /** Apify polling bounds. Tests shorten them. */
    apifyPollMs?: number;
    apifyTimeoutMs?: number;
  };
  onMcpServersChanged?: () => void;
  /**
   * Fresh account session validation for the payment dashboard gate.
   * The app injects a call to the account service. Missing means no
   * session can validate, so the gate refuses. The session token never
   * reaches this runtime.
   */
  validatePaymentSession?: () => Promise<CrmPaymentSession | null>;
  /**
   * Scheduled posting mock sender. Loopback only, tests only in this
   * phase. Production passes nothing, so channels read not connected
   * and schedules park without network.
   */
  crmPosting?: { postingMockUrl?: string; mockTimeoutMs?: number };
  /** Environment for the payment gate, read fresh on every call. */
  paymentEnv?: () => Record<string, string | undefined>;
  log?: (message: string) => void;
}

const LOG_MAX_BYTES = 1024 * 1024;
const SERVICE_NAME_ALLOWLIST: ReadonlySet<string> = new Set(CRM_SERVICE_IDS);

/** Splits a byte stream into lines across chunk boundaries, so redaction sees whole lines. */
export function attachLineReader(stream: NodeJS.ReadableStream, onLine: (line: string) => void): void {
  let buffer = "";
  stream.setEncoding("utf8");
  stream.on("data", (chunk: string) => {
    buffer += chunk;
    let newline = buffer.indexOf("\n");
    while (newline >= 0) {
      onLine(buffer.slice(0, newline));
      buffer = buffer.slice(newline + 1);
      newline = buffer.indexOf("\n");
    }
    // One endless line must not grow without bound.
    if (buffer.length > 64 * 1024) {
      onLine(buffer);
      buffer = "";
    }
  });
  stream.on("end", () => {
    if (buffer) onLine(buffer);
    buffer = "";
  });
}

/**
 * Appends child output to `<rootDir>/logs/<service>.log`, redacted line by
 * line. ANSI and control characters are stripped. Files are mode 0600 in a
 * mode 0700 directory, rotated once at one megabyte.
 */
export class CrmServiceLogWriter {
  readonly #logsDir: string;
  #chain: Promise<void> = Promise.resolve();

  constructor(rootDir: string) {
    this.#logsDir = join(rootDir, "logs");
  }

  write(serviceId: string, stream: "stdout" | "stderr", line: string): void {
    if (!SERVICE_NAME_ALLOWLIST.has(serviceId)) return;
    const stripped = [...line]
      .filter((char) => {
        const code = char.codePointAt(0) ?? 0;
        return code === 9 || (code >= 32 && code !== 127);
      })
      .join("")
      .replace(/\[[0-9;]*m/gu, "");
    const clean = redactText(stripped);
    const entry = `${new Date().toISOString()} ${stream} ${clean}\n`;
    this.#chain = this.#chain
      .then(async () => {
        await mkdir(this.#logsDir, { recursive: true, mode: 0o700 });
        const file = join(this.#logsDir, `${serviceId}.log`);
        try {
          const info = await stat(file);
          if (info.size > LOG_MAX_BYTES) await rename(file, `${file}.1`).catch(() => undefined);
        } catch {
          // First write for this service.
        }
        await appendFile(file, entry, { mode: 0o600 });
      })
      .catch(() => undefined);
  }

  /** Waits for queued writes. Tests and shutdown use it. */
  async flush(): Promise<void> {
    await this.#chain;
  }
}

/** Plain child process spawner for tests and development. The app injects utilityProcess. */
export function createNodeChildSpawner(hostPath: string, execPath: string = process.execPath): CrmChildSpawner {
  return (input) => {
    const child = spawn(input.execPath ?? execPath, input.args ?? [input.entryPath ?? hostPath], {
      cwd: input.cwd,
      env: { ...process.env, ...input.env, BINDER_SERVICE_PORT: String(input.port) },
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });
    if (child.stdout) attachLineReader(child.stdout, (line) => input.onLine("stdout", line));
    if (child.stderr) attachLineReader(child.stderr, (line) => input.onLine("stderr", line));
    if (input.configLine !== null) child.stdin?.write(`${input.configLine}\n`);
    else child.stdin?.end();
    const exited = new Promise<{ code: number | null; signal: string | null }>((resolve) => {
      child.on("exit", (code, signal) => resolve({ code, signal }));
      child.on("error", () => resolve({ code: null, signal: null }));
    });
    return {
      pid: child.pid ?? -1,
      exited,
      kill: (signal = "SIGTERM") => {
        try {
          child.kill(signal);
        } catch {
          // Already gone.
        }
      },
    };
  };
}

interface JsonRecord {
  readonly [key: string]: unknown;
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

interface ActivationState {
  database: CrmDatabase;
  gateway: CrmDatabaseGateway;
  supervisor: Supervisor | null;
  tokens: Map<string, string>;
  databaseError: string | null;
  /** Service id whose bundled part is absent, for the plain reason. No path. */
  componentMissing: string | null;
  whatsappApiKey: string;
  workerControlToken: string;
  mcpControlToken: string;
  whatsapp: CrmWhatsappGateway;
  webhook: WhatsappWebhookReceiver;
  webhookSecret: string;
}

/** Maps a service reason to the plain plugin reason the page can show. */
function mapMcpPluginReason(reason: string | null): CrmMcpPluginReason {
  switch (reason) {
    case "component-missing":
    case "gateway-disconnected":
    case "health-mismatch":
    case "license-expired":
      return reason;
    default:
      return "unknown";
  }
}

function toLicenceStatus(info: CrmLicenceInfo): CrmLicenceStatus {
  return {
    state: info.state,
    tier: info.tier,
    accounts: info.accounts,
    expiresAt: info.expiresAt === null ? null : new Date(info.expiresAt).toISOString(),
    reason: info.reason,
  };
}

export class CrmStudioRuntime {
  readonly #options: CrmStudioRuntimeOptions;
  readonly #logs: CrmServiceLogWriter;
  #activation: ActivationState | null = null;
  #phase: "inactive" | "starting" | "failed" | null = null;
  #failureReason: CrmStudioReason | null = null;
  #licenceExpiresAt: number | null = null;
  #scrapeCredentials: CrmScrapeCredentialStore = {};
  #expiryTimer: ReturnType<typeof setTimeout> | null = null;
  #mutex: Promise<unknown> = Promise.resolve();
  #pendingRestore: Uint8Array | undefined;
  #listeners = new Set<(status: CrmStudioStatus) => void>();
  #whatsappLinkListeners = new Set<(status: CrmWhatsappLinkStatus) => void>();
  #whatsappMutex: Promise<unknown> = Promise.resolve();
  #lastWhatsappLink: { state: CrmWhatsappLinkStatus["state"]; reason: CrmWhatsappLinkStatus["reason"] } | null = null;
  #whatsappWatchTimer: ReturnType<typeof setInterval> | null = null;
  #whatsappWatchBusy = false;
  readonly #migration: CrmMigration;

  constructor(options: CrmStudioRuntimeOptions) {
    this.#options = options;
    this.#logs = new CrmServiceLogWriter(options.rootDir);
    this.#migration = new CrmMigration({
      rootDir: options.rootDir,
      openDatabase: () => this.#openMigrationDatabase(),
      log: (message) => this.#logs.write("crm-database", "stdout", message),
    });
  }

  /**
   * The database for a data move. While CRM Studio is active the move uses
   * the running database, so its serial queue orders the move against every
   * other read and write. While inactive a short lived database service
   * opens the same data, moves it, and closes. No other service starts.
   */
  async #openMigrationDatabase(): Promise<{ database: CrmDatabase; close: () => Promise<void> }> {
    const running = this.#activation?.database;
    if (running && running.state === "running") {
      return { database: running, close: async () => undefined };
    }
    const root = this.#options.rootDir;
    await mkdir(join(root, "database"), { recursive: true, mode: 0o700 });
    await mkdir(join(root, "backups"), { recursive: true, mode: 0o700 });
    const database = createCrmDatabase({
      dataDir: join(root, "database"),
      backupDir: join(root, "backups"),
      logger: (message) => this.#logs.write("crm-database", "stdout", message),
    });
    await database.start();
    return { database, close: () => database.stop() };
  }

  /** The data move state. No path or secret crosses. Never throws. */
  migrationStatus(): Promise<CrmMigrationStatus> {
    return this.#migration.status();
  }

  /**
   * Imports one old dump file that the main process picked. Serialized with
   * activation, so a move cannot race a start or a stop. The snapshot of
   * the data before the move stays ready for restore. Never throws.
   */
  importMigration(filePath: string): Promise<CrmMigrationStatus> {
    return this.#serialize(() => this.#migration.importDumpFile(filePath));
  }

  /** Restores the snapshot from before the last import. Never throws. */
  restoreMigration(): Promise<CrmMigrationStatus> {
    return this.#serialize(() => this.#migration.restorePrevious());
  }

  onStatus(listener: (status: CrmStudioStatus) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  snapshot(): CrmStudioStatus {
    const supervisor = this.#activation?.supervisor?.getSnapshot();
    const services = CRM_SERVICE_IDS.map((id) => {
      const found = supervisor?.services.find((service) => service.id === id);
      return {
        id,
        state: found?.status ?? ("inactive" as const),
        reason:
          found?.status === "failed" && this.#activation?.componentMissing === id
            ? "component_missing"
            : (found?.reason?.code ?? null),
      };
    });
    if (this.#phase === "failed") {
      return { state: "failed", reason: this.#failureReason ?? "unknown", services };
    }
    if (this.#phase === "starting") return { state: "starting", reason: null, services };
    if (!supervisor) return { state: "inactive", reason: null, services };
    if (supervisor.status === "failed") {
      return { state: "failed", reason: this.#mapFailureReason(), services };
    }
    return { state: supervisor.status, reason: null, services };
  }

  /** The loopback port of one active child service, or null. */
  servicePort(serviceId: CrmServiceId): number | null {
    return this.#activation?.supervisor?.getService(serviceId)?.port ?? null;
  }

  /** Main process WhatsApp client, or null while inactive. Never exposed to the renderer. */
  whatsapp(): CrmWhatsappGateway | null {
    return this.#activation?.whatsapp ?? null;
  }

  /**
   * Runs one job on the Python worker through its loopback control endpoint.
   * Main process only: no IPC endpoint reaches this. Jobs stop at drafts and
   * queues. WhatsApp dispatch is refused by the worker itself. Never throws.
   */
  async workerJob(job: CrmWorkerJob): Promise<CrmWorkerJobResult> {
    const port = this.#activation?.supervisor?.getService("crm-worker")?.port;
    const controlToken = this.#activation?.workerControlToken;
    if (this.snapshot().state !== "active" || !port || !controlToken) {
      return { ok: false, error: "inactive" };
    }
    return runCrmWorkerJob({ port, controlToken, job });
  }

  /** Worker health detail for diagnostics and tests. Null while inactive. */
  async workerHealth(): Promise<CrmWorkerHealth | null> {
    const port = this.#activation?.supervisor?.getService("crm-worker")?.port;
    return port ? readCrmWorkerHealth(port) : null;
  }

  /**
   * Queues one job for the worker runner. Main process only: no IPC
   * endpoint reaches this. The runner runs jobs one by one. Draft jobs stop
   * at drafts, scrape jobs run through the route plan, and dispatch is refused. The
   * payload is stored in the database and never crosses IPC. Never throws.
   */
  async enqueueWorkerJob(job: CrmWorkerJob): Promise<CrmEnqueueResult> {
    const execute = this.#gatewayExecute("crm-worker");
    if (!execute) return { ok: false, error: "inactive" };
    try {
      const result = await enqueueCrmJob(execute, job);
      this.#options.log?.(result.ok ? `crm job queued kind=${job.kind}` : `crm job queue refused: ${result.error}`);
      return result;
    } catch {
      this.#options.log?.("crm job queue failed");
      return { ok: false, error: "invalid_input" };
    }
  }

  /**
   * The job queue for the local page: newest jobs, states, plain reasons,
   * attempts, and counts. Reads through the gateway read scope. While CRM
   * Studio is not active the lists stay empty. No payload, token, path, or
   * loopback address crosses. Never throws.
   */
  async jobsStatus(): Promise<CrmJobsStatus> {
    const query = this.#studioQuery();
    if (!query) return emptyCrmJobsStatus(this.#studioDataState());
    try {
      const status = await readCrmJobsStatus(query);
      const health = await this.workerHealth();
      if (health) {
        const name = health.runner.health;
        status.runner = {
          health: name === "ok" || name === "degraded" || name === "down" ? name : "unknown",
          pollFailures: Math.min(Math.max(0, health.runner.pollFailures), 100000),
          backoffMs: Math.min(Math.max(0, health.runner.backoffMs), 60000),
        };
      }
      return status;
    } catch {
      this.#options.log?.("crm jobs status read failed");
      return emptyCrmJobsStatus("failed");
    }
  }

  /**
   * One press of scrape all on the local page. Queues one scrape job per
   * registered source or group in local leads through the narrow studio
   * write token. Counts only come back. Queued scrape jobs run through
   * the route plan in the runner. While CRM Studio is not active the
   * result says so and nothing changes. Never throws.
   */
  async scrapeAllJobs(): Promise<CrmScrapeAllResult> {
    const query = this.#studioQuery();
    const execute = this.#studioExecute();
    if (!query || !execute) {
      return { done: false, reason: "inactive", targets: 0, queued: 0, duplicates: 0, overLimit: 0 };
    }
    try {
      const result = await scrapeAllCrmJobs(query, execute);
      this.#options.log?.(
        result.done
          ? `crm scrape all queued=${result.queued} duplicates=${result.duplicates} overLimit=${result.overLimit}`
          : "crm scrape all refused: unknown",
      );
      return result;
    } catch {
      this.#options.log?.("crm scrape all failed");
      return { done: false, reason: "unknown", targets: 0, queued: 0, duplicates: 0, overLimit: 0 };
    }
  }

  /**
   * Cancels one queued job from the local page. Only an antre job can
   * cancel. While CRM Studio is not active the result says so and nothing
   * changes. Never throws. No error text, token, or path crosses.
   */
  async cancelJob(input: CrmCancelJobInput): Promise<CrmCancelJobResult> {
    const query = this.#studioQuery();
    const execute = this.#studioExecute();
    if (!query || !execute) return { done: false, reason: "inactive" };
    try {
      const result = await cancelCrmJob(query, execute, input.jobId);
      this.#options.log?.(result.done ? "crm job cancelled" : `crm job cancel refused: ${result.reason}`);
      return result;
    } catch {
      this.#options.log?.("crm job cancel failed");
      return { done: false, reason: "unknown" };
    }
  }

  /**
   * The group scrape state for the reset confirmation on the local page.
   * Counts only. While CRM Studio is not active the counts stay zero.
   * Never throws.
   */
  async scrapeResetStatus(): Promise<CrmScrapeResetStatus> {
    const query = this.#studioQuery();
    if (!query) return emptyCrmScrapeResetStatus(this.#studioDataState());
    try {
      return await readCrmScrapeResetStatus(query);
    } catch {
      this.#options.log?.("crm scrape reset status read failed");
      return emptyCrmScrapeResetStatus("failed");
    }
  }

  /**
   * Resets the group scrape state from the local page through the narrow
   * studio write token. Queued and paused scrape jobs cancel in one atomic
   * update. A running scrape job is counted and never cancelled. Leads,
   * segments, campaigns, drafts, and the WhatsApp session are never
   * touched. Nothing is sent and no network call is made. While CRM Studio
   * is not active the result says so and nothing changes. Never throws.
   */
  async resetScrape(): Promise<CrmResetScrapeResult> {
    const query = this.#studioQuery();
    const execute = this.#studioExecute();
    const empty = { cancelledQueued: 0, cancelledPaused: 0, running: 0, history: 0 };
    if (!query || !execute) return { done: false, reason: "inactive", ...empty };
    try {
      const result = await resetCrmScrape(query, execute);
      this.#options.log?.(
        result.done
          ? `crm scrape reset cancelledQueued=${result.cancelledQueued} cancelledPaused=${result.cancelledPaused} running=${result.running}`
          : `crm scrape reset refused: ${result.reason}`,
      );
      return result;
    } catch {
      this.#options.log?.("crm scrape reset failed");
      return { done: false, reason: "unknown", ...empty };
    }
  }

  /**
   * The recorded force scrape choice and interval. While CRM Studio is
   * not active force reads as off.
   * Never throws. No token crosses.
   */
  async scrapeSettings(): Promise<CrmScrapeSettingsStatus> {
    const query = this.#studioQuery();
    if (!query) return emptyCrmScrapeSettingsStatus(this.#studioDataState());
    try {
      return await readCrmScrapeSettings(query);
    } catch {
      this.#options.log?.("crm scrape settings read failed");
      return emptyCrmScrapeSettingsStatus("failed");
    }
  }

  /**
   * Records the force scrape choice and manual interval through the
   * narrow studio write token. The runner releases parked force jobs
   * after force turns on. After force turns off, later direct jobs park
   * again. Nothing is sent.
   * Never throws.
   */
  async setScrapeSettings(input: CrmScrapeSettingsInput): Promise<CrmScrapeSettingsStatus> {
    const execute = this.#studioExecute();
    if (!execute) return emptyCrmScrapeSettingsStatus(this.#studioDataState());
    try {
      const result = await setCrmScrapeSettings(execute, input);
      this.#options.log?.(`crm force scrape enabled=${result.forceEnabled}`);
      return result;
    } catch {
      this.#options.log?.("crm scrape settings write failed");
      return emptyCrmScrapeSettingsStatus("failed");
    }
  }

  /**
   * Official API and Apify credential status for the local form. Source
   * names, connected flags, and change times only. The secret never
   * crosses. Works while CRM Studio is inactive, like the licence screen,
   * so a credential can be stored before activation. Never throws.
   */
  async scrapeCredentials(): Promise<CrmScrapeCredentialsStatus> {
    try {
      const store = await readCrmScrapeCredentials(this.#options.rootDir, this.#options.licenceCipher);
      this.#scrapeCredentials = store;
      return crmScrapeCredentialsStatus(store);
    } catch {
      this.#options.log?.("crm scrape credentials read failed");
      return emptyCrmScrapeCredentialsStatus();
    }
  }

  /**
   * Saves one credential typed in the local form, sealed with the same
   * cipher as the licence. Only the local user reaches this through IPC.
   * An agent has no path here. A running worker gets the new values over
   * its control channel at once. The secret never enters a log or result.
   */
  saveScrapeCredential(input: CrmScrapeCredentialInput): Promise<CrmScrapeCredentialSaveResult> {
    return this.#serialize(async () => {
      const { result, store } = await saveCrmScrapeCredential({
        rootDir: this.#options.rootDir,
        cipher: this.#options.licenceCipher,
        input,
      });
      if (result.saved) {
        this.#scrapeCredentials = store;
        for (const entry of Object.values(store)) if (entry) registerSecretValue(entry.secret);
        await this.#pushScrapeCredentials();
        this.#options.log?.(`crm scrape credential saved source=${input.source}`);
      } else {
        this.#options.log?.(`crm scrape credential save refused source=${input.source} reason=${result.reason}`);
      }
      return result;
    });
  }

  /** Deletes one stored credential and pushes the change to the worker. */
  deleteScrapeCredential(source: CrmScrapeCredentialSource): Promise<CrmScrapeCredentialDeleteResult> {
    return this.#serialize(async () => {
      const { result, store } = await deleteCrmScrapeCredential({
        rootDir: this.#options.rootDir,
        cipher: this.#options.licenceCipher,
        source,
      });
      if (result.deleted) {
        this.#scrapeCredentials = store;
        await this.#pushScrapeCredentials();
        this.#options.log?.(`crm scrape credential deleted source=${source}`);
      }
      return result;
    });
  }

  /**
   * Tests one stored credential against its official endpoint. The call
   * reads only and sends nothing to anyone. A plain ok flag and reason
   * code come back. Never throws.
   */
  async testScrapeCredential(source: CrmScrapeCredentialSource): Promise<CrmScrapeCredentialTestResult> {
    try {
      const store = await readCrmScrapeCredentials(this.#options.rootDir, this.#options.licenceCipher);
      const result = await testCrmScrapeCredential({
        store,
        source,
        bases: this.#options.crmScrape?.apiBases,
      });
      this.#options.log?.(
        `crm scrape credential test source=${source} ok=${result.ok}${result.reason ? ` reason=${result.reason}` : ""}`,
      );
      return result;
    } catch {
      return { ok: false, reason: "network" };
    }
  }

  /**
   * Pushes the sealed credential values to the running worker over its
   * loopback control channel. The worker holds them in memory only. A
   * failed push is logged by code only and the next activation loads the
   * sealed store again, so a save is never lost.
   */
  async #pushScrapeCredentials(): Promise<void> {
    const port = this.#activation?.supervisor?.getService("crm-worker")?.port;
    const controlToken = this.#activation?.workerControlToken;
    if (this.snapshot().state !== "active" || !port || !controlToken) return;
    try {
      const response = await fetch(`http://127.0.0.1:${port}/scrape-credentials`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${controlToken}` },
        body: JSON.stringify({ credentials: crmScrapeWorkerCredentials(this.#scrapeCredentials) }),
        signal: AbortSignal.timeout(5_000),
      });
      if (!response.ok) this.#options.log?.("crm scrape credential push refused");
    } catch {
      this.#options.log?.("crm scrape credential push failed");
    }
  }

  /**
   * Campaign batches for the local page. Campaigns with recorded batch
   * rules and every batch row in order with honest states and counts.
   * While CRM Studio is not active the lists stay empty. Never throws.
   */
  async batchesStatus(): Promise<CrmBatchesStatus> {
    const query = this.#studioQuery();
    if (!query) return emptyCrmBatchesStatus(this.#studioDataState());
    try {
      return await readCrmBatchesStatus(query);
    } catch {
      this.#options.log?.("crm batches status read failed");
      return emptyCrmBatchesStatus("failed");
    }
  }

  /** Plans sequential batches with the recorded batch size. Nothing is sent. */
  async planBatches(input: CrmPlanBatchesInput): Promise<CrmPlanBatchesResult> {
    const query = this.#studioQuery();
    const execute = this.#studioExecute();
    const empty = { batches: 0, eligible: 0, refusedHeld: 0, refusedBlocked: 0, refusedOptout: 0 };
    if (!query || !execute) return { done: false, reason: "inactive", ...empty };
    try {
      const result = await planCrmBatches(query, execute, input);
      this.#options.log?.(
        result.done ? `crm batches planned=${result.batches} eligible=${result.eligible}` : "crm batches plan refused",
      );
      return result;
    } catch {
      return { done: false, reason: "unknown", ...empty };
    }
  }

  /** Approves the first batch for the recorded rule. */
  async approveBatches(input: CrmBatchActionInput): Promise<CrmBatchActionResult> {
    const query = this.#studioQuery();
    const execute = this.#studioExecute();
    if (!query || !execute) return { done: false, reason: "inactive" };
    try {
      return await approveCrmBatches(query, execute, input.campaignId);
    } catch {
      return { done: false, reason: "unknown" };
    }
  }

  /** Kill switch. On holds the next batches. Off releases held batches. */
  async setKillSwitch(input: CrmKillSwitchInput): Promise<CrmBatchActionResult> {
    const query = this.#studioQuery();
    const execute = this.#studioExecute();
    if (!query || !execute) return { done: false, reason: "inactive" };
    try {
      return await setCrmKillSwitch(query, execute, input);
    } catch {
      return { done: false, reason: "unknown" };
    }
  }

  /** Scheduled posting for the local page. Never throws. */
  async postingStatus(): Promise<CrmPostingStatus> {
    const query = this.#studioQuery();
    if (!query) return emptyCrmPostingStatus(this.#studioDataState());
    try {
      return await readCrmPostingStatus(query, {
        mockConfigured: Boolean(this.#options.crmPosting?.postingMockUrl),
        nowMs: this.#nowEpoch() * 1000,
      });
    } catch {
      this.#options.log?.("crm posting status read failed");
      return emptyCrmPostingStatus("failed");
    }
  }

  /** Creates one schedule. Approve is the explicit approval. */
  async createPosting(input: CrmPostingInput): Promise<CrmPostingResult> {
    const execute = this.#studioExecute();
    if (!execute) return { done: false, reason: "inactive", id: null };
    return createCrmPosting(execute, input);
  }

  /** Approves one draft schedule. */
  async approvePosting(input: CrmPostingIdInput): Promise<CrmPostingResult> {
    const query = this.#studioQuery();
    const execute = this.#studioExecute();
    if (!query || !execute) return { done: false, reason: "inactive", id: null };
    return approveCrmPosting(query, execute, input.id);
  }

  /** Edits one schedule. Content edits return it to draft. */
  async updatePosting(input: CrmPostingUpdateInput): Promise<CrmPostingResult> {
    const query = this.#studioQuery();
    const execute = this.#studioExecute();
    if (!query || !execute) return { done: false, reason: "inactive", id: null };
    return updateCrmPosting(query, execute, input);
  }

  /** Cancels one schedule. */
  async cancelPosting(input: CrmPostingIdInput): Promise<CrmPostingResult> {
    const execute = this.#studioExecute();
    if (!execute) return { done: false, reason: "inactive", id: null };
    return cancelCrmPosting(execute, input.id);
  }

  /** Publish now from a missed schedule, inside the window only. */
  async publishNowPosting(input: CrmPostingIdInput): Promise<CrmPostingResult> {
    const query = this.#studioQuery();
    const execute = this.#studioExecute();
    if (!query || !execute) return { done: false, reason: "inactive", id: null };
    return publishNowCrmPosting(query, execute, input.id, this.#nowEpoch() * 1000);
  }

  /** Sets the global kill switch and daily cap of the shared send gate. */
  async setSendGate(input: CrmSendGateInput): Promise<CrmPostingStatus> {
    const execute = this.#studioExecute();
    if (!execute) return emptyCrmPostingStatus(this.#studioDataState());
    await setCrmSendGate(execute, input);
    return this.postingStatus();
  }

  /** Now in epoch seconds. Tests inject a synthetic clock in options. */
  #nowEpoch(): number {
    const clock = this.#options.crmJobRunner?.clockIso;
    if (clock) {
      const parsed = Date.parse(clock);
      if (!Number.isNaN(parsed)) return parsed / 1000;
    }
    return Date.now() / 1000;
  }

  /**
   * The 14 day Tunda sweep for the local page: not yet due, due now,
   * drafts the last finished sweep made, skipped with reasons, and the
   * last sweep state. Sent stays 0. Never throws.
   */
  async tundaSweepStatus(): Promise<CrmTundaSweepStatus> {
    const query = this.#studioQuery();
    if (!query) return emptyCrmTundaSweepStatus(this.#studioDataState());
    try {
      return await readCrmTundaSweepStatus(query, this.#nowEpoch());
    } catch {
      this.#options.log?.("crm tunda sweep status read failed");
      return emptyCrmTundaSweepStatus("failed");
    }
  }

  /** Queues one sweep job from the panel. Nothing is sent. Never throws. */
  async runTundaSweep(): Promise<CrmRunTundaSweepResult> {
    const query = this.#studioQuery();
    const execute = this.#studioExecute();
    if (!query || !execute) return { done: false, reason: "inactive" };
    try {
      const result = await queueCrmTundaSweep(query, execute);
      this.#options.log?.(result.done ? "crm tunda sweep queued" : `crm tunda sweep refused: ${result.reason}`);
      return result;
    } catch {
      return { done: false, reason: "unknown" };
    }
  }

  /**
   * Payment applications for the local page. The full owner gate runs
   * on every call, with no memo and no open flag: owner configuration,
   * a fresh account session, an exact owner email match, and the
   * verified claim rule. Only after the gate allows does the read run,
   * through the same gateway read token as the Studio data. A denied
   * result carries no list and no count. CRM Studio not active reads
   * inactive with no data. Never throws. The owner email, a token, and
   * bank account data never cross.
   */
  async paymentApplications(): Promise<CrmPaymentApplications> {
    try {
      const gate = await checkCrmPaymentGate({
        env: this.#options.paymentEnv?.() ?? process.env,
        validateSession: this.#options.validatePaymentSession ?? (async () => null),
      });
      if (!gate.allowed) {
        this.#options.log?.(`crm payment applications refused: ${gate.reason}`);
        return { state: "denied", reason: gate.reason, applications: [] };
      }
      const query = this.#studioQuery();
      if (!query) return { state: "inactive", reason: null, applications: [] };
      const applications = await readCrmPaymentApplications(query);
      return { state: "allowed", reason: null, applications };
    } catch {
      this.#options.log?.("crm payment applications read failed");
      return { state: "inactive", reason: null, applications: [] };
    }
  }

  /** One gateway execute function for a named token, or null while inactive. */
  #gatewayExecute(
    tokenName: string,
  ): ((sql: string, params: readonly unknown[]) => Promise<readonly DynamicRecord[]>) | null {
    if (this.snapshot().state !== "active") return null;
    const activation = this.#activation;
    const port = activation?.gateway.port;
    const token = activation?.tokens.get(tokenName);
    if (!activation || !port || !token) return null;
    return async (sql, params) => {
      const response = await fetch(`http://127.0.0.1:${port}/v1/database`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ version: 1, kind: "execute", sql, params: [...params] }),
        signal: AbortSignal.timeout(15_000),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !isRecord(body) || body.ok !== true || !isRecord(body.result)) {
        throw new Error("crm gateway write failed");
      }
      const rows = body.result.rows;
      if (!Array.isArray(rows) || !rows.every(isRecord)) {
        throw new Error("crm gateway write failed");
      }
      return rows;
    };
  }

  /**
   * The six built-in CRM MCP server configs for agents, or an empty list
   * while CRM Studio is not active. The control token rides only in the
   * Authorization header of this hand-off. Nothing is stored, so repeated
   * activation registers the same ids and names: idempotent by construction.
   */
  mcpServers(): McpServerConfig[] {
    if (this.snapshot().state !== "active") return [];
    const port = this.#activation?.supervisor?.getService("crm-mcp")?.port;
    const controlToken = this.#activation?.mcpControlToken;
    if (!port || !controlToken) return [];
    return crmMcpServerConfigs({ port, controlToken });
  }

  /** MCP sidecar health detail for diagnostics and tests. Null while inactive. */
  async mcpHealth(): Promise<CrmMcpHealth | null> {
    const port = this.#activation?.supervisor?.getService("crm-mcp")?.port;
    return port ? readCrmMcpHealth(port) : null;
  }

  /**
   * Honest status per CRM MCP plugin. A plugin reads active only when the
   * crm-mcp service is active, which needs the database, the worker, and the
   * gateway first, and its health shows the gateway connected with all
   * 39 tools. No token or path is in the result.
   */
  async mcpPluginStatus(): Promise<CrmMcpPluginStatus[]> {
    const service = this.snapshot().services?.find((entry) => entry.id === "crm-mcp");
    const health = service?.state === "active" ? await this.mcpHealth() : null;
    return crmMcpPluginStatus({
      serviceState: service?.state ?? "inactive",
      serviceReason: service?.reason ?? null,
      health,
    });
  }

  /**
   * WhatsApp link changes for the renderer. The event payload carries state
   * and a reason code only. The QR text is a pairing credential, so it goes
   * only to the window that asked for the status or the QR.
   */
  onWhatsappLinkStatus(listener: (status: CrmWhatsappLinkStatus) => void): () => void {
    this.#whatsappLinkListeners.add(listener);
    return () => this.#whatsappLinkListeners.delete(listener);
  }

  /** The current WhatsApp link state, read from the gateway. Never throws. */
  whatsappLinkStatus(): Promise<CrmWhatsappLinkStatus> {
    return this.#serializeWhatsapp(async () => (await this.#readWhatsappLink()).payload);
  }

  /** The current link state with a fresh QR while waiting for a scan. Never throws. */
  whatsappLinkQr(): Promise<CrmWhatsappLinkStatus> {
    return this.whatsappLinkStatus();
  }

  /**
   * Starts linking, only on this explicit call. Activation never creates a
   * session. A stopped session restarts and keeps its pairing when WhatsApp
   * still accepts it. A failed session is logged out, deleted, and created
   * fresh, so the QR that follows is new. Never throws.
   */
  startWhatsappLink(): Promise<CrmWhatsappLinkStatus> {
    return this.#serializeWhatsapp(async () => {
      const current = await this.#readWhatsappLink();
      const client = this.#activation?.whatsapp;
      if (!client || current.payload.state === "connected" || current.payload.state === "waiting-scan") {
        return current.payload;
      }
      if (current.payload.reason === "gateway-inactive" || current.payload.reason === "gateway-unreachable") {
        return current.payload;
      }
      try {
        if (current.raw === "NOT_CREATED") {
          await client.startSession();
        } else if (current.raw === "STOPPED") {
          // Create re-applies the webhook config. When the gateway refuses an
          // existing session, start the session that is already there.
          await client.startSession().catch(() => client.startExistingSession());
        } else {
          await client.logoutSession().catch(() => undefined);
          await client.deleteSession().catch(() => undefined);
          await client.startSession();
        }
      } catch {
        return this.#recordWhatsappLink({ state: "failed", reason: "gateway-unreachable", qr: null });
      }
      return (await this.#readWhatsappLink()).payload;
    });
  }

  /**
   * Unlinks WhatsApp: logout removes the linked device on the phone, then
   * the session is deleted. CRM data is not touched. Linking again needs a
   * new scan. Never throws.
   */
  disconnectWhatsappLink(): Promise<CrmWhatsappLinkStatus> {
    return this.#serializeWhatsapp(async () => {
      const current = await this.#readWhatsappLink();
      const client = this.#activation?.whatsapp;
      if (!client || current.raw === "NOT_CREATED") return current.payload;
      if (current.payload.reason === "gateway-inactive" || current.payload.reason === "gateway-unreachable") {
        return current.payload;
      }
      let loggedOut = true;
      try {
        await client.logoutSession();
      } catch {
        loggedOut = false;
      }
      try {
        await client.deleteSession();
      } catch {
        // The delete did not land. Report the state the gateway really has.
        return (await this.#readWhatsappLink()).payload;
      }
      if (!loggedOut) {
        // The session is gone here, but the phone may still list the linked
        // device. Say so instead of claiming a clean unlink.
        return this.#recordWhatsappLink({ state: "failed", reason: "unlink-incomplete", qr: null });
      }
      return (await this.#readWhatsappLink()).payload;
    });
  }

  #serializeWhatsapp<T>(work: () => Promise<T>): Promise<T> {
    const run = this.#whatsappMutex.then(work, work);
    this.#whatsappMutex = run.catch(() => undefined);
    return run;
  }

  /**
   * Reads the session from the gateway and maps it to the honest link state.
   * Every gateway error becomes a reason code. No error text, key, token, or
   * path crosses into the payload.
   */
  async #readWhatsappLink(): Promise<{ payload: CrmWhatsappLinkStatus; raw: string }> {
    const service = this.snapshot().services?.find((entry) => entry.id === "crm-whatsapp");
    const client = this.#activation?.whatsapp;
    if (!client || service?.state !== "active") {
      return {
        payload: this.#recordWhatsappLink({ state: "failed", reason: "gateway-inactive", qr: null }),
        raw: "NOT_CREATED",
      };
    }
    let raw: string;
    try {
      raw = (await client.sessionStatus()).status;
    } catch {
      return {
        payload: this.#recordWhatsappLink({ state: "failed", reason: "gateway-unreachable", qr: null }),
        raw: "UNKNOWN",
      };
    }
    switch (raw) {
      case "NOT_CREATED":
        return { payload: this.#recordWhatsappLink({ state: "unlinked", reason: null, qr: null }), raw };
      case "WORKING":
        return { payload: this.#recordWhatsappLink({ state: "connected", reason: null, qr: null }), raw };
      case "STOPPED":
        return { payload: this.#recordWhatsappLink({ state: "disconnected", reason: null, qr: null }), raw };
      case "STARTING":
      case "SCAN_QR_CODE": {
        const qr = await client.qr().catch(() => null);
        if (qr !== null && qr.length > 4096) {
          return { payload: this.#recordWhatsappLink({ state: "failed", reason: "unknown", qr: null }), raw };
        }
        return { payload: this.#recordWhatsappLink({ state: "waiting-scan", reason: null, qr }), raw };
      }
      case "FAILED":
        return { payload: this.#recordWhatsappLink({ state: "failed", reason: "session-failed", qr: null }), raw };
      case "PASSKEY_REQUIRED":
      case "PASSKEY_CONFIRMATION_REQUIRED":
        return { payload: this.#recordWhatsappLink({ state: "failed", reason: "passkey-required", qr: null }), raw };
      default:
        return { payload: this.#recordWhatsappLink({ state: "failed", reason: "unknown", qr: null }), raw };
    }
  }

  /**
   * Records one link payload, emits the change event without the QR when the
   * state or reason changed, and keeps the watcher only while the link is
   * waiting or connected. The watcher is how a phone-side unlink or a
   * gateway failure reaches the panel after the scan polling has stopped.
   */
  #recordWhatsappLink(payload: CrmWhatsappLinkStatus): CrmWhatsappLinkStatus {
    const last = this.#lastWhatsappLink;
    this.#lastWhatsappLink = { state: payload.state, reason: payload.reason };
    if (!last || last.state !== payload.state || last.reason !== payload.reason) {
      const event: CrmWhatsappLinkStatus = { state: payload.state, reason: payload.reason, qr: null };
      for (const listener of [...this.#whatsappLinkListeners]) {
        try {
          listener(event);
        } catch {
          // A broken listener must not break linking.
        }
      }
    }
    if (payload.state === "waiting-scan" || payload.state === "connected") this.#startWhatsappWatcher();
    else this.#stopWhatsappWatcher();
    return payload;
  }

  #startWhatsappWatcher(): void {
    if (this.#whatsappWatchTimer || !this.#activation) return;
    this.#whatsappWatchTimer = setInterval(() => {
      if (this.#whatsappWatchBusy) return;
      this.#whatsappWatchBusy = true;
      void this.#serializeWhatsapp(async () => (await this.#readWhatsappLink()).payload)
        .catch(() => undefined)
        .finally(() => {
          this.#whatsappWatchBusy = false;
        });
    }, this.#options.whatsappWatchIntervalMs ?? 15_000);
    this.#whatsappWatchTimer.unref?.();
  }

  #stopWhatsappWatcher(): void {
    if (this.#whatsappWatchTimer) clearInterval(this.#whatsappWatchTimer);
    this.#whatsappWatchTimer = null;
  }

  /**
   * The Studio surface data: funnel, segments, campaigns, and follow up
   * drafts. Reads go through the version 1 database gateway with the
   * crm-studio-ui read scope token, the same path the Studio child uses.
   * SQL is fixed in crm-studio-data. While CRM Studio is not active the
   * state says so and the lists stay empty. A read failure reports failed.
   * No error text, token, or path crosses. Never throws.
   */
  async studioOverview(): Promise<CrmStudioOverview> {
    const query = this.#studioQuery();
    if (!query) return emptyCrmStudioOverview(this.#studioDataState());
    try {
      return await readCrmStudioOverview(query);
    } catch {
      this.#options.log?.("crm studio overview read failed");
      return emptyCrmStudioOverview("failed");
    }
  }

  /** The lead table with the stage and campaign filters. Never throws. */
  async studioLeads(input: CrmStudioLeadsInput): Promise<CrmStudioLeads> {
    const query = this.#studioQuery();
    if (!query) return emptyCrmStudioLeads(this.#studioDataState());
    try {
      return await readCrmStudioLeads(query, input);
    } catch {
      this.#options.log?.("crm studio leads read failed");
      return emptyCrmStudioLeads("failed");
    }
  }

  /** One lead with its segments and recent messages. Never throws. */
  async studioLead(leadId: string): Promise<CrmStudioLeadDetail> {
    const query = this.#studioQuery();
    if (!query) return emptyCrmStudioLeadDetail(this.#studioDataState());
    try {
      return await readCrmStudioLead(query, leadId);
    } catch {
      this.#options.log?.("crm studio lead read failed");
      return emptyCrmStudioLeadDetail("failed");
    }
  }

  /**
   * Studio write actions. Each one runs fixed SQL from crm-studio-actions
   * through the gateway. Reads use the read token. Writes use the narrow
   * studio-write token. Approving a draft queues it and sends nothing.
   * While CRM Studio is not active the result says so and nothing changes.
   * Never throws. No error text, token, or path crosses.
   */
  studioSetStage(input: CrmStudioSetStageInput): Promise<CrmStudioActionResult> {
    return this.#studioAction("set-stage", (query, execute) => setCrmStudioLeadStage(query, execute, input));
  }

  studioAddSegment(input: CrmStudioLeadSegmentInput): Promise<CrmStudioActionResult> {
    return this.#studioAction("add-segment", (query, execute) => addCrmStudioLeadSegment(query, execute, input));
  }

  studioRemoveSegment(input: CrmStudioLeadSegmentInput): Promise<CrmStudioActionResult> {
    return this.#studioAction("remove-segment", (query, execute) => removeCrmStudioLeadSegment(query, execute, input));
  }

  studioApproveDraft(input: CrmStudioDraftInput): Promise<CrmStudioActionResult> {
    return this.#studioAction("approve-draft", (query, execute) => approveCrmStudioDraft(query, execute, input));
  }

  studioRejectDraft(input: CrmStudioDraftInput): Promise<CrmStudioActionResult> {
    return this.#studioAction("reject-draft", (query, execute) => rejectCrmStudioDraft(query, execute, input));
  }

  async #studioAction(
    name: string,
    run: (query: CrmStudioQuery, execute: CrmStudioExecute) => Promise<CrmStudioActionResult>,
  ): Promise<CrmStudioActionResult> {
    const query = this.#studioQuery();
    const execute = this.#studioExecute();
    if (!query || !execute) return { done: false, reason: "inactive" };
    try {
      const result = await run(query, execute);
      this.#options.log?.(
        result.done ? `crm studio action ${name} done` : `crm studio action ${name} refused: ${result.reason}`,
      );
      return result;
    } catch {
      this.#options.log?.(`crm studio action ${name} failed`);
      return { done: false, reason: "unknown" };
    }
  }

  /** One write function for Studio actions, or null while not active. */
  #studioExecute(): CrmStudioExecute | null {
    if (this.snapshot().state !== "active") return null;
    const activation = this.#activation;
    const port = activation?.gateway.port;
    const token = activation?.tokens.get("crm-studio-actions");
    if (!activation || !port || !token) return null;
    return async (sql, params) => {
      const response = await fetch(`http://127.0.0.1:${port}/v1/database`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ version: 1, kind: "execute", sql, params: [...params] }),
        signal: AbortSignal.timeout(15_000),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !isRecord(body) || body.ok !== true || !isRecord(body.result)) {
        throw new Error("crm studio gateway write failed");
      }
      const rows = body.result.rows;
      if (!Array.isArray(rows) || !rows.every(isRecord)) {
        throw new Error("crm studio gateway write failed");
      }
      return rows;
    };
  }

  /**
   * The six MCP plugins for the local page. State, plain reason, and tool
   * count per plugin, plus the tools ready now. No token, path, or
   * loopback address crosses. Never throws.
   */
  async mcpPluginsStatus(): Promise<CrmMcpPluginsStatus> {
    const rows = await this.mcpPluginStatus().catch(() => []);
    const plugins = rows.map((row) => ({
      id: row.id,
      state: row.state,
      reason: row.state === "failed" ? mapMcpPluginReason(row.reason) : null,
      toolCount: row.toolCount,
    }));
    return {
      plugins,
      totalTools: plugins
        .filter((plugin) => plugin.state === "active")
        .reduce((sum, plugin) => sum + plugin.toolCount, 0),
    };
  }

  #studioDataState(): "inactive" | "failed" {
    return this.snapshot().state === "failed" ? "failed" : "inactive";
  }

  /**
   * One query function for the Studio surface, or null while CRM Studio is
   * not active. The request shape is the version 1 gateway shape. The token
   * stays in this process and in the request header only.
   */
  #studioQuery(): CrmStudioQuery | null {
    if (this.snapshot().state !== "active") return null;
    const activation = this.#activation;
    const port = activation?.gateway.port;
    const token = activation?.tokens.get("crm-studio-ui");
    if (!activation || !port || !token) return null;
    return async (sql, params) => {
      const response = await fetch(`http://127.0.0.1:${port}/v1/database`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ version: 1, kind: "query", sql, params: [...params] }),
        signal: AbortSignal.timeout(15_000),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !isRecord(body) || body.ok !== true || !isRecord(body.result)) {
        throw new Error("crm studio gateway query failed");
      }
      const rows = body.result.rows;
      if (!Array.isArray(rows) || !rows.every(isRecord)) {
        throw new Error("crm studio gateway query failed");
      }
      return rows;
    };
  }

  studioUrl(): string | null {
    if (this.snapshot().state !== "active") return null;
    const port = this.#activation?.supervisor?.getService("crm-studio-ui")?.port;
    return port ? `http://127.0.0.1:${port}/` : null;
  }

  /**
   * The licence state for the licence screen. No code, client name, or path
   * crosses. The owner account reads as owner and needs no code.
   */
  async licenceStatus(): Promise<CrmLicenceStatus> {
    return toLicenceStatus(
      await readCrmLicenceStatus({
        rootDir: this.#options.rootDir,
        accountEmail: this.#options.accountEmail,
        accountEmailVerified: this.#options.accountEmailVerified,
        ownerEmailHashes: this.#options.ownerEmailHashes,
        publicKeyHex: this.#options.licencePublicKeyHex,
        cipher: this.#options.licenceCipher,
      }),
    );
  }

  /**
   * Saves a licence code typed on the licence screen. Serialized with
   * activation, so a save cannot race the gate. A wrong code changes
   * nothing. After a valid save, activation can be tried again at once, and
   * a running runtime follows the new expiry.
   */
  saveLicence(code: string): Promise<CrmLicenceSaveResult> {
    return this.#serialize(async () => {
      const outcome = await saveCrmLicenceCode({
        rootDir: this.#options.rootDir,
        accountEmail: this.#options.accountEmail,
        accountEmailVerified: this.#options.accountEmailVerified,
        ownerEmailHashes: this.#options.ownerEmailHashes,
        publicKeyHex: this.#options.licencePublicKeyHex,
        cipher: this.#options.licenceCipher,
        code,
      });
      if (outcome.saved) {
        this.#licenceExpiresAt = outcome.status.expiresAt;
        if (this.snapshot().state === "active") this.#startExpiryWatch();
        this.#options.log?.("crm licence code saved from the licence screen");
      } else if (outcome.refusal) {
        this.#options.log?.(`crm licence code refused: ${outcome.refusal}`);
      }
      return { saved: outcome.saved, refusal: outcome.refusal, status: toLicenceStatus(outcome.status) };
    });
  }

  activate(): Promise<CrmStudioStatus> {
    return this.#serialize(() => this.#activate());
  }

  retry(): Promise<CrmStudioStatus> {
    return this.#serialize(async () => {
      await this.#stopInternal();
      return this.#activate();
    });
  }

  recover(reason: CrmStudioReason): Promise<CrmStudioStatus> {
    return this.#serialize(async () => {
      await this.#stopInternal();
      if (reason === "data-unreadable") await this.#restoreLatestBackup();
      return this.#activate();
    });
  }

  stop(): Promise<CrmStudioStatus> {
    return this.#serialize(async () => {
      await this.#stopInternal();
      this.#phase = null;
      this.#failureReason = null;
      this.#emit();
      void this.whatsappLinkStatus().catch(() => undefined);
      return this.snapshot();
    });
  }

  /** Final exit path only. The teardown stop is the graceful path. */
  killAllSync(): void {
    this.#activation?.supervisor?.killAllSync();
  }

  async flushLogs(): Promise<void> {
    await this.#logs.flush();
  }

  #serialize<T>(work: () => Promise<T>): Promise<T> {
    const run = this.#mutex.then(work, work);
    this.#mutex = run.catch(() => undefined);
    return run;
  }

  #emit(): void {
    const status = this.snapshot();
    for (const listener of [...this.#listeners]) {
      try {
        listener(status);
      } catch {
        // A broken listener must not break activation.
      }
    }
  }

  #mapFailureReason(): CrmStudioReason {
    if (this.#activation?.componentMissing) return "component-missing";
    const databaseError = this.#activation?.databaseError;
    if (databaseError === "locked") return "wrong-service";
    if (
      databaseError === "migration_failed" ||
      databaseError === "integrity_failed" ||
      databaseError === "data_unreadable"
    )
      return "data-unreadable";
    if (databaseError === "storage-full") return "storage-full";
    const failed = this.#activation?.supervisor?.getSnapshot()?.services.find((service) => service.status === "failed");
    switch (failed?.reason?.code) {
      case "port_unavailable":
        return "port-in-use";
      case "start_timeout":
      case "health_check_failed":
        return "timeout";
      case "spawn_failed":
      case "process_exited":
        return "unreachable";
      default:
        return "unknown";
    }
  }

  async #activate(): Promise<CrmStudioStatus> {
    if (this.snapshot().state === "active") return this.snapshot();
    if (this.#activation) await this.#stopInternal();

    // The licence gate runs before any service starts. A refusal starts
    // nothing: no database, no gateway socket, no child.
    const verdict = await checkCrmLicence({
      rootDir: this.#options.rootDir,
      accountEmail: this.#options.accountEmail,
      accountEmailVerified: this.#options.accountEmailVerified,
      ownerEmailHashes: this.#options.ownerEmailHashes,
      publicKeyHex: this.#options.licencePublicKeyHex,
      cipher: this.#options.licenceCipher,
    });
    if (!verdict.allowed) {
      this.#phase = "failed";
      this.#failureReason = "license-expired";
      this.#options.log?.(`crm activation refused by licence gate: ${verdict.refusal}`);
      this.#emit();
      return this.snapshot();
    }
    this.#licenceExpiresAt = verdict.expiresAt;
    this.#scrapeCredentials = await readCrmScrapeCredentials(this.#options.rootDir, this.#options.licenceCipher).catch(
      () => {
        this.#options.log?.("crm scrape credentials unreadable at activation");
        return {};
      },
    );
    for (const entry of Object.values(this.#scrapeCredentials)) {
      if (entry) registerSecretValue(entry.secret);
    }

    this.#phase = "starting";
    this.#failureReason = null;
    this.#emit();

    const root = this.#options.rootDir;
    await mkdir(join(root, "database"), { recursive: true, mode: 0o700 });
    await mkdir(join(root, "backups"), { recursive: true, mode: 0o700 });
    await mkdir(join(root, "runtime"), { recursive: true, mode: 0o700 });
    await mkdir(join(root, "logs"), { recursive: true, mode: 0o700 });
    await mkdir(join(root, "whatsapp", "files"), { recursive: true, mode: 0o700 });

    const whatsappApiKey = await loadOrCreateWhatsappApiKey(root, this.#options.licenceCipher);
    registerSecretValue(whatsappApiKey);
    const webhookSecret = randomBytes(32).toString("base64url");
    registerSecretValue(webhookSecret);
    const webhook = new WhatsappWebhookReceiver({
      secret: webhookSecret,
      onMessage: (message) => {
        this.#logs.write("crm-whatsapp", "stdout", `whatsapp message received (${message.body.length} chars)`);
        this.#options.onWhatsappMessage?.(message);
      },
      log: (message) => this.#logs.write("crm-whatsapp", "stderr", message),
    });
    await webhook.start();
    const whatsapp = new CrmWhatsappGateway({
      baseUrl: () => {
        const port = this.#activation?.supervisor?.getService("crm-whatsapp")?.port;
        return port ? `http://127.0.0.1:${port}` : null;
      },
      apiKey: () => this.#activation?.whatsappApiKey ?? null,
      sessionName: this.#options.whatsappSessionName,
      guard: new WhatsappSendGuard({
        mode: this.#options.whatsappSendMode ?? "test",
        testNumbers: this.#options.whatsappTestNumbers ?? [],
      }),
      webhook: () => {
        const url = webhook.url;
        return url ? { url, secret: webhookSecret } : null;
      },
    });

    const restoreFrom = this.#pendingRestore;
    this.#pendingRestore = undefined;
    const database = createCrmDatabase({
      dataDir: join(root, "database"),
      backupDir: join(root, "backups"),
      restoreFrom,
      logger: (message) => this.#logs.write("crm-database", "stdout", message),
    });

    const tokens = new Map<string, string>();
    for (const id of ["crm-worker", "crm-studio-ui", "crm-studio-actions", "crm-mcp"]) {
      const token = randomBytes(32).toString("base64url");
      tokens.set(id, token);
      registerSecretValue(token);
    }
    const gateway = new CrmDatabaseGateway({
      database,
      tokens: [
        { name: "crm-worker", token: tokens.get("crm-worker") ?? "", scope: "write" },
        { name: "crm-studio-ui", token: tokens.get("crm-studio-ui") ?? "", scope: "read" },
        // Studio actions write through a new narrow token. The gateway
        // accepts only the fixed Studio action statements for this scope.
        // The token stays in this process and never reaches a child or UI.
        { name: "crm-studio-actions", token: tokens.get("crm-studio-actions") ?? "", scope: "studio-write" },
        // crm-mcp writes: drafts, segments, tags, scores, jobs, replies, and
        // campaign state are tool writes. Read scope cannot serve the six
        // plugins. Dispatch stays locked in the sidecar and the main guard.
        { name: "crm-mcp", token: tokens.get("crm-mcp") ?? "", scope: "write" },
      ],
      log: (message) => this.#logs.write("crm-gateway", "stderr", message),
    });
    const gatewayPort = await gateway.bind();
    const workerControlToken = randomBytes(32).toString("base64url");
    registerSecretValue(workerControlToken);
    const mcpControlToken = randomBytes(32).toString("base64url");
    registerSecretValue(mcpControlToken);

    const activation: ActivationState = {
      database,
      gateway,
      supervisor: null,
      tokens,
      databaseError: null,
      componentMissing: null,
      whatsappApiKey,
      workerControlToken,
      mcpControlToken,
      whatsapp,
      webhook,
      webhookSecret,
    };
    const definitions = this.#definitions(activation, gatewayPort);
    const supervisor = new Supervisor(definitions);
    activation.supervisor = supervisor;
    this.#activation = activation;
    supervisor.subscribe(() => this.#emit());

    try {
      await supervisor.start();
      if (!(await this.#waitForWorkerGateway(activation))) {
        await this.#stopInternal();
        this.#phase = "failed";
        this.#failureReason = "timeout";
        this.#options.log?.("crm activation failed: worker did not reach the database gateway");
        this.#emit();
        return this.snapshot();
      }
      this.#phase = null;
      this.#startExpiryWatch();
      this.#options.onMcpServersChanged?.();
    } catch {
      // The supervisor already rolled back the services that had started, in
      // reverse order. The database keeps its data and its backup.
      this.#phase = null;
      this.#options.log?.(`crm activation failed: ${this.#mapFailureReason()}`);
    }
    this.#emit();
    // The WhatsApp panel may already be open with a stale gateway-inactive
    // reason from before activation. Read the real link state now so the
    // change event reaches it without a press. Activation never creates a
    // session; this only reads.
    void this.whatsappLinkStatus().catch(() => undefined);
    return this.snapshot();
  }

  async #waitForWorkerGateway(activation: ActivationState): Promise<boolean> {
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      const port = activation.supervisor?.getService("crm-worker")?.port;
      if (port) {
        try {
          const response = await fetch(`http://127.0.0.1:${port}/health`, {
            signal: AbortSignal.timeout(2_000),
          });
          const body = response.ok ? await response.json().catch(() => null) : null;
          if (isRecord(body) && body.gateway === "connected") return true;
        } catch {
          // The worker retries its gateway poll. Keep waiting within the bound.
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    return false;
  }

  async #restoreLatestBackup(): Promise<void> {
    const root = this.#options.rootDir;
    const backupsDir = join(root, "backups");
    let names: string[] = [];
    try {
      names = (await readdir(backupsDir)).filter((name) => name.endsWith(".tar.gz")).sort();
    } catch {
      return;
    }
    const latest = names.at(-1);
    if (!latest) return;
    // Move the unreadable data aside. Nothing is deleted.
    const stamp = new Date().toISOString().replace(/[:.]/gu, "-");
    await rename(join(root, "database"), join(root, `database-unreadable-${stamp}`)).catch(() => undefined);
    await mkdir(join(root, "database"), { recursive: true, mode: 0o700 });
    this.#pendingRestore = new Uint8Array(await readFile(join(backupsDir, latest)));
  }

  async #stopInternal(): Promise<void> {
    if (this.#expiryTimer) {
      clearTimeout(this.#expiryTimer);
      this.#expiryTimer = null;
    }
    this.#stopWhatsappWatcher();
    // The gateway is going down. A panel that showed waiting or connected
    // hears the honest state instead of keeping a stale one. The session
    // itself stays in the gateway store and returns on the next activation.
    if (this.#lastWhatsappLink?.state === "waiting-scan" || this.#lastWhatsappLink?.state === "connected") {
      this.#recordWhatsappLink({ state: "failed", reason: "gateway-inactive", qr: null });
    }
    const activation = this.#activation;
    this.#activation = null;
    if (!activation) return;
    await activation.supervisor?.stop().catch(() => undefined);
    this.#options.onMcpServersChanged?.();
    await activation.webhook.stop().catch(() => undefined);
    await activation.gateway.close().catch(() => undefined);
    await this.#logs.flush();
  }

  #startExpiryWatch(): void {
    if (this.#expiryTimer) clearTimeout(this.#expiryTimer);
    this.#expiryTimer = null;
    const expiresAt = this.#licenceExpiresAt;
    if (expiresAt === null) return;
    // Wake at the expiry time so the status turns honest at once. A far
    // expiry wakes in 60 seconds and reschedules from there.
    const delay = Math.min(60_000, Math.max(0, expiresAt - Date.now() + 250));
    this.#expiryTimer = setTimeout(() => {
      this.#expiryTimer = null;
      if (this.#licenceExpiresAt === null || Date.now() <= this.#licenceExpiresAt) {
        this.#startExpiryWatch();
        return;
      }
      void this.#serialize(async () => {
        await this.#stopInternal();
        this.#phase = "failed";
        this.#failureReason = "license-expired";
        this.#emit();
      });
    }, delay);
    this.#expiryTimer.unref?.();
  }

  #workerRuntime(): CrmWorkerRuntime | null {
    if (this.#options.workerRuntime !== undefined) return this.#options.workerRuntime;
    return {
      pythonPath: "python3",
      entryPath: join(__dirname, "..", "..", "plugins", "crm-studio", "worker", "crm_worker.py"),
      bundleRoot: null,
      label: "development",
    };
  }

  #definitions(activation: ActivationState, gatewayPort: number): ServiceDefinition[] {
    const restart = { maxRestarts: 3, baseDelayMs: 500, maxDelayMs: 5_000, stableMs: 30_000 };
    const childHealth =
      (serviceId: string) =>
      async (context: { port?: number }): Promise<boolean> => {
        if (!context.port) return false;
        try {
          const response = await fetch(`http://127.0.0.1:${context.port}/health`, {
            signal: AbortSignal.timeout(2_000),
          });
          if (!response.ok) return false;
          const body = await response.json().catch(() => null);
          return isRecord(body) && body.ok === true && body.service === serviceId;
        } catch {
          return false;
        }
      };
    const childAdapter = (serviceId: string) => ({
      spawn: (_definition: ServiceDefinition, context: { port?: number; env: Record<string, string> }) => {
        const configLine = JSON.stringify({
          role: serviceId,
          gatewayPort,
          gatewayToken: activation.tokens.get(serviceId) ?? "",
          studioText: serviceId === "crm-studio-ui" ? this.#options.studioText() : undefined,
        });
        return this.#options.spawnChild({
          serviceId,
          port: context.port ?? 0,
          configLine,
          env: context.env,
          onLine: (stream, line) => this.#logs.write(serviceId, stream, line),
        });
      },
    });

    return [
      {
        id: "crm-database",
        adapter: {
          spawn: () => {
            let resolveExit: (info: { code: number | null; signal: string | null }) => void = () => undefined;
            const exited = new Promise<{ code: number | null; signal: string | null }>((resolve) => {
              resolveExit = resolve;
            });
            activation.databaseError = null;
            void activation.database.start().catch((error: unknown) => {
              activation.databaseError =
                error instanceof CrmDatabaseError
                  ? error.code
                  : error instanceof Error && "code" in error && error.code === "ENOSPC"
                    ? "storage-full"
                    : "start_failed";
              this.#logs.write("crm-database", "stderr", `database start failed: ${activation.databaseError}`);
              resolveExit({ code: 1, signal: null });
            });
            return {
              pid: process.pid,
              exited,
              kill: () => {
                void activation.database
                  .stop()
                  .catch(() => undefined)
                  .then(() => resolveExit({ code: 0, signal: null }));
              },
            };
          },
        },
        healthCheck: async () => {
          if (activation.databaseError) return false;
          const health = await activation.database.health().catch(() => null);
          return health?.status === "ok" && health.appTableCount === 23;
        },
        startTimeoutMs: 120_000,
        healthPollMs: 250,
        healthIntervalMs: 10_000,
        healthFailureThreshold: 3,
        stopTimeoutMs: 15_000,
        restart,
      },
      {
        id: "crm-worker",
        dependsOn: ["crm-database"],
        adapter: {
          spawn: (_definition: ServiceDefinition, context: { port?: number; env: Record<string, string> }) => {
            const runtime = this.#workerRuntime();
            if (!runtime) {
              activation.componentMissing = "crm-worker";
              throw new Error("CRM Python worker bundle is not present in this installation");
            }
            const configLine = JSON.stringify({
              role: "crm-worker",
              gatewayPort,
              gatewayToken: activation.tokens.get("crm-worker") ?? "",
              controlToken: activation.workerControlToken,
              runtimeLabel: runtime.label,
              whatsappDispatch: {
                mode: "test",
                allowlist: [...(this.#options.whatsappTestNumbers ?? [])],
              },
              jobRunner: { ...(this.#options.crmJobRunner ?? {}) },
              posting: { ...(this.#options.crmPosting ?? {}) },
              scrapeRoutes: {
                officialApiSources: [...(this.#options.crmScrape?.officialApiSources ?? [])],
                apifyConnected: this.#options.crmScrape?.apifyConnected === true,
              },
              scrapeCredentials: crmScrapeWorkerCredentials(this.#scrapeCredentials),
              scrapeApi: {
                ...(this.#options.crmScrape?.apiBases ? { bases: this.#options.crmScrape.apiBases } : {}),
                ...(this.#options.crmScrape?.apifyPollMs !== undefined
                  ? { apifyPollMs: this.#options.crmScrape.apifyPollMs }
                  : {}),
                ...(this.#options.crmScrape?.apifyTimeoutMs !== undefined
                  ? { apifyTimeoutMs: this.#options.crmScrape.apifyTimeoutMs }
                  : {}),
              },
              scrapeDirect: {
                ...(this.#options.crmScrape?.minIntervalMs !== undefined
                  ? { minIntervalMs: this.#options.crmScrape.minIntervalMs }
                  : {}),
                ...(this.#options.crmScrape?.randomIntervalMs !== undefined
                  ? { randomIntervalMs: [...this.#options.crmScrape.randomIntervalMs] }
                  : {}),
                ...(this.#options.crmScrape?.timeoutMs !== undefined
                  ? { timeoutMs: this.#options.crmScrape.timeoutMs }
                  : {}),
                ...(this.#options.crmScrape?.maxBytes !== undefined
                  ? { maxBytes: this.#options.crmScrape.maxBytes }
                  : {}),
                allowHosts: [...(this.#options.crmScrape?.allowHosts ?? [])],
              },
            });
            return this.#options.spawnChild({
              serviceId: "crm-worker",
              port: context.port ?? 0,
              configLine,
              kind: "process",
              execPath: runtime.pythonPath,
              entryPath: runtime.entryPath,
              args: [runtime.entryPath],
              cwd: join(this.#options.rootDir, "runtime"),
              env: { ...context.env, ...crmWorkerEnv(runtime, process.platform) },
              onLine: (stream, line) => this.#logs.write("crm-worker", stream, line),
            });
          },
        },
        needsPort: true,
        healthCheck: childHealth("crm-worker"),
        startTimeoutMs: 30_000,
        healthIntervalMs: 10_000,
        restart,
      },
      {
        id: "crm-gateway",
        dependsOn: ["crm-database"],
        adapter: {
          spawn: () => {
            let resolveExit: (info: { code: number | null; signal: string | null }) => void = () => undefined;
            const exited = new Promise<{ code: number | null; signal: string | null }>((resolve) => {
              resolveExit = resolve;
            });
            activation.gateway.setAccepting(true);
            this.#logs.write("crm-gateway", "stdout", "database gateway accepting on loopback");
            return {
              pid: process.pid,
              exited,
              kill: () => {
                activation.gateway.setAccepting(false);
                resolveExit({ code: 0, signal: null });
              },
            };
          },
        },
        healthCheck: async () => {
          // A real gateway request with the worker token, not a stored flag.
          try {
            const response = await fetch(`http://127.0.0.1:${gatewayPort}/v1/database`, {
              method: "POST",
              headers: {
                "content-type": "application/json",
                authorization: `Bearer ${activation.tokens.get("crm-worker") ?? ""}`,
              },
              body: JSON.stringify({ version: 1, kind: "health" }),
              signal: AbortSignal.timeout(5_000),
            });
            if (!response.ok) return false;
            const body = await response.json().catch(() => null);
            return isRecord(body) && body.ok === true && isRecord(body.result) && body.result.status === "ok";
          } catch {
            return false;
          }
        },
        startTimeoutMs: 30_000,
        healthIntervalMs: 10_000,
        restart,
      },
      {
        id: "crm-whatsapp",
        dependsOn: ["crm-database", "crm-gateway"],
        adapter: {
          spawn: (_definition: ServiceDefinition, context: { port?: number; env: Record<string, string> }) => {
            const entryPath = this.#options.whatsappEntryPath ?? null;
            const launcherPath = this.#options.whatsappLauncherPath;
            if (!entryPath || !launcherPath) {
              activation.componentMissing = "crm-whatsapp";
              throw new Error("WhatsApp gateway bundle is not present in this installation");
            }
            return this.#options.spawnChild({
              serviceId: "crm-whatsapp",
              port: context.port ?? 0,
              configLine: null,
              entryPath: launcherPath,
              execPath: this.#options.whatsappExecPath,
              cwd: join(this.#options.rootDir, "whatsapp"),
              env: {
                ...context.env,
                ...whatsappSidecarEnv({
                  rootDir: this.#options.rootDir,
                  port: context.port ?? 0,
                  apiKey: activation.whatsappApiKey,
                  entryPath,
                }),
              },
              onLine: (stream, line) => this.#logs.write("crm-whatsapp", stream, line),
            });
          },
        },
        needsPort: true,
        healthCheck: async (context: { port?: number }) => {
          if (!context.port) return false;
          const probe = new CrmWhatsappGateway({
            baseUrl: () => `http://127.0.0.1:${context.port}`,
            apiKey: () => activation.whatsappApiKey,
            guard: new WhatsappSendGuard({ mode: "test", testNumbers: [] }),
          });
          return probe.health();
        },
        startTimeoutMs: 120_000,
        healthPollMs: 500,
        healthIntervalMs: 10_000,
        healthFailureThreshold: 3,
        stopTimeoutMs: 15_000,
        restart,
      },
      {
        id: "crm-studio-ui",
        dependsOn: ["crm-gateway"],
        adapter: childAdapter("crm-studio-ui"),
        needsPort: true,
        healthCheck: childHealth("crm-studio-ui"),
        startTimeoutMs: 30_000,
        healthIntervalMs: 10_000,
        restart,
      },
      {
        id: "crm-mcp",
        // The plugins read and write CRM data and lean on worker jobs, so
        // they start only after the database, the worker, and the gateway.
        // A plugin never reads active while any of those is not ready.
        dependsOn: ["crm-database", "crm-worker", "crm-gateway"],
        adapter: {
          spawn: (_definition: ServiceDefinition, context: { port?: number; env: Record<string, string> }) => {
            const runtime = this.#workerRuntime();
            if (!runtime) {
              activation.componentMissing = "crm-mcp";
              throw new Error("CRM Python worker bundle is not present in this installation");
            }
            const entryPath = crmMcpEntryPath(
              runtime,
              join(__dirname, "..", "..", "plugins", "crm-studio", "mcp", "crm_mcp.py"),
            );
            const configLine = JSON.stringify({
              role: "crm-mcp",
              gatewayPort,
              gatewayToken: activation.tokens.get("crm-mcp") ?? "",
              controlToken: activation.mcpControlToken,
              runtimeLabel: runtime.label,
              // Activation already passed the licence gate. The sidecar
              // re-checks expiry on every tool call, so a licence that ends
              // mid-run locks tools even before the runtime stop lands.
              licence: {
                allowed: true,
                expiresAtEpoch: this.#licenceExpiresAt === null ? null : Math.floor(this.#licenceExpiresAt / 1_000),
              },
              dispatch: {
                mode: "test",
                allowlist: [...(this.#options.whatsappTestNumbers ?? [])],
              },
            });
            return this.#options.spawnChild({
              serviceId: "crm-mcp",
              port: context.port ?? 0,
              configLine,
              kind: "process",
              execPath: runtime.pythonPath,
              entryPath,
              args: [entryPath],
              cwd: join(this.#options.rootDir, "runtime"),
              env: { ...context.env, ...crmWorkerEnv(runtime, process.platform) },
              onLine: (stream, line) => this.#logs.write("crm-mcp", stream, line),
            });
          },
        },
        needsPort: true,
        healthCheck: async (context: { port?: number }) => {
          if (!context.port) return false;
          const health = await readCrmMcpHealth(context.port);
          return (
            health?.ok === true &&
            health.service === "crm-mcp" &&
            health.gateway === "connected" &&
            health.toolsTotal === 39
          );
        },
        startTimeoutMs: 30_000,
        healthIntervalMs: 10_000,
        restart,
      },
    ];
  }
}
