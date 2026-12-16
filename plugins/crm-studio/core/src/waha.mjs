// Bundled WAHA supervisor for CRM Studio standalone. The sidecar ships in
// the installer (NOWEB engine, no Chromium), binds loopback only through
// waha-launcher.cjs, keeps session data in the CRM Studio data folder, and
// authenticates with a per-install API key that never reaches the UI or a
// log. The user never types a WAHA URL: activation is one button, then a
// QR code in the app. Activation starts the gateway only; pairing a
// number stays the user's explicit QR scan.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const WAHA_SESSION = "crm-studio";
const here = dirname(fileURLToPath(import.meta.url));

/** Locate the bundled WAHA tree for packaged and development layouts. */
export function findWahaDir(env = process.env) {
  const candidates = [
    env.CRM_WAHA_DIR,
    // Packaged: resources/crm-core/src -> resources/waha
    resolve(here, "..", "..", "waha"),
    // Development checkout: plugins/crm-studio/core/src -> repo resources/waha
    resolve(here, "..", "..", "..", "..", "resources", "waha"),
  ].filter(Boolean);
  for (const dir of candidates) {
    if (existsSync(join(dir, "dist", "main.js"))) return dir;
  }
  return null;
}

function freePort() {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolvePort(port));
    });
  });
}

export class WahaManager {
  #dataDir;
  #wahaDir;
  #fetch;
  #child = null;
  #port = null;
  #apiKey = null;
  #starting = null;
  #lastError = "";

  constructor({ dataDir, wahaDir = findWahaDir(), fetchImpl = (...args) => fetch(...args) }) {
    this.#dataDir = dataDir;
    this.#wahaDir = wahaDir;
    this.#fetch = fetchImpl;
  }

  get bundled() {
    return Boolean(this.#wahaDir);
  }
  get running() {
    return Boolean(this.#child && this.#port);
  }
  get baseUrl() {
    return this.#port ? `http://127.0.0.1:${this.#port}` : null;
  }
  get apiKey() {
    return this.#apiKey;
  }
  get lastError() {
    return this.#lastError;
  }

  async #loadApiKey() {
    if (this.#apiKey) return this.#apiKey;
    const path = join(this.#dataDir, "whatsapp-api-key");
    try {
      const existing = (await readFile(path, "utf8")).trim();
      if (existing.length >= 32) {
        this.#apiKey = existing;
        return existing;
      }
    } catch {}
    const key = randomBytes(32).toString("base64url");
    await mkdir(this.#dataDir, { recursive: true, mode: 0o700 });
    await writeFile(path, `${key}\n`, { mode: 0o600 });
    this.#apiKey = key;
    return key;
  }

  /** Start the sidecar if needed. Safe to call repeatedly. */
  async ensureStarted() {
    if (this.running) return { ok: true, baseUrl: this.baseUrl };
    if (!this.bundled) return { ok: false, reason: "gateway WhatsApp belum terbundle di instalasi ini" };
    if (this.#starting) return this.#starting;
    this.#starting = this.#start().finally(() => {
      this.#starting = null;
    });
    return this.#starting;
  }

  async #start() {
    const apiKey = await this.#loadApiKey();
    const port = await freePort();
    const whatsappDir = join(this.#dataDir, "whatsapp");
    await mkdir(join(whatsappDir, "files"), { recursive: true, mode: 0o700 });
    const env = {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      CRM_WAHA_ENTRY: join(this.#wahaDir, "dist", "main.js"),
      NODE_ENV: "production",
      WHATSAPP_DEFAULT_ENGINE: "NOWEB",
      WAHA_API_KEY: apiKey,
      WHATSAPP_API_PORT: String(port),
      WHATSAPP_API_HOSTNAME: "127.0.0.1",
      WAHA_BASE_URL: `http://127.0.0.1:${port}`,
      WAHA_LOCAL_STORE_BASE_DIR: whatsappDir,
      WHATSAPP_FILES_FOLDER: join(whatsappDir, "files"),
      WAHA_DASHBOARD_ENABLED: "false",
      WHATSAPP_SWAGGER_ENABLED: "false",
      WAHA_APPS_ENABLED: "false",
    };
    const child = spawn(process.execPath, [join(here, "waha-launcher.cjs")], {
      cwd: this.#wahaDir,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    this.#child = child;
    this.#port = port;
    let logTail = "";
    const collect = (chunk) => {
      logTail = (logTail + String(chunk)).slice(-4000);
    };
    child.stdout.on("data", collect);
    child.stderr.on("data", collect);
    child.once("exit", () => {
      if (this.#child === child) {
        this.#child = null;
        this.#port = null;
        this.#lastError = logTail.includes(apiKey) ? "gateway WhatsApp berhenti" : "gateway WhatsApp berhenti";
      }
    });
    const deadline = Date.now() + 60_000;
    while (Date.now() < deadline) {
      if (!this.#child) return { ok: false, reason: "gateway WhatsApp berhenti saat mulai" };
      try {
        const res = await this.#fetch(`${this.baseUrl}/ping`, { headers: { "x-api-key": apiKey } });
        if (res.ok) return { ok: true, baseUrl: this.baseUrl };
      } catch {}
      await new Promise((r) => setTimeout(r, 500));
    }
    return { ok: false, reason: "gateway WhatsApp belum menjawab, coba lagi" };
  }

  async #request(path, init = {}) {
    if (!this.running) return null;
    const res = await this.#fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: { "x-api-key": this.#apiKey, "content-type": "application/json", ...(init.headers ?? {}) },
    });
    if (!res.ok) return { httpStatus: res.status };
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      return { raw: text };
    }
  }

  /** Plain status for the UI. Never returns raw WAHA codes to callers. */
  async status(session = WAHA_SESSION) {
    if (!this.bundled) {
      return { state: "unavailable", label: "Gateway WhatsApp belum terbundle di instalasi ini", connected: false };
    }
    if (!this.running) {
      return { state: "stopped", label: "WhatsApp belum ditautkan", connected: false };
    }
    const sessionInfo = await this.#request(`/api/sessions/${session}`).catch(() => null);
    const raw = sessionInfo?.status ?? "";
    if (raw === "WORKING") return { state: "connected", label: "WhatsApp terhubung", connected: true };
    if (raw === "SCAN_QR_CODE") return { state: "waiting_qr", label: "Menunggu scan QR dari ponsel", connected: false };
    if (raw === "STARTING") return { state: "starting", label: "WhatsApp sedang menyiapkan sesi", connected: false };
    if (raw === "FAILED") return { state: "failed", label: "Sesi WhatsApp gagal, tautkan ulang", connected: false };
    return { state: "stopped", label: "WhatsApp belum ditautkan", connected: false };
  }

  /** Button action: start gateway, create session, return QR payload. */
  async link(session = WAHA_SESSION) {
    const started = await this.ensureStarted();
    if (!started.ok) return { ok: false, reason: started.reason };
    const existing = await this.#request(`/api/sessions/${session}`).catch(() => null);
    if (!existing || existing.httpStatus === 404) {
      await this.#request("/api/sessions", {
        method: "POST",
        body: JSON.stringify({ name: session, start: true }),
      }).catch(() => null);
    } else if (existing.status === "STOPPED" || existing.status === "FAILED") {
      await this.#request(`/api/sessions/${session}/start`, { method: "POST", body: "{}" }).catch(() => null);
    }
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const status = await this.status(session);
      if (status.connected) return { ok: true, ...status, qr: null };
      if (status.state === "waiting_qr") {
        const qr = await this.#qrImage(session);
        if (qr) return { ok: true, ...status, qr };
      }
      await new Promise((r) => setTimeout(r, 700));
    }
    const status = await this.status(session);
    return { ok: status.state !== "failed", ...status, qr: null };
  }

  async qr(session = WAHA_SESSION) {
    if (!this.running) return { ok: false, reason: "WhatsApp belum ditautkan" };
    const status = await this.status(session);
    if (status.connected) return { ok: true, ...status, qr: null };
    const qr = await this.#qrImage(session);
    return { ok: Boolean(qr), ...status, qr };
  }

  async #qrImage(session = WAHA_SESSION) {
    try {
      const res = await this.#fetch(`${this.baseUrl}/api/${session}/auth/qr?format=image`, {
        headers: { "x-api-key": this.#apiKey },
      });
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 100) return null;
      return `data:image/png;base64,${buf.toString("base64")}`;
    } catch {
      return null;
    }
  }

  async unlink(session = WAHA_SESSION) {
    if (this.running) {
      await this.#request(`/api/sessions/${session}/logout`, { method: "POST", body: "{}" }).catch(() => null);
      await this.#request(`/api/sessions/${session}/stop`, { method: "POST", body: "{}" }).catch(() => null);
    }
    return { ok: true, state: "stopped", label: "WhatsApp belum ditautkan", connected: false };
  }

  async sendText(phoneDigits, text, session = WAHA_SESSION) {
    if (!this.running) return { ok: false, reason: "WhatsApp belum ditautkan" };
    const res = await this.#request("/api/sendText", {
      method: "POST",
      body: JSON.stringify({ session, chatId: `${phoneDigits}@c.us`, text }),
    }).catch(() => null);
    if (res && !res.httpStatus) return { ok: true, id: res.id ?? null };
    return { ok: false, reason: "WhatsApp menolak pengiriman, periksa tautan lalu coba lagi" };
  }

  async sendImage(phoneDigits, caption, file, session = WAHA_SESSION) {
    if (!this.running) return { ok: false, reason: "WhatsApp belum ditautkan" };
    const res = await this.#request("/api/sendImage", {
      method: "POST",
      body: JSON.stringify({
        session,
        chatId: `${phoneDigits}@c.us`,
        caption,
        file: { mimetype: file.mimetype, filename: file.filename, data: file.dataBase64 },
      }),
    }).catch(() => null);
    if (res && !res.httpStatus) return { ok: true, id: res.id ?? null };
    return { ok: false, reason: "WhatsApp menolak pengiriman media, periksa tautan lalu coba lagi" };
  }

  stop() {
    if (this.#child) {
      this.#child.kill("SIGTERM");
      this.#child = null;
      this.#port = null;
    }
  }
}
