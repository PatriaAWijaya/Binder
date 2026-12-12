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
// WAHA NOWEB sidecar child), crm-studio-ui (child), crm-mcp (child).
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
import type { CrmStudioReason, CrmStudioStatus } from "@openbot/contracts/ipc";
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
import { CrmDatabaseGateway } from "./crm-database-gateway";
import { type CrmLicenceCipher, checkCrmLicence } from "./crm-licence";
import {
  CrmWhatsappGateway,
  loadOrCreateWhatsappApiKey,
  type WhatsappMessage,
  WhatsappSendGuard,
  type WhatsappSendMode,
  WhatsappWebhookReceiver,
  whatsappSidecarEnv,
} from "./crm-whatsapp";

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
  cwd?: string;
  /** Executable override for the node spawner. Electron utilityProcess ignores it. */
  execPath?: string;
  onLine: (stream: "stdout" | "stderr", line: string) => void;
}

export type CrmChildSpawner = (input: CrmChildSpawnInput) => ProcessHandle;

interface CrmStudioText {
  title: string;
  description: string;
  leads: string;
  campaigns: string;
  waiting: string;
  empty: string;
}

export interface CrmStudioRuntimeOptions {
  /** `<userData>/crm-studio`. Data, backups, runtime, and logs live inside. */
  rootDir: string;
  accountName: () => string | null;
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
    const child = spawn(input.execPath ?? execPath, [input.entryPath ?? hostPath], {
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
  whatsappApiKey: string;
  whatsapp: CrmWhatsappGateway;
  webhook: WhatsappWebhookReceiver;
  webhookSecret: string;
}

export class CrmStudioRuntime {
  readonly #options: CrmStudioRuntimeOptions;
  readonly #logs: CrmServiceLogWriter;
  #activation: ActivationState | null = null;
  #phase: "inactive" | "starting" | "failed" | null = null;
  #failureReason: CrmStudioReason | null = null;
  #licenceExpiresAt: number | null = null;
  #expiryTimer: ReturnType<typeof setInterval> | null = null;
  #mutex: Promise<unknown> = Promise.resolve();
  #pendingRestore: Uint8Array | undefined;
  #listeners = new Set<(status: CrmStudioStatus) => void>();

  constructor(options: CrmStudioRuntimeOptions) {
    this.#options = options;
    this.#logs = new CrmServiceLogWriter(options.rootDir);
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
        reason: found?.reason?.code ?? null,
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

  studioUrl(): string | null {
    if (this.snapshot().state !== "active") return null;
    const port = this.#activation?.supervisor?.getService("crm-studio-ui")?.port;
    return port ? `http://127.0.0.1:${port}/` : null;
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
    const databaseError = this.#activation?.databaseError;
    if (databaseError === "locked") return "wrong-service";
    if (databaseError === "migration_failed" || databaseError === "integrity_failed") return "data-unreadable";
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
      accountName: this.#options.accountName,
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
    for (const id of ["crm-worker", "crm-studio-ui", "crm-mcp"]) {
      const token = randomBytes(32).toString("base64url");
      tokens.set(id, token);
      registerSecretValue(token);
    }
    const gateway = new CrmDatabaseGateway({
      database,
      tokens: [
        { name: "crm-worker", token: tokens.get("crm-worker") ?? "", scope: "write" },
        { name: "crm-studio-ui", token: tokens.get("crm-studio-ui") ?? "", scope: "read" },
        { name: "crm-mcp", token: tokens.get("crm-mcp") ?? "", scope: "read" },
      ],
      log: (message) => this.#logs.write("crm-gateway", "stderr", message),
    });
    const gatewayPort = await gateway.bind();

    const activation: ActivationState = {
      database,
      gateway,
      supervisor: null,
      tokens,
      databaseError: null,
      whatsappApiKey,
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
    } catch {
      // The supervisor already rolled back the services that had started, in
      // reverse order. The database keeps its data and its backup.
      this.#phase = null;
      this.#options.log?.(`crm activation failed: ${this.#mapFailureReason()}`);
    }
    this.#emit();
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
      clearInterval(this.#expiryTimer);
      this.#expiryTimer = null;
    }
    const activation = this.#activation;
    this.#activation = null;
    if (!activation) return;
    await activation.supervisor?.stop().catch(() => undefined);
    await activation.webhook.stop().catch(() => undefined);
    await activation.gateway.close().catch(() => undefined);
    await this.#logs.flush();
  }

  #startExpiryWatch(): void {
    if (this.#expiryTimer) clearInterval(this.#expiryTimer);
    if (this.#licenceExpiresAt === null) return;
    this.#expiryTimer = setInterval(() => {
      if (this.#licenceExpiresAt !== null && Date.now() > this.#licenceExpiresAt) {
        void this.#serialize(async () => {
          await this.#stopInternal();
          this.#phase = "failed";
          this.#failureReason = "license-expired";
          this.#emit();
        });
      }
    }, 60_000);
    this.#expiryTimer.unref?.();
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
          return health?.status === "ok" && health.appTableCount === 18;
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
        adapter: childAdapter("crm-worker"),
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
        dependsOn: ["crm-gateway"],
        adapter: childAdapter("crm-mcp"),
        needsPort: true,
        healthCheck: childHealth("crm-mcp"),
        startTimeoutMs: 30_000,
        healthIntervalMs: 10_000,
        restart,
      },
    ];
  }
}
