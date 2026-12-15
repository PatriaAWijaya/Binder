// The bundled WhatsApp gateway (WAHA, NOWEB engine) as a supervisor sidecar,
// plus the main process client that talks to it.
//
// Facts verified in the WAHA source (Apache-2.0 reference checkout):
// - `app.listen(config.port)` binds every interface; no env sets the bind
//   host. `WHATSAPP_API_HOSTNAME` only builds the base URL. The launcher
//   (`crm-whatsapp-launcher.ts`) forces loopback before WAHA loads.
// - Session data lives under `WAHA_LOCAL_STORE_BASE_DIR` (default
//   `./.sessions`); media files under `WHATSAPP_FILES_FOLDER`.
// - Auth is the `X-Api-Key` header; a plain `WAHA_API_KEY` is accepted.
// - Dashboard and Swagger default on; `WAHA_DASHBOARD_ENABLED=false` and
//   `WHATSAPP_SWAGGER_ENABLED=false` turn them off.
// - Endpoints used here: `GET /ping`, `GET /api/sessions`,
//   `GET /api/sessions/:session`, `POST /api/sessions`,
//   `POST /api/sessions/:session/start`, `POST /api/sessions/:session/logout`,
//   `DELETE /api/sessions/:session`,
//   `GET /api/:session/auth/qr?format=raw`, `POST /api/sendText`,
//   `GET /api/:session/groups`, `GET /api/:session/groups/:id/participants`,
//   `GET /api/:session/chats/:chatId/messages`. Session webhook config
//   accepts `customHeaders`.
//
// The API key is per install, random, sealed with the same secure store
// cipher as the licence, or a mode 0600 file under `runtime/` when the
// cipher cannot persist. It travels only in the child environment and in
// main process request headers. It never enters an IPC payload, the UI, or
// a log; the runtime registers it with log redaction before first use.
//
// Activation starts the gateway process only. It never creates a WhatsApp
// session and never pairs a number. Session creation is an explicit main
// process call, and WAHA itself restarts a previously paired session on
// boot from its own store.

import { randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { join } from "node:path";
import type { CrmLicenceCipher } from "./crm-licence";

export const CRM_WHATSAPP_SESSION = "crm-studio";
export const CRM_WHATSAPP_WEBHOOK_HEADER = "x-binder-webhook-secret";

const API_KEY_MIN_LENGTH = 32;
const WEBHOOK_BODY_LIMIT = 1024 * 1024;

/** Loads the per install WAHA API key, or creates and stores a new one. */
export async function loadOrCreateWhatsappApiKey(rootDir: string, cipher?: CrmLicenceCipher): Promise<string> {
  const sealedPath = join(rootDir, "whatsapp-api-key.enc");
  const plainPath = join(rootDir, "runtime", "whatsapp-api-key");
  if (cipher) {
    const sealed = await readFile(sealedPath, "utf8").catch(() => null);
    if (sealed?.trim()) {
      try {
        const key = cipher.decrypt(Buffer.from(sealed.trim(), "base64")).trim();
        if (key.length >= API_KEY_MIN_LENGTH) return key;
      } catch {
        // A sealed value that no longer decrypts is replaced below. The old
        // key only ever authenticated the local sidecar, so rotation is safe.
      }
    }
  }
  const plain = await readFile(plainPath, "utf8").catch(() => null);
  const existing = plain?.trim() ?? "";
  const key = existing.length >= API_KEY_MIN_LENGTH ? existing : randomBytes(32).toString("base64url");
  if (cipher?.canPersist()) {
    try {
      const sealed = cipher.encrypt(key).toString("base64");
      if (cipher.decrypt(Buffer.from(sealed, "base64")) === key) {
        await mkdir(rootDir, { recursive: true, mode: 0o700 });
        const temporary = `${sealedPath}.tmp`;
        await writeFile(temporary, `${sealed}\n`, { mode: 0o600 });
        await rename(temporary, sealedPath);
        await rm(plainPath, { force: true });
        return key;
      }
    } catch {
      // Fall through to the mode 0600 file.
    }
  }
  await mkdir(join(rootDir, "runtime"), { recursive: true, mode: 0o700 });
  await writeFile(plainPath, `${key}\n`, { mode: 0o600 });
  return key;
}

export interface WhatsappSidecarEnvInput {
  rootDir: string;
  port: number;
  apiKey: string;
  entryPath: string;
}

/** The complete WAHA environment. Every relevant variable is set explicitly. */
export function whatsappSidecarEnv(input: WhatsappSidecarEnvInput): Record<string, string> {
  const whatsappDir = join(input.rootDir, "whatsapp");
  return {
    BINDER_WAHA_ENTRY: input.entryPath,
    NODE_ENV: "production",
    WHATSAPP_DEFAULT_ENGINE: "NOWEB",
    WAHA_API_KEY: input.apiKey,
    WHATSAPP_API_PORT: String(input.port),
    WHATSAPP_API_HOSTNAME: "127.0.0.1",
    WAHA_BASE_URL: `http://127.0.0.1:${input.port}`,
    WAHA_LOCAL_STORE_BASE_DIR: whatsappDir,
    WHATSAPP_FILES_FOLDER: join(whatsappDir, "files"),
    WAHA_DASHBOARD_ENABLED: "false",
    WHATSAPP_SWAGGER_ENABLED: "false",
    WAHA_APPS_ENABLED: "false",
  };
}

/** Canonical phone digits from a bare number or a WAHA chat id. */
export function canonicalPhone(value: string): string {
  const local = value.trim().split("@")[0] ?? "";
  return local.replace(/\D/gu, "");
}

export type WhatsappSendMode = "test" | "open";

export interface WhatsappSendGuardOptions {
  mode: WhatsappSendMode;
  /** Configured test numbers, any format. Compared as canonical digits. */
  testNumbers: readonly string[];
}

export class WhatsappSendRefusedError extends Error {
  readonly code = "send-not-allowed";
  constructor() {
    super("WhatsApp send refused: test mode allows configured test numbers only");
    this.name = "WhatsappSendRefusedError";
  }
}

/**
 * The send guard. Test mode is the default and an empty allowlist refuses
 * every send before any HTTP dispatch. Open mode exists only when a caller
 * configures it explicitly; nothing in the app does yet.
 */
export class WhatsappSendGuard {
  readonly #mode: WhatsappSendMode;
  readonly #allowed: ReadonlySet<string>;

  constructor(options: WhatsappSendGuardOptions) {
    this.#mode = options.mode;
    this.#allowed = new Set(options.testNumbers.map(canonicalPhone).filter(Boolean));
  }

  assertAllowed(recipient: string): string {
    const phone = canonicalPhone(recipient);
    if (!phone) throw new WhatsappSendRefusedError();
    if (this.#mode === "test" && !this.#allowed.has(phone)) throw new WhatsappSendRefusedError();
    return phone;
  }
}

export interface WhatsappSessionStatus {
  name: string;
  /** WAHA status such as WORKING or SCAN_QR_CODE, or NOT_CREATED. */
  status: string;
}

export interface WhatsappGroup {
  id: string;
  name: string;
  participantsCount: number | null;
}

export interface WhatsappParticipant {
  id: string;
  phone: string;
  admin: boolean;
}

export interface WhatsappMessage {
  id: string;
  from: string;
  body: string;
  timestamp: number | null;
  fromMe: boolean;
}

interface JsonRecord {
  readonly [key: string]: unknown;
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function textField(record: JsonRecord, key: string): string {
  const value = record[key];
  return typeof value === "string" ? value : "";
}

export interface CrmWhatsappGatewayOptions {
  /** Read at call time, so a supervisor restart with a new port is followed. */
  baseUrl: () => string | null;
  apiKey: () => string | null;
  sessionName?: string;
  guard: WhatsappSendGuard;
  /** Loopback webhook receiver URL and secret, read at session start time. */
  webhook?: () => { url: string; secret: string } | null;
  fetchImpl?: typeof fetch;
}

/**
 * Main process client for the sidecar. Every call carries the API key from
 * inside the main process only. Errors carry a status code, never the key,
 * the request body, or a phone number.
 */
export class CrmWhatsappGateway {
  readonly #options: CrmWhatsappGatewayOptions;
  readonly #session: string;

  constructor(options: CrmWhatsappGatewayOptions) {
    this.#options = options;
    this.#session = options.sessionName ?? CRM_WHATSAPP_SESSION;
  }

  get sessionName(): string {
    return this.#session;
  }

  async #request(path: string, init: { method?: string; body?: unknown; timeoutMs?: number } = {}): Promise<unknown> {
    const baseUrl = this.#options.baseUrl();
    const apiKey = this.#options.apiKey();
    if (!baseUrl || !apiKey) throw new Error("WhatsApp gateway is not active");
    const fetchImpl = this.#options.fetchImpl ?? fetch;
    const response = await fetchImpl(`${baseUrl}${path}`, {
      method: init.method ?? "GET",
      headers: {
        "x-api-key": apiKey,
        ...(init.body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(init.timeoutMs ?? 20_000),
    });
    if (!response.ok) {
      await response.text().catch(() => "");
      throw new Error(`WhatsApp gateway request failed with status ${response.status}`);
    }
    return response.json().catch(() => null);
  }

  /** Real health: ping answers and the API key is accepted. */
  async health(): Promise<boolean> {
    try {
      const baseUrl = this.#options.baseUrl();
      const apiKey = this.#options.apiKey();
      if (!baseUrl || !apiKey) return false;
      const fetchImpl = this.#options.fetchImpl ?? fetch;
      const ping = await fetchImpl(`${baseUrl}/ping`, { signal: AbortSignal.timeout(5_000) });
      if (!ping.ok) return false;
      const pingBody = await ping.json().catch(() => null);
      if (!isRecord(pingBody) || pingBody.message !== "pong") return false;
      const sessions = await fetchImpl(`${baseUrl}/api/sessions`, {
        headers: { "x-api-key": apiKey },
        signal: AbortSignal.timeout(5_000),
      });
      if (!sessions.ok) return false;
      const list = await sessions.json().catch(() => null);
      return Array.isArray(list);
    } catch {
      return false;
    }
  }

  async sessionStatus(): Promise<WhatsappSessionStatus> {
    try {
      const body = await this.#request(`/api/sessions/${encodeURIComponent(this.#session)}`, { timeoutMs: 8_000 });
      if (isRecord(body)) {
        return { name: textField(body, "name") || this.#session, status: textField(body, "status") || "UNKNOWN" };
      }
      return { name: this.#session, status: "UNKNOWN" };
    } catch (error) {
      if (error instanceof Error && error.message.endsWith("status 404")) {
        return { name: this.#session, status: "NOT_CREATED" };
      }
      throw error;
    }
  }

  /**
   * Creates and starts the session with the local webhook attached. Explicit
   * main process call only; activation never calls this, so no pairing flow
   * begins until a later stage asks for the QR code.
   */
  async startSession(): Promise<WhatsappSessionStatus> {
    const webhook = this.#options.webhook?.() ?? null;
    const body = await this.#request("/api/sessions", {
      method: "POST",
      body: {
        name: this.#session,
        start: true,
        config: webhook
          ? {
              webhooks: [
                {
                  url: webhook.url,
                  events: ["message"],
                  customHeaders: [{ name: CRM_WHATSAPP_WEBHOOK_HEADER, value: webhook.secret }],
                },
              ],
            }
          : {},
      },
    });
    if (isRecord(body)) {
      return { name: textField(body, "name") || this.#session, status: textField(body, "status") || "STARTING" };
    }
    return this.sessionStatus();
  }

  /** Raw QR payload for the in app renderer. Null when no QR is pending. */
  async qr(): Promise<string | null> {
    const body = await this.#request(`/api/${encodeURIComponent(this.#session)}/auth/qr?format=raw`, {
      timeoutMs: 8_000,
    });
    if (isRecord(body) && typeof body.value === "string" && body.value) return body.value;
    return null;
  }

  /** Starts a session that already exists. Pairing data stays, so no QR is needed when it is still valid. */
  async startExistingSession(): Promise<WhatsappSessionStatus> {
    await this.#request(`/api/sessions/${encodeURIComponent(this.#session)}/start`, { method: "POST" });
    return this.sessionStatus();
  }

  /**
   * Logs the session out of WhatsApp. The linked device is removed on the
   * phone and the pairing data is cleared. The session config stays.
   */
  async logoutSession(): Promise<void> {
    await this.#request(`/api/sessions/${encodeURIComponent(this.#session)}/logout`, { method: "POST" });
  }

  /** Deletes the session and its config. A later link creates a fresh session. */
  async deleteSession(): Promise<void> {
    await this.#request(`/api/sessions/${encodeURIComponent(this.#session)}`, { method: "DELETE" });
  }

  /** Sends one text message. The guard runs before any HTTP dispatch. */
  async sendText(recipient: string, text: string): Promise<{ id: string }> {
    const phone = this.#options.guard.assertAllowed(recipient);
    const body = await this.#request("/api/sendText", {
      method: "POST",
      body: { session: this.#session, chatId: `${phone}@c.us`, text },
    });
    return { id: isRecord(body) ? textField(body, "id") : "" };
  }

  async groups(): Promise<WhatsappGroup[]> {
    const body = await this.#request(`/api/${encodeURIComponent(this.#session)}/groups`);
    if (!Array.isArray(body)) return [];
    return body.filter(isRecord).map((group) => ({
      id: textField(group, "id"),
      name: textField(group, "name") || textField(group, "subject"),
      participantsCount:
        typeof group.participantsCount === "number"
          ? group.participantsCount
          : Array.isArray(group.participants)
            ? group.participants.length
            : null,
    }));
  }

  async participants(groupId: string): Promise<WhatsappParticipant[]> {
    const body = await this.#request(
      `/api/${encodeURIComponent(this.#session)}/groups/${encodeURIComponent(groupId)}/participants`,
    );
    if (!Array.isArray(body)) return [];
    return body.filter(isRecord).map((participant) => {
      const id = textField(participant, "id");
      return {
        id,
        phone: canonicalPhone(id),
        admin: participant.role === "admin" || participant.role === "superadmin" || participant.isAdmin === true,
      };
    });
  }

  /** Polling fallback for received messages in one chat. */
  async pollMessages(chatId: string, limit = 20): Promise<WhatsappMessage[]> {
    const phone = canonicalPhone(chatId);
    const id = chatId.includes("@") ? chatId : `${phone}@c.us`;
    const body = await this.#request(
      `/api/${encodeURIComponent(this.#session)}/chats/${encodeURIComponent(id)}/messages?limit=${limit}&downloadMedia=false`,
    );
    if (!Array.isArray(body)) return [];
    return body.filter(isRecord).map(normalizeMessage);
  }
}

function normalizeMessage(record: JsonRecord): WhatsappMessage {
  return {
    id: textField(record, "id"),
    from: textField(record, "from"),
    body: textField(record, "body"),
    timestamp: typeof record.timestamp === "number" ? record.timestamp : null,
    fromMe: record.fromMe === true,
  };
}

export interface WhatsappWebhookReceiverOptions {
  secret: string;
  onMessage: (message: WhatsappMessage) => void;
  log?: (message: string) => void;
}

/**
 * Loopback webhook receiver for WAHA message events. WAHA persists the
 * webhook URL and secret in its session store, so a restarted gateway can
 * post to a stale port with a stale secret until `startSession` re-applies
 * the config. The secret check rejects those posts; polling is the fallback.
 */
export class WhatsappWebhookReceiver {
  readonly #options: WhatsappWebhookReceiverOptions;
  #server: Server | null = null;
  #port: number | null = null;

  constructor(options: WhatsappWebhookReceiverOptions) {
    this.#options = options;
  }

  get url(): string | null {
    return this.#port ? `http://127.0.0.1:${this.#port}/waha-webhook` : null;
  }

  async start(): Promise<string> {
    if (this.#server && this.url) return this.url;
    const server = createServer((request, response) => {
      void this.#handle(request, response);
    });
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const address = server.address();
    this.#server = server;
    this.#port = typeof address === "object" && address ? address.port : null;
    if (!this.url) throw new Error("WhatsApp webhook receiver did not bind");
    return this.url;
  }

  async stop(): Promise<void> {
    const server = this.#server;
    this.#server = null;
    this.#port = null;
    if (!server) return;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  async #handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const reply = (status: number): void => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end("{}");
    };
    if (request.method !== "POST" || request.url !== "/waha-webhook") {
      reply(404);
      return;
    }
    const given = request.headers[CRM_WHATSAPP_WEBHOOK_HEADER];
    const expected = Buffer.from(this.#options.secret);
    const actual = Buffer.from(typeof given === "string" ? given : "");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      reply(401);
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of request) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.length;
      if (size > WEBHOOK_BODY_LIMIT) {
        reply(413);
        return;
      }
      chunks.push(buffer);
    }
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      reply(400);
      return;
    }
    if (isRecord(parsed) && parsed.event === "message" && isRecord(parsed.payload)) {
      try {
        this.#options.onMessage(normalizeMessage(parsed.payload));
      } catch {
        this.#options.log?.("whatsapp webhook handler failed");
      }
    }
    reply(200);
  }
}
