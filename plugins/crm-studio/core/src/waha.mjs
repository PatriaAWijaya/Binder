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
import { cp, mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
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
    const me = sessionInfo?.me ?? {};
    const meDigits = String(me.id ?? "").replace(/\D/g, "");
    const account = {
      accountName: me.pushName ?? me.name ?? null,
      accountMasked: meDigits ? `+${meDigits.slice(0, 3)}•••${meDigits.slice(-4)}` : null,
      storeEnabled: Boolean(sessionInfo?.config?.noweb?.store?.enabled),
      fullSync: Boolean(sessionInfo?.config?.noweb?.store?.fullSync),
    };
    if (raw === "WORKING")
      return { state: "connected", rawState: raw, label: "WhatsApp terhubung", connected: true, ...account };
    if (raw === "SCAN_QR_CODE")
      return {
        state: "waiting_qr",
        rawState: raw,
        label: "Menunggu scan QR dari ponsel",
        connected: false,
        ...account,
      };
    if (raw === "STARTING")
      return {
        state: "starting",
        rawState: raw,
        label: "WhatsApp sedang menyiapkan sesi",
        connected: false,
        ...account,
      };
    if (raw === "FAILED")
      return {
        state: "failed",
        rawState: raw,
        label: "Sesi WhatsApp gagal, tautkan ulang",
        connected: false,
        ...account,
      };
    return {
      state: "stopped",
      rawState: raw || "STOPPED",
      label: "WhatsApp belum ditautkan",
      connected: false,
      ...account,
    };
  }

  /** Start an existing stopped session without unlinking it. A gateway
   * restart leaves linked sessions STOPPED; the saved pairing resumes. */
  async ensureSessionStarted(session = WAHA_SESSION) {
    const started = await this.ensureStarted();
    if (!started.ok) return { ok: false, reason: started.reason };
    let status = await this.status(session);
    if (status.connected || status.state === "waiting_qr" || status.state === "starting")
      return { ok: true, ...status };
    const existing = await this.#request(`/api/sessions/${encodeURIComponent(session)}`).catch(() => null);
    if (!existing || existing.httpStatus === 404) return { ok: false, ...status };
    const action = existing.status === "FAILED" ? "restart" : "start";
    await this.#request(`/api/sessions/${encodeURIComponent(session)}/${action}`, { method: "POST", body: "{}" }).catch(
      () => null,
    );
    for (let attempt = 0; attempt < 20; attempt += 1) {
      status = await this.status(session);
      if (status.connected || status.state === "waiting_qr" || status.state === "failed") break;
      await new Promise((r) => setTimeout(r, 500));
    }
    return { ok: status.connected || status.state === "waiting_qr", ...status };
  }

  /** Button action: start gateway, create session, return QR payload.
   * A stopped or failed existing session is restarted, then we wait
   * long enough for SCAN_QR_CODE and fetch the QR image with retries.
   * Returning qr:null while waiting was the bug Patria pressed. */
  async link(session = WAHA_SESSION) {
    const started = await this.ensureStarted();
    if (!started.ok) return { ok: false, reason: started.reason };
    const existing = await this.#request(`/api/sessions/${session}`).catch(() => null);
    if (!existing || existing.httpStatus === 404) {
      await this.#request("/api/sessions", {
        method: "POST",
        body: JSON.stringify({
          name: session,
          start: true,
          config: { noweb: { store: { enabled: true, fullSync: true } } },
        }),
      }).catch(() => null);
    } else if (existing.status === "STOPPED") {
      await this.#request(`/api/sessions/${session}/start`, { method: "POST", body: "{}" }).catch(() => null);
    } else if (existing.status === "FAILED") {
      await this.#request(`/api/sessions/${session}/restart`, { method: "POST", body: "{}" }).catch(() => null);
    }
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const status = await this.status(session);
      if (status.connected) return { ok: true, ...status, qr: null };
      if (status.state === "waiting_qr") {
        const qr = await this.#qrImage(session);
        if (qr) return { ok: true, ...status, qr };
      }
      if (status.state === "failed" && attempt === 20)
        await this.#request(`/api/sessions/${session}/restart`, { method: "POST", body: "{}" }).catch(() => null);
      await new Promise((r) => setTimeout(r, 700));
    }
    const status = await this.status(session);
    const qr = status.state === "waiting_qr" ? await this.#qrImage(session) : null;
    return {
      ok: Boolean(qr) || status.connected,
      ...status,
      qr,
      reason: qr || status.connected ? undefined : "QR belum muncul. Tekan Muat QR lagi.",
    };
  }

  async qr(session = WAHA_SESSION) {
    const started = await this.ensureStarted();
    if (!started.ok) return { ok: false, reason: started.reason, qr: null };
    let status = await this.status(session);
    if (status.connected) return { ok: true, ...status, qr: null };
    if (status.state === "stopped" || status.state === "failed") {
      const action = status.state === "failed" ? "restart" : "start";
      await this.#request(`/api/sessions/${session}/${action}`, { method: "POST", body: "{}" }).catch(() => null);
      for (let attempt = 0; attempt < 30; attempt += 1) {
        status = await this.status(session);
        if (status.connected || status.state === "waiting_qr") break;
        await new Promise((r) => setTimeout(r, 700));
      }
    }
    if (status.connected) return { ok: true, ...status, qr: null };
    const qr = await this.#qrImage(session);
    return {
      ok: Boolean(qr),
      ...status,
      qr,
      reason: qr ? undefined : "QR belum muncul. Tekan Muat QR lagi.",
    };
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

  async #requestResult(path, init = {}) {
    if (!this.running) return { ok: false, status: 0, data: null, message: "gateway belum jalan" };
    try {
      const res = await this.#fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers: { "x-api-key": this.#apiKey, "content-type": "application/json", ...(init.headers ?? {}) },
        signal: init.signal ?? AbortSignal.timeout(60_000),
      });
      const text = await res.text();
      let data = null;
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
      return { ok: res.ok, status: res.status, data, message: data?.message ?? data?.error ?? "" };
    } catch (error) {
      return { ok: false, status: 0, data: null, message: String(error?.message ?? error) };
    }
  }

  /**
   * Existing sessions created before the directory feature have no NOWEB
   * store, so WAHA refuses contacts. Updating config and restarting the
   * session keeps the saved pairing (auth stays on disk); it never logs
   * out and never deletes the session. If WhatsApp asks for QR again the
   * caller reports that plainly instead of claiming contacts synced.
   */
  async ensureStore(session = WAHA_SESSION) {
    const info = await this.#requestResult(`/api/sessions/${encodeURIComponent(session)}`);
    if (!info.ok) return { ok: false, changed: false, state: "stopped" };
    if (info.data?.config?.noweb?.store?.enabled) return { ok: true, changed: false, state: info.data.status };
    const config = {
      ...(info.data?.config ?? {}),
      noweb: { ...(info.data?.config?.noweb ?? {}), store: { enabled: true, fullSync: true } },
    };
    const updated = await this.#requestResult(`/api/sessions/${encodeURIComponent(session)}`, {
      method: "PUT",
      body: JSON.stringify({ config }),
    });
    if (!updated.ok) return { ok: false, changed: false, state: info.data?.status ?? "stopped" };
    await this.#requestResult(`/api/sessions/${encodeURIComponent(session)}/restart`, {
      method: "POST",
      body: "{}",
    });
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const status = await this.status(session);
      if (status.connected) return { ok: true, changed: true, state: "WORKING" };
      if (status.state === "waiting_qr") return { ok: false, changed: true, state: "SCAN_QR_CODE" };
      if (status.state === "failed") return { ok: false, changed: true, state: "FAILED" };
      await new Promise((r) => setTimeout(r, 1000));
    }
    return { ok: false, changed: true, state: "STARTING" };
  }

  /** Read-only directory: contacts, groups, channels of the linked account. */
  async directory(session = WAHA_SESSION) {
    const started = await this.ensureStarted();
    if (!started.ok) throw Object.assign(new Error("waha_unavailable"), { plainMessage: started.reason });
    const before = await this.status(session);
    if (!before.connected)
      throw Object.assign(new Error("whatsapp_not_connected"), {
        plainMessage: "WhatsApp belum terhubung. Tautkan di Setting Channel lalu sinkronkan lagi.",
      });
    const store = await this.ensureStore(session);
    const errors = {};
    if (!store.ok && store.state === "SCAN_QR_CODE")
      errors.contacts =
        "WhatsApp meminta scan QR lagi setelah penyimpanan kontak diaktifkan. Buka Setting Channel dan scan QR, lalu sinkronkan lagi.";
    const enc = encodeURIComponent(session);
    const [contactsRes, groupsRes, channelsRes, lidsRes, chatsRes] = await Promise.all([
      this.#requestResult(`/api/contacts/all?session=${enc}&limit=100000`),
      this.#requestResult(`/api/${enc}/groups`),
      this.#requestResult(`/api/${enc}/channels`),
      // Full LID to phone map: contacts are keyed by @lid without a
      // number, group participants alone cover only part of the map.
      this.#requestResult(`/api/${enc}/lids?limit=100000`),
      this.#requestResult(`/api/${enc}/chats`),
    ]);
    let contacts = [];
    if (contactsRes.ok && Array.isArray(contactsRes.data)) {
      contacts = contactsRes.data
        .map((c) => {
          const rawId = String(c.id ?? c.number ?? "");
          const digits = rawId.includes("@lid") ? "" : rawId.replace(/\D/g, "");
          return {
            id: rawId || digits,
            lid: String(c.lid ?? (rawId.includes("@lid") ? rawId : "")),
            // WAHA NOWEB: name is the saved address-book name (present
            // after history sync on a fresh pairing), pushname is the
            // person's own profile name. isMyContact is absent on NOWEB,
            // so a present name is saved unless explicitly not mine.
            savedName: c.savedName ?? (c.isMyContact === false ? "" : (c.name ?? "")),
            profileName: c.pushname ?? c.pushName ?? c.verifiedName ?? c.shortName ?? "",
            name: c.name ?? c.pushname ?? c.pushName ?? c.verifiedName ?? c.shortName ?? "",
            phone: String(c.phoneNumber ?? c.number ?? "").replace(/\D/g, "") || digits,
            email: "",
            handle: "",
            source: "whatsapp_contact",
          };
        })
        .filter((c) => c.id && !c.id.endsWith("@g.us") && !c.id.endsWith("@newsletter"));
    } else if (!errors.contacts) {
      errors.contacts =
        "Daftar kontak WhatsApp belum bisa dibaca. Grup dan channel tetap ditampilkan. Tekan Sinkronkan lagi beberapa menit lagi; bila tetap kosong, tautkan ulang WhatsApp sekali agar kontak tersimpan sejak awal.";
    }
    const rawContacts = contactsRes.ok && Array.isArray(contactsRes.data) ? contactsRes.data : [];
    const nameCounts = {
      contacts: rawContacts.length,
      saved: rawContacts.filter((c) => String(c.savedName ?? (c.isMyContact === false ? "" : (c.name ?? ""))).trim())
        .length,
      push: rawContacts.filter((c) => String(c.pushname ?? c.pushName ?? "").trim()).length,
      verified: rawContacts.filter((c) => String(c.verifiedName ?? "").trim()).length,
    };
    const groupsRaw = groupsRes.ok
      ? Array.isArray(groupsRes.data)
        ? groupsRes.data
        : Object.values(groupsRes.data ?? {})
      : [];
    if (!groupsRes.ok)
      errors.groups = "Daftar grup WhatsApp gagal dibaca. Periksa tautan WhatsApp lalu sinkronkan lagi.";
    // Address-book contacts only accumulate after the store is enabled.
    // Group participants are the other real contact source of the linked
    // account, merged by phone with their source labelled.
    // WAHA NOWEB contacts are keyed by @lid with no phone. Group
    // participants carry both the same @lid id and phoneNumber, which is
    // the bridge that attaches a saved or profile name to a number.
    const phoneByLid = new Map();
    if (lidsRes.ok && Array.isArray(lidsRes.data))
      for (const row of lidsRes.data) {
        const phone = String(row.pn ?? "").replace(/\D/g, "");
        if (row.lid && phone) phoneByLid.set(String(row.lid), phone);
      }
    for (const group of groupsRaw)
      for (const participant of group.participants ?? []) {
        const phone = String(participant.phoneNumber ?? "").replace(/\D/g, "");
        if (participant.id && phone) phoneByLid.set(String(participant.id), phone);
      }
    for (const contact of contacts)
      if (!contact.phone) contact.phone = phoneByLid.get(contact.id) ?? phoneByLid.get(contact.lid) ?? "";
    const byPhone = new Map();
    for (const contact of contacts) {
      const key = contact.phone || contact.id;
      if (key && !byPhone.has(key)) byPhone.set(key, contact);
    }
    for (const group of groupsRaw) {
      for (const participant of group.participants ?? []) {
        const phone = String(participant.phoneNumber ?? "").replace(/\D/g, "");
        if (!phone) continue;
        if (byPhone.has(phone)) {
          const existing = byPhone.get(phone);
          if (participant.admin) existing.admin = true;
          if (!existing.lid && participant.id) existing.lid = String(participant.id);
          if (!existing.savedName) existing.savedName = participant.savedName ?? participant.name ?? "";
          if (!existing.profileName)
            existing.profileName =
              participant.pushname ?? participant.pushName ?? participant.verifiedName ?? participant.shortName ?? "";
          if (!existing.handle) existing.handle = participant.username ?? "";
          continue;
        }
        byPhone.set(phone, {
          id: String(participant.id ?? `${phone}@c.us`),
          savedName: participant.savedName ?? participant.name ?? "",
          profileName:
            participant.pushname ??
            participant.pushName ??
            participant.verifiedName ??
            participant.shortName ??
            participant.profileName ??
            "",
          handle: participant.username ?? "",
          name:
            participant.savedName ??
            participant.name ??
            participant.pushname ??
            participant.pushName ??
            participant.shortName ??
            "",
          phone,
          email: "",
          source: "whatsapp_group_participant",
          admin: Boolean(participant.admin),
        });
      }
    }
    // Chat rows carry the saved name for people the user chats with.
    const chatsRaw = chatsRes.ok && Array.isArray(chatsRes.data) ? chatsRes.data : [];
    for (const chat of chatsRaw) {
      const chatId = String(chat.id ?? "");
      if (!chatId || chatId.endsWith("@g.us") || chatId.endsWith("@newsletter")) continue;
      const phone =
        String(chat.phoneNumber ?? "").replace(/\D/g, "") ||
        phoneByLid.get(chatId) ||
        (chatId.includes("@lid") ? "" : chatId.replace(/\D/g, ""));
      if (!phone) continue;
      const existing = byPhone.get(phone);
      if (existing) {
        if (!existing.savedName && chat.name) existing.savedName = chat.name;
        continue;
      }
      byPhone.set(phone, {
        id: chatId,
        lid: chatId.includes("@lid") ? chatId : "",
        savedName: chat.name ?? "",
        profileName: chat.pushname ?? chat.pushName ?? "",
        handle: "",
        name: chat.name ?? "",
        phone,
        email: "",
        source: "whatsapp_chat",
      });
    }
    contacts = [...byPhone.values()];
    const meRes = await this.#requestResult(`/api/sessions/${enc}`);
    const meDigits = String(meRes.data?.me?.id ?? "").replace(/\D/g, "");
    const groups = groupsRaw
      .map((g) => ({
        id: String(g.id ?? ""),
        name: g.subject ?? g.name ?? "",
        memberCount: g.size ?? g.participants?.length ?? null,
        description: g.desc ?? "",
        isOwner: Boolean(g.owner),
        isAdmin: Boolean(
          g.owner ||
            (g.participants ?? []).some(
              (part) =>
                part.admin &&
                (String(part.phoneNumber ?? "").replace(/\D/g, "") === meDigits ||
                  String(part.id ?? "").replace(/\D/g, "") === meDigits),
            ),
        ),
        source: "whatsapp_group",
      }))
      .filter((g) => g.id);
    const channelsRaw = channelsRes.ok ? (Array.isArray(channelsRes.data) ? channelsRes.data : []) : [];
    if (!channelsRes.ok)
      errors.channels = "Daftar channel WhatsApp gagal dibaca. Periksa tautan WhatsApp lalu sinkronkan lagi.";
    const channels = channelsRaw
      .map((c) => ({
        id: String(c.id ?? c.jid ?? ""),
        name: c.name ?? c.subject ?? "",
        followerCount: c.subscribersCount ?? c.followersCount ?? c.size ?? null,
        description: c.description ?? c.desc ?? "",
        isAdmin: ["admin", "owner"].includes(String(c.role ?? "").toLowerCase()),
        isOwner: String(c.role ?? "").toLowerCase() === "owner",
        source: "whatsapp_channel",
      }))
      .filter((c) => c.id);
    const status = await this.status(session);
    return {
      contacts,
      groups,
      channels,
      errors,
      nameCounts,
      storeChanged: store.changed,
      accountName: status.accountName,
      accountMasked: status.accountMasked,
    };
  }

  /** Participants of one group the linked account belongs to. Read-only. */
  async groupParticipants(groupId, session = WAHA_SESSION) {
    const started = await this.ensureStarted();
    if (!started.ok) throw Object.assign(new Error("waha_unavailable"), { plainMessage: started.reason });
    const status = await this.status(session);
    if (!status.connected)
      throw Object.assign(new Error("whatsapp_not_connected"), {
        plainMessage: "WhatsApp belum terhubung. Tautkan di Setting Channel dulu.",
      });
    const res = await this.#requestResult(
      `/api/${encodeURIComponent(session)}/groups/${encodeURIComponent(groupId)}/participants`,
    );
    if (!res.ok || !Array.isArray(res.data))
      throw Object.assign(new Error("whatsapp_group_unreadable"), {
        plainMessage: "Anggota grup ini belum bisa dibaca. Pastikan akun ini masih anggota grup, lalu coba lagi.",
      });
    const me = await this.#requestResult(`/api/sessions/${encodeURIComponent(session)}`);
    const meId = String(me.data?.me?.id ?? "");
    const meDigits = meId.replace(/\D/g, "");
    const participants = res.data.map((p) => {
      const phone =
        String(p.phoneNumber ?? "").replace(/\D/g, "") ||
        (String(p.id ?? "").includes("@lid") ? "" : String(p.id ?? "").replace(/\D/g, ""));
      return {
        id: String(p.id ?? phone),
        phone,
        admin: Boolean(p.admin),
        savedName: p.savedName ?? p.name ?? "",
        profileName: p.pushname ?? p.pushName ?? p.verifiedName ?? p.shortName ?? p.profileName ?? "",
        handle: p.username ?? "",
        name: p.savedName ?? p.name ?? p.pushname ?? p.pushName ?? p.verifiedName ?? p.shortName ?? "",
      };
    });
    const self = participants.find((p) => p.phone && p.phone === meDigits);
    return { participants, selfAdmin: Boolean(self?.admin) };
  }

  /** Internal identity digits for same-number checks. Never sent to UI. */
  async identity(session = WAHA_SESSION) {
    if (!this.running) return "";
    const info = await this.#requestResult(`/api/sessions/${encodeURIComponent(session)}`);
    return String(info.data?.me?.id ?? "").replace(/\D/g, "");
  }

  async listSessions() {
    const started = await this.ensureStarted();
    if (!started.ok) return [];
    const res = await this.#requestResult("/api/sessions?all=true");
    if (!res.ok || !Array.isArray(res.data)) return [];
    return res.data
      .map((row) => ({
        name: String(row.name ?? ""),
        status: String(row.status ?? ""),
        storeEnabled: Boolean(row.config?.noweb?.store?.enabled),
        fullSync: Boolean(row.config?.noweb?.store?.fullSync),
      }))
      .filter((row) => row.name);
  }

  /** Delete only the named session. Callers must never pass the active
   * old session during repair; runtime guards that. */
  async deleteSession(session) {
    const started = await this.ensureStarted();
    if (!started.ok) return { ok: false, reason: started.reason };
    // WAHA refuses DELETE while the session is SCAN_QR_CODE/WORKING.
    await this.#requestResult(`/api/sessions/${encodeURIComponent(session)}/stop`, {
      method: "POST",
      body: "{}",
    }).catch(() => null);
    let res = await this.#requestResult(`/api/sessions/${encodeURIComponent(session)}`, { method: "DELETE" });
    if (!res.ok && res.status !== 404) {
      await new Promise((r) => setTimeout(r, 800));
      res = await this.#requestResult(`/api/sessions/${encodeURIComponent(session)}`, { method: "DELETE" });
    }
    return { ok: res.ok || res.status === 404, status: res.status };
  }

  async stopSession(session) {
    if (!this.running) return { ok: true };
    const res = await this.#requestResult(`/api/sessions/${encodeURIComponent(session)}/stop`, {
      method: "POST",
      body: "{}",
    });
    return { ok: res.ok || res.status === 404, status: res.status };
  }

  /** Copy the old NOWEB session folder before repair. The live session
   * keeps running; copy is read-only and verified by file count/bytes. */
  async backupSession(session, backupId) {
    const safe = String(backupId).replace(/[^A-Za-z0-9-]/g, "");
    const source = join(this.#dataDir, "whatsapp", "noweb", session);
    const target = join(this.#dataDir, "backups", `whatsapp-repair-${safe}`, "session-old");
    await mkdir(join(this.#dataDir, "backups", `whatsapp-repair-${safe}`), { recursive: true, mode: 0o700 });
    let files = 0;
    let bytes = 0;
    const walk = async (dir) => {
      for (const entry of await readdir(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) await walk(path);
        else if (entry.isFile()) {
          try {
            files += 1;
            bytes += (await stat(path)).size;
          } catch {
            files -= 1;
          }
        }
      }
    };
    try {
      await walk(source);
    } catch (error) {
      return {
        ok: false,
        reason: `folder sesi lama tidak terbaca (${error.code ?? "error"})`,
        files,
        bytes,
        path: target,
      };
    }
    await cp(source, target, { recursive: true, force: true });
    let copiedFiles = 0;
    let copiedBytes = 0;
    const walkCopy = async (dir) => {
      for (const entry of await readdir(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) await walkCopy(path);
        else if (entry.isFile()) {
          try {
            copiedFiles += 1;
            copiedBytes += (await stat(path)).size;
          } catch {
            copiedFiles -= 1;
          }
        }
      }
    };
    await walkCopy(target);
    return {
      ok: copiedFiles >= files && copiedBytes >= bytes && files > 0,
      files,
      bytes,
      copiedFiles,
      copiedBytes,
      path: target,
    };
  }

  async unlink(session = WAHA_SESSION) {
    if (!this.running) return { ok: true, state: "stopped", label: "WhatsApp belum ditautkan", connected: false };
    await this.#requestResult(`/api/sessions/${encodeURIComponent(session)}/logout`, {
      method: "POST",
      body: "{}",
    }).catch(() => null);
    await this.#requestResult(`/api/sessions/${encodeURIComponent(session)}/stop`, {
      method: "POST",
      body: "{}",
    }).catch(() => null);
    const status = await this.status(session).catch(() => null);
    return { ok: !status?.connected, state: "stopped", label: "WhatsApp belum ditautkan", connected: false };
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
