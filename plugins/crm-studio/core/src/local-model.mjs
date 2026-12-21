// CRM Studio local model runtimes: Ollama and OpenCode.
//
// The user never opens a terminal. This manager detects an existing
// runtime, downloads only from official sources, verifies SHA256 (and the
// platform signature where the platform provides one) before anything is
// installed or run, starts the server on loopback only, and reports plain
// Indonesian status. Zero npm dependencies: node:* imports only.
//
// Fail closed rules:
// - A download whose SHA256 does not match the official release digest or
//   checksum file is deleted and never installed or run.
// - A download with no official checksum to check against is refused.
// - Download URLs must stay on the official host allowlist, including the
//   final URL after redirects when the fetch implementation reports it.
// - OpenCode generation runs in an isolated empty workspace with a
//   deny-all tool/permission config, and any tool event in the output
//   aborts the generation instead of returning text.
// - stop() kills only child processes this manager spawned, by handle,
//   never by process pattern.

import { execFile, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { access, chmod, cp, mkdir, open, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

const OLLAMA_BASE = "http://127.0.0.1:11434";
const OPENCODE_BASE = "http://127.0.0.1:4096";
const MAX_DOWNLOAD_BYTES = 2 * 1024 * 1024 * 1024;
const ALLOWED_DOWNLOAD_HOSTS = new Set([
  "api.github.com",
  "github.com",
  "objects.githubusercontent.com",
  "release-assets.githubusercontent.com",
  "opencode.ai",
  "ollama.com",
]);

const RUNTIMES = {
  ollama: { id: "ollama", name: "Ollama lokal" },
  opencode: { id: "opencode", name: "OpenCode lokal" },
};

const LABELS = {
  not_installed: "Belum terpasang. Tekan Pasang untuk memasang otomatis.",
  downloading: "Mengunduh dari sumber resmi…",
  verifying: "Memeriksa keamanan berkas unduhan…",
  installing: "Memasang…",
  installed: "Terpasang, belum berjalan.",
  running: "Berjalan.",
  pulling: "Mengunduh model…",
  ready: "Siap dipakai.",
  failed: "Gagal. Coba lagi.",
};

const BUSY_STATES = new Set(["downloading", "verifying", "installing", "pulling"]);

function defaultExecFile(file, args, options = {}) {
  return new Promise((resolve, reject) => {
    execFile(
      file,
      args,
      { encoding: "utf8", windowsHide: true, maxBuffer: 16 * 1024 * 1024, ...options },
      (error, stdout, stderr) => {
        if (error) {
          error.stdout = stdout ?? "";
          error.stderr = stderr ?? "";
          reject(error);
          return;
        }
        resolve({ stdout: stdout ?? "", stderr: stderr ?? "" });
      },
    );
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function safeChildEnv(env) {
  const allowed = [
    "PATH",
    "HOME",
    "USER",
    "LOGNAME",
    "TMPDIR",
    "TEMP",
    "TMP",
    "LANG",
    "LC_ALL",
    "SystemRoot",
    "WINDIR",
    "LOCALAPPDATA",
    "APPDATA",
    "ProgramFiles",
    "ProgramData",
  ];
  const out = {};
  for (const key of allowed) if (env?.[key]) out[key] = env[key];
  return out;
}

function isAllowedDownloadUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && ALLOWED_DOWNLOAD_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

function parseDigest(value) {
  const text = String(value || "")
    .trim()
    .toLowerCase();
  const match = text.match(/^(?:sha256:)?([0-9a-f]{64})$/);
  return match ? match[1] : "";
}

function parseChecksumFile(text, assetName) {
  for (const line of String(text || "").split(/\r?\n/)) {
    const match = line.trim().match(/^([0-9a-fA-F]{64})\s+\*?(.+)$/);
    if (match && path.posix.basename(match[2].trim()) === assetName) return match[1].toLowerCase();
  }
  return "";
}

function modelIdFromRow(row) {
  if (typeof row === "string") return row;
  if (!row || typeof row !== "object") return "";
  const direct = String(row.id || row.modelID || row.modelId || row.name || "");
  const provider = String(row.providerID || row.providerId || row.provider || "");
  if (provider && direct && !direct.includes("/")) return `${provider}/${direct}`;
  return direct;
}

function modelRows(body) {
  if (Array.isArray(body)) return body;
  if (!body || typeof body !== "object") return [];
  for (const key of ["data", "models", "items", "all"]) {
    if (Array.isArray(body[key])) return body[key];
  }
  return [];
}

function ollamaModelMatches(installed, wanted) {
  const normalize = (value) =>
    String(value || "")
      .trim()
      .replace(/:latest$/i, "");
  const target = normalize(wanted);
  return installed.some((name) => {
    const candidate = normalize(name);
    return candidate === target || (!target.includes(":") && candidate.startsWith(`${target}:`));
  });
}

function isFreeOpenCodeModel(model) {
  const value = String(model || "").toLowerCase();
  return value.startsWith("opencode/") || value === "opencode/big-pickle" || /(?:^|\/)free$|-free$/.test(value);
}

const DENY_TOOLS = Object.freeze({
  bash: false,
  edit: false,
  write: false,
  read: false,
  grep: false,
  glob: false,
  list: false,
  patch: false,
  todowrite: false,
  todoread: false,
  webfetch: false,
  websearch: false,
  task: false,
  skill: false,
  question: false,
  lsp: false,
});

const DENY_PERMISSION = Object.freeze({
  "*": "deny",
  bash: "deny",
  edit: "deny",
  webfetch: "deny",
  websearch: "deny",
  external_directory: "deny",
  doom_loop: "deny",
});

function openCodeDenyConfig() {
  return {
    $schema: "https://opencode.ai/config.json",
    share: "disabled",
    autoupdate: false,
    snapshot: false,
    permission: { ...DENY_PERMISSION },
    tools: { ...DENY_TOOLS },
    agent: {
      crm: {
        mode: "primary",
        description: "Penulis teks CRM Studio tanpa alat.",
        prompt:
          "Jawab hanya dengan teks. Jangan memakai alat apa pun, jangan membaca atau mengubah berkas, jangan menjalankan perintah.",
        permission: { ...DENY_PERMISSION },
        tools: { ...DENY_TOOLS },
        maxSteps: 1,
        temperature: 0.2,
      },
    },
  };
}

export class LocalModelManager {
  #dataDir;
  #secrets;
  #fetch;
  #platform;
  #arch;
  #homeDir;
  #env;
  #execFile;
  #spawn;
  #now;
  #children = new Map();
  #cache = {
    ollama: { state: "not_installed", progress: null, error: null, label: null, verifiedBy: null },
    opencode: { state: "not_installed", progress: null, error: null, label: null, verifiedBy: null },
  };
  #versionCache = new Map();

  constructor({
    dataDir,
    secrets = {},
    fetchImpl,
    platform = process.platform,
    arch = process.arch,
    homeDir = homedir(),
    env = process.env,
    execFileImpl,
    spawnImpl,
    now = () => Date.now(),
  } = {}) {
    this.#homeDir = homeDir || homedir();
    this.#dataDir = dataDir || path.join(this.#homeDir, ".crm-studio");
    this.#secrets = secrets && typeof secrets === "object" ? secrets : {};
    this.#fetch = fetchImpl ?? ((...args) => fetch(...args));
    this.#platform = platform;
    this.#arch = arch;
    this.#env = env ?? {};
    this.#execFile = execFileImpl ?? defaultExecFile;
    this.#spawn = spawnImpl ?? spawn;
    this.#now = now;
  }

  // ---- paths and detection -------------------------------------------------

  #installDir(runtimeId) {
    return path.join(this.#dataDir, "local-runtimes", runtimeId);
  }

  #joinPlatform(...parts) {
    return this.#platform === "win32" ? path.win32.join(...parts) : path.posix.join(...parts);
  }

  #binaryCandidates(runtimeId) {
    const installDir = this.#installDir(runtimeId);
    const candidates = [];
    if (runtimeId === "ollama") {
      if (this.#platform === "darwin") {
        candidates.push(
          path.join(installDir, "Ollama.app", "Contents", "Resources", "ollama"),
          path.join(installDir, "Ollama.app", "Contents", "MacOS", "Ollama"),
          "/Applications/Ollama.app/Contents/Resources/ollama",
          "/Applications/Ollama.app/Contents/MacOS/Ollama",
        );
      } else if (this.#platform === "win32") {
        const localAppData = this.#env.LOCALAPPDATA;
        const programFiles = this.#env.ProgramFiles;
        if (localAppData) candidates.push(this.#joinPlatform(localAppData, "Programs", "Ollama", "ollama.exe"));
        if (programFiles) candidates.push(this.#joinPlatform(programFiles, "Ollama", "ollama.exe"));
        candidates.push(path.join(installDir, "ollama.exe"));
      } else {
        candidates.push(path.join(installDir, "ollama"), "/usr/local/bin/ollama", "/usr/bin/ollama");
      }
    } else {
      const exe = this.#platform === "win32" ? "opencode.exe" : "opencode";
      candidates.push(path.join(installDir, exe), path.join(installDir, "bin", exe));
      if (this.#platform === "win32") {
        const localAppData = this.#env.LOCALAPPDATA;
        if (localAppData) {
          candidates.push(
            this.#joinPlatform(localAppData, "Programs", "OpenCode", "opencode.exe"),
            this.#joinPlatform(localAppData, "opencode", "opencode.exe"),
          );
        }
        candidates.push(this.#joinPlatform(this.#homeDir, ".opencode", "bin", "opencode.exe"));
      } else {
        candidates.push(
          path.join(this.#homeDir, ".opencode", "bin", "opencode"),
          "/opt/homebrew/bin/opencode",
          "/usr/local/bin/opencode",
        );
      }
    }
    return candidates;
  }

  async #exists(file) {
    try {
      const info = await stat(file);
      return info.isFile();
    } catch {
      return false;
    }
  }

  async #findBinary(runtimeId) {
    for (const candidate of this.#binaryCandidates(runtimeId)) {
      if (await this.#exists(candidate)) return candidate;
    }
    // PATH lookup last: a runtime we installed ourselves always wins.
    const lookup = this.#platform === "win32" ? "where.exe" : "which";
    const name = runtimeId === "ollama" ? "ollama" : "opencode";
    try {
      const { stdout } = await this.#execFile(lookup, [name], { timeout: 5000 });
      const lines = String(stdout || "")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      const found = this.#platform === "win32" ? lines.find((line) => line.toLowerCase().endsWith(".exe")) : lines[0];
      if (found && (await this.#exists(found))) return found;
    } catch {
      // Not on PATH. That is a normal state, not an error.
    }
    return null;
  }

  async #binaryVersion(binary) {
    if (!binary) return null;
    if (this.#versionCache.has(binary)) return this.#versionCache.get(binary);
    let version = null;
    try {
      const { stdout, stderr } = await this.#execFile(binary, ["--version"], { timeout: 10000 });
      const match = `${stdout || ""} ${stderr || ""}`.match(/\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?/);
      version = match ? match[0] : null;
    } catch {
      version = null;
    }
    this.#versionCache.set(binary, version);
    return version;
  }

  // ---- server probes -------------------------------------------------------

  async #fetchJson(url, { headers = {}, timeoutMs = 2000, method = "GET", body = undefined } = {}) {
    const response = await this.#fetch(url, {
      method,
      headers: body === undefined ? headers : { "content-type": "application/json", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined,
    });
    const parsed = await response.json().catch(() => ({}));
    return { response, body: parsed };
  }

  #openCodeAuthHeaders() {
    const password = this.#secrets.opencodeServerPassword;
    if (!password) return {};
    return {
      authorization: `Basic ${Buffer.from(`opencode:${password}`).toString("base64")}`,
    };
  }

  async #probe(runtimeId) {
    if (runtimeId === "ollama") {
      try {
        const { response, body } = await this.#fetchJson(`${OLLAMA_BASE}/api/tags`);
        if (!response.ok) return { running: false, models: [], version: null };
        const models = modelRows(body)
          .map((row) => (typeof row === "string" ? row : String(row?.name || row?.model || "")))
          .filter(Boolean);
        let version = null;
        try {
          const versionResult = await this.#fetchJson(`${OLLAMA_BASE}/api/version`);
          if (versionResult.response.ok) version = String(versionResult.body?.version || "") || null;
        } catch {
          version = null;
        }
        return { running: true, models: [...new Set(models)].slice(0, 300), version };
      } catch {
        return { running: false, models: [], version: null };
      }
    }
    const headers = this.#openCodeAuthHeaders();
    try {
      const { response, body } = await this.#fetchJson(`${OPENCODE_BASE}/api/model`, { headers });
      if (response.ok) {
        const models = [...new Set(modelRows(body).map(modelIdFromRow).filter(Boolean))].slice(0, 300);
        return { running: true, models, version: null, authError: false };
      }
      if (response.status === 401 || response.status === 403)
        return { running: true, models: [], version: null, authError: true };
    } catch {
      // Fall through to the info endpoint.
    }
    try {
      const { response, body } = await this.#fetchJson(`${OPENCODE_BASE}/api/info`, { headers });
      if (response.ok)
        return {
          running: true,
          models: [],
          version: String(body?.version || "") || null,
          authError: false,
        };
      if (response.status === 401 || response.status === 403)
        return { running: true, models: [], version: null, authError: true };
    } catch {
      // Not running.
    }
    return { running: false, models: [], version: null, authError: false };
  }

  #snapshot(runtimeId, fields) {
    const cache = this.#cache[runtimeId];
    const state = fields.state;
    return {
      id: runtimeId,
      name: RUNTIMES[runtimeId].name,
      state,
      label: fields.label || cache.label || LABELS[state] || LABELS.failed,
      installed: Boolean(fields.installed),
      running: Boolean(fields.running),
      version: fields.version ?? null,
      models: fields.models ?? [],
      progress: fields.progress ?? cache.progress ?? null,
      error: fields.error ?? null,
      verifiedBy: cache.verifiedBy ?? null,
    };
  }

  async #runtimeStatus(runtimeId) {
    const cache = this.#cache[runtimeId];
    if (BUSY_STATES.has(cache.state)) {
      return this.#snapshot(runtimeId, {
        state: cache.state,
        installed: cache.state !== "downloading",
        running: cache.state === "pulling",
        progress: cache.progress,
        error: null,
      });
    }
    const [binary, probe] = await Promise.all([this.#findBinary(runtimeId), this.#probe(runtimeId)]);
    const installed = Boolean(binary) || probe.running;
    const version = probe.version || (await this.#binaryVersion(binary));
    let state;
    let label = cache.label;
    let error = null;
    if (probe.running && probe.authError) {
      state = "running";
      label = "Berjalan, tetapi kata sandi server tidak cocok. Pasang ulang dari sini agar tersambung.";
      error = label;
    } else if (probe.running) {
      state = "ready";
    } else if (installed) {
      state = "installed";
    } else if (cache.state === "failed") {
      state = "failed";
      label = cache.label || LABELS.failed;
      error = cache.error;
    } else {
      state = "not_installed";
      label = null;
    }
    if (state !== "failed" && cache.state === "failed" && !probe.running && !installed) {
      // Keep the failure visible until the next action.
    } else if (state !== "failed") {
      cache.error = null;
      if (cache.state === "failed") cache.state = state;
    }
    return this.#snapshot(runtimeId, {
      state,
      label: label || undefined,
      installed,
      running: probe.running,
      version,
      models: probe.models,
      progress: null,
      error,
    });
  }

  async status() {
    const [ollama, opencode] = await Promise.all([this.#runtimeStatus("ollama"), this.#runtimeStatus("opencode")]);
    return { ollama, opencode };
  }

  async listModels(runtimeId) {
    this.#assertRuntime(runtimeId);
    const status = await this.#runtimeStatus(runtimeId);
    return status.models;
  }

  #assertRuntime(runtimeId) {
    if (!RUNTIMES[runtimeId]) throw new Error("local_runtime_unknown");
  }

  #setBusy(runtimeId, state, progress = null) {
    const cache = this.#cache[runtimeId];
    cache.state = state;
    cache.progress = progress;
    cache.error = null;
    cache.label = null;
  }

  #setFailed(runtimeId, message, fields = {}) {
    const cache = this.#cache[runtimeId];
    cache.state = "failed";
    cache.progress = null;
    cache.error = message;
    cache.label = message;
    return this.#snapshot(runtimeId, {
      state: "failed",
      label: message,
      installed: fields.installed ?? false,
      running: fields.running ?? false,
      version: fields.version ?? null,
      models: fields.models ?? [],
      progress: null,
      error: message,
    });
  }

  // ---- download and verification ------------------------------------------

  async #fetchOfficialJson(url) {
    if (!isAllowedDownloadUrl(url)) throw new Error("download_source_rejected");
    const response = await this.#fetch(url, {
      headers: { accept: "application/json", "user-agent": "CRM-Studio" },
      signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(30000) : undefined,
    });
    if (response.url && !isAllowedDownloadUrl(response.url)) throw new Error("download_source_rejected");
    if (!response.ok) throw new Error("download_unavailable");
    return response.json();
  }

  async #download(runtimeId, url, destination, expectedSize = 0) {
    if (!isAllowedDownloadUrl(url)) throw new Error("download_source_rejected");
    const response = await this.#fetch(url, {
      headers: { "user-agent": "CRM-Studio" },
      redirect: "follow",
      signal:
        typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(15 * 60 * 1000) : undefined,
    });
    if (response.url && !isAllowedDownloadUrl(response.url)) throw new Error("download_source_rejected");
    if (!response.ok) throw new Error("download_unavailable");
    const declared = Number(response.headers?.get?.("content-length") || expectedSize || 0);
    if (declared > MAX_DOWNLOAD_BYTES) throw new Error("download_too_large");
    await mkdir(path.dirname(destination), { recursive: true });
    const partPath = `${destination}.part`;
    const hash = createHash("sha256");
    let received = 0;
    const handle = await open(partPath, "w");
    const onChunk = async (chunk) => {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      received += buffer.length;
      if (received > MAX_DOWNLOAD_BYTES) throw new Error("download_too_large");
      hash.update(buffer);
      await handle.write(buffer);
      const total = declared || expectedSize;
      if (total > 0) {
        this.#cache[runtimeId].progress = Math.min(100, Math.round((received / total) * 100));
      }
    };
    try {
      const reader = response.body?.getReader?.();
      if (reader) {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) await onChunk(value);
        }
      } else if (typeof response.arrayBuffer === "function") {
        await onChunk(Buffer.from(await response.arrayBuffer()));
      } else if (typeof response.text === "function") {
        await onChunk(Buffer.from(await response.text()));
      } else {
        throw new Error("download_unavailable");
      }
      await handle.close();
      await rename(partPath, destination);
    } catch (error) {
      await handle.close().catch(() => {});
      await rm(partPath, { force: true }).catch(() => {});
      throw error;
    }
    this.#cache[runtimeId].progress = 100;
    return { sha256: hash.digest("hex"), size: received };
  }

  async #releaseAsset(repo, assetName, checksumNames) {
    const release = await this.#fetchOfficialJson(`https://api.github.com/repos/${repo}/releases/latest`);
    const assets = Array.isArray(release?.assets) ? release.assets : [];
    const asset = assets.find((row) => row?.name === assetName);
    if (!asset?.browser_download_url) throw new Error("download_unavailable");
    let sha256 = parseDigest(asset.digest) || parseDigest(asset.sha256);
    if (!sha256) {
      for (const checksumName of checksumNames) {
        const checksumAsset = assets.find((row) => row?.name === checksumName);
        if (!checksumAsset?.browser_download_url) continue;
        if (!isAllowedDownloadUrl(checksumAsset.browser_download_url)) continue;
        const response = await this.#fetch(checksumAsset.browser_download_url, {
          headers: { "user-agent": "CRM-Studio" },
          redirect: "follow",
        });
        if (response.url && !isAllowedDownloadUrl(response.url)) continue;
        if (!response.ok) continue;
        sha256 = parseChecksumFile(await response.text(), assetName);
        if (sha256) break;
      }
    }
    return {
      version: String(release?.tag_name || release?.name || "").replace(/^v/, "") || null,
      url: asset.browser_download_url,
      size: Number(asset.size || 0),
      sha256,
    };
  }

  // ---- starting servers ----------------------------------------------------

  #ensureOpenCodePassword() {
    if (!this.#secrets.opencodeServerPassword) {
      this.#secrets.opencodeServerPassword = randomBytes(24).toString("base64url");
    }
    return this.#secrets.opencodeServerPassword;
  }

  async #openCodeWorkspace() {
    const workspace = path.join(this.#dataDir, "opencode-workspace");
    await mkdir(workspace, { recursive: true, mode: 0o700 });
    const config = openCodeDenyConfig();
    const configPath = path.join(workspace, "opencode.json");
    await writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
    return { workspace, config, configPath };
  }

  async #startServer(runtimeId, binary) {
    const existing = this.#children.get(runtimeId);
    if (existing && !existing.exited) return existing.child;
    await mkdir(this.#dataDir, { recursive: true });
    let args;
    let env = safeChildEnv(this.#env);
    let cwd = this.#dataDir;
    if (runtimeId === "ollama") {
      const isMacAppBinary = this.#platform === "darwin" && binary.endsWith(path.join("Contents", "MacOS", "Ollama"));
      args = isMacAppBinary ? [] : ["serve"];
      env = { ...env, OLLAMA_HOST: "127.0.0.1:11434" };
    } else {
      const password = this.#ensureOpenCodePassword();
      const { workspace, config, configPath } = await this.#openCodeWorkspace();
      cwd = workspace;
      args = ["serve", "--hostname", "127.0.0.1", "--port", "4096"];
      env = {
        ...env,
        OPENCODE_PASSWORD: password,
        OPENCODE_SERVER_PASSWORD: password,
        OPENCODE_CONFIG: configPath,
        OPENCODE_CONFIG_CONTENT: JSON.stringify(config),
      };
    }
    const child = this.#spawn(binary, args, {
      cwd,
      env,
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    });
    const record = { child, exited: false };
    child?.on?.("exit", () => {
      record.exited = true;
      if (this.#children.get(runtimeId) === record) this.#children.delete(runtimeId);
    });
    child?.on?.("error", () => {
      record.exited = true;
    });
    child?.unref?.();
    this.#children.set(runtimeId, record);
    const deadline = Date.now() + 30000;
    for (;;) {
      const probe = await this.#probe(runtimeId);
      if (probe.running && !probe.authError) return child;
      if (record.exited) throw new Error("local_runtime_start_failed");
      if (Date.now() >= deadline) throw new Error("local_runtime_start_failed");
      await sleep(250);
    }
  }

  stop() {
    for (const record of this.#children.values()) {
      try {
        record.child?.kill?.();
      } catch {
        // Already gone. Only our own children are ever signalled.
      }
    }
    this.#children.clear();
  }

  #stopRuntime(runtimeId) {
    const record = this.#children.get(runtimeId);
    if (!record) return;
    try {
      record.child?.kill?.();
    } catch {
      // Already gone.
    }
    this.#children.delete(runtimeId);
  }

  async ensureReady(runtimeId, model = "") {
    this.#assertRuntime(runtimeId);
    if (runtimeId === "opencode" && String(model).startsWith("ollama/")) {
      await this.ensureReady("ollama", String(model).slice("ollama/".length));
    }
    let status = await this.#runtimeStatus(runtimeId);
    if (!status.running) {
      if (!status.installed) throw new Error("local_runtime_not_installed");
      const binary = await this.#findBinary(runtimeId);
      if (!binary) throw new Error("local_runtime_not_installed");
      await this.#startServer(runtimeId, binary);
      status = await this.#runtimeStatus(runtimeId);
    }
    if (runtimeId === "ollama" && model && !ollamaModelMatches(status.models, model))
      throw new Error("local_model_missing");
    return status;
  }

  /** Starts an installed runtime. Never downloads or reinstalls. */
  async start(runtimeId) {
    this.#assertRuntime(runtimeId);
    const name = runtimeId === "ollama" ? "Ollama" : "OpenCode";
    try {
      const status = await this.ensureReady(runtimeId);
      this.#cache[runtimeId].label = `${name} berjalan. Siap dipakai.`;
      return { ...status, label: this.#cache[runtimeId].label, error: null };
    } catch (error) {
      if (error?.message === "local_runtime_not_installed")
        return this.#setFailed(runtimeId, `${name} belum terpasang. Tekan Pasang dulu.`);
      const status = await this.#runtimeStatus(runtimeId).catch(() => null);
      return this.#setFailed(runtimeId, `${name} belum bisa dijalankan. Tekan Periksa lagi, lalu coba lagi.`, {
        installed: status?.installed ?? true,
        running: status?.running ?? false,
        version: status?.version ?? null,
        models: status?.models ?? [],
      });
    }
  }

  // ---- install -------------------------------------------------------------

  async install(runtimeId) {
    this.#assertRuntime(runtimeId);
    if (BUSY_STATES.has(this.#cache[runtimeId].state)) return this.#runtimeStatus(runtimeId);
    this.#cache[runtimeId].label = null;
    this.#cache[runtimeId].verifiedBy = null;
    try {
      if (runtimeId === "ollama") await this.#installOllama();
      else await this.#installOpenCode();
      for (const key of [...this.#versionCache.keys()]) {
        if (key.startsWith(this.#installDir(runtimeId))) this.#versionCache.delete(key);
      }
      this.#cache[runtimeId].state = "ready";
      this.#cache[runtimeId].progress = null;
      this.#cache[runtimeId].error = null;
      const status = await this.#runtimeStatus(runtimeId);
      return {
        ...status,
        label: "Siap dipakai. Berkas resmi terverifikasi SHA256.",
      };
    } catch (error) {
      const [binary, probe] = await Promise.all([
        this.#findBinary(runtimeId).catch(() => null),
        this.#probe(runtimeId).catch(() => ({ running: false, models: [], version: null })),
      ]);
      return this.#setFailed(runtimeId, this.#plainInstallError(error), {
        installed: Boolean(binary) || probe.running,
        running: probe.running,
        version: probe.version,
        models: probe.models,
      });
    }
  }

  #plainInstallError(error) {
    const code = String(error?.message || "");
    switch (code) {
      case "checksum_mismatch":
        return "Berkas unduhan tidak cocok dengan sidik jari resmi, jadi tidak dipasang. Coba lagi.";
      case "checksum_missing":
        return "Sumber resmi tidak memberi sidik jari berkas, jadi pemasangan dibatalkan demi keamanan.";
      case "signature_mismatch":
        return "Tanda tangan berkas resmi tidak cocok, jadi tidak dipasang. Coba lagi.";
      case "download_source_rejected":
        return "Unduhan diarahkan ke sumber yang tidak resmi, jadi dibatalkan.";
      case "download_too_large":
        return "Berkas unduhan terlalu besar, jadi dibatalkan.";
      case "unsupported_platform":
        return "Belum didukung di sistem ini.";
      case "local_runtime_start_failed":
        return "Terpasang, tetapi belum bisa dijalankan. Coba tekan Pasang lagi.";
      default:
        return "Pemasangan gagal. Periksa koneksi internet, lalu coba lagi.";
    }
  }

  async #downloadVerified(runtimeId, release, fileName) {
    if (!release.sha256) throw new Error("checksum_missing");
    const downloadDir = path.join(this.#dataDir, "local-runtimes", "downloads");
    const destination = path.join(downloadDir, fileName);
    this.#setBusy(runtimeId, "downloading", 0);
    const result = await this.#download(runtimeId, release.url, destination, release.size);
    this.#setBusy(runtimeId, "verifying", 100);
    if (result.sha256 !== release.sha256) {
      await rm(destination, { force: true }).catch(() => {});
      throw new Error("checksum_mismatch");
    }
    this.#cache[runtimeId].verifiedBy = "sha256";
    return destination;
  }

  async #installOllama() {
    if (this.#platform !== "darwin" && this.#platform !== "win32") throw new Error("unsupported_platform");
    const assetName = this.#platform === "darwin" ? "Ollama.dmg" : "OllamaSetup.exe";
    const release = await this.#releaseAsset("ollama/ollama", assetName, [
      "sha256sum.txt",
      "sha256sums.txt",
      "checksums.txt",
    ]);
    const archive = await this.#downloadVerified("ollama", release, assetName);
    this.#setBusy("ollama", "installing", 100);
    this.#stopRuntime("ollama");
    try {
      if (this.#platform === "darwin") await this.#installOllamaMac(archive);
      else await this.#installOllamaWindows(archive);
    } finally {
      await rm(archive, { force: true }).catch(() => {});
    }
    const binary = await this.#findBinary("ollama");
    if (!binary) throw new Error("install_failed");
    const probe = await this.#probe("ollama");
    if (!probe.running) await this.#startServer("ollama", binary);
  }

  async #verifyMacSignature(target, { assess = false } = {}) {
    try {
      await this.#execFile("codesign", ["--verify", "--deep", "--strict", target], {
        timeout: 120000,
      });
    } catch (error) {
      if (error?.code === "ENOENT") return; // Tool absent: checksum already gated.
      throw new Error("signature_mismatch");
    }
    if (assess) {
      try {
        await this.#execFile(
          "spctl",
          ["--assess", "--type", "open", "--context", "context:primary-signature", target],
          { timeout: 120000 },
        );
      } catch (error) {
        if (error?.code === "ENOENT") return;
        throw new Error("signature_mismatch");
      }
    }
  }

  async #installOllamaMac(dmgPath) {
    await this.#verifyMacSignature(dmgPath, { assess: true });
    const installDir = this.#installDir("ollama");
    const mountPoint = path.join(installDir, `mnt-${this.#now()}`);
    await mkdir(mountPoint, { recursive: true });
    let attached = false;
    try {
      await this.#execFile("hdiutil", ["attach", "-nobrowse", "-readonly", "-mountpoint", mountPoint, dmgPath], {
        timeout: 180000,
      });
      attached = true;
      const sourceApp = path.join(mountPoint, "Ollama.app");
      await access(sourceApp);
      const destinationApp = path.join(installDir, "Ollama.app");
      await rm(destinationApp, { recursive: true, force: true });
      await cp(sourceApp, destinationApp, { recursive: true });
      await this.#verifyMacSignature(destinationApp);
    } catch (error) {
      if (error?.message === "signature_mismatch") {
        await rm(path.join(installDir, "Ollama.app"), { recursive: true, force: true }).catch(() => {});
      }
      throw error;
    } finally {
      if (attached) {
        await this.#execFile("hdiutil", ["detach", mountPoint], { timeout: 60000 }).catch(async () => {
          await this.#execFile("hdiutil", ["detach", "-force", mountPoint], {
            timeout: 60000,
          }).catch(() => {});
        });
      }
      await rm(mountPoint, { recursive: true, force: true }).catch(() => {});
    }
  }

  async #installOllamaWindows(installerPath) {
    const escaped = installerPath.replace(/'/g, "''");
    const script =
      `$s = Get-AuthenticodeSignature -LiteralPath '${escaped}'; ` +
      `Write-Output $s.Status; Write-Output $s.SignerCertificate.Subject`;
    let output;
    try {
      const result = await this.#execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], {
        timeout: 120000,
      });
      output = `${result.stdout || ""}`;
    } catch {
      // No way to verify the signature means no install.
      throw new Error("signature_mismatch");
    }
    if (!/^Valid$/im.test(output) || !/ollama/i.test(output)) throw new Error("signature_mismatch");
    await this.#execFile(installerPath, ["/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART", "/SP-"], {
      timeout: 10 * 60 * 1000,
    });
  }

  #openCodeTarget() {
    const osName =
      this.#platform === "darwin"
        ? "darwin"
        : this.#platform === "win32"
          ? "windows"
          : this.#platform === "linux"
            ? "linux"
            : null;
    const archName = this.#arch === "arm64" ? "arm64" : this.#arch === "x64" ? "x64" : null;
    if (!osName || !archName) return null;
    return `${osName}-${archName}`;
  }

  async #openCodeRelease(target) {
    const extension = this.#platform === "linux" ? "tar.gz" : "zip";
    const assetName = `opencode-${target}.${extension}`;
    try {
      const release = await this.#releaseAsset("anomalyco/opencode", assetName, [
        "sha256sums.txt",
        "sha256sum.txt",
        "checksums.txt",
      ]);
      if (release.sha256) return { ...release, assetName };
    } catch {
      // Fall through to the official update manifest.
    }
    const manifest = await this.#fetchOfficialJson("https://opencode.ai/update/api/latest/cli");
    const found = this.#findManifestAsset(manifest, target, assetName);
    if (!found?.url) throw new Error("download_unavailable");
    if (!found.sha256) throw new Error("checksum_missing");
    return { ...found, assetName };
  }

  #findManifestAsset(node, target, assetName, depth = 0) {
    if (!node || typeof node !== "object" || depth > 6) return null;
    if (!Array.isArray(node)) {
      const url = String(node.url || node.downloadUrl || node.download_url || node.href || "");
      const name = String(node.name || node.file || node.filename || node.target || node.platform || "");
      const sha256 = parseDigest(node.sha256) || parseDigest(node.checksum) || parseDigest(node.digest);
      if (url && (name.includes(target) || url.includes(assetName) || url.includes(target))) {
        return {
          version: String(node.version || "") || null,
          url,
          size: Number(node.size || 0),
          sha256,
        };
      }
    }
    const children = Array.isArray(node) ? node : Object.values(node);
    for (const child of children) {
      const found = this.#findManifestAsset(child, target, assetName, depth + 1);
      if (found) return found;
    }
    return null;
  }

  async #installOpenCode() {
    const target = this.#openCodeTarget();
    if (!target) throw new Error("unsupported_platform");
    const release = await this.#openCodeRelease(target);
    const archive = await this.#downloadVerified("opencode", release, release.assetName);
    this.#setBusy("opencode", "installing", 100);
    this.#stopRuntime("opencode");
    const installDir = this.#installDir("opencode");
    const staging = path.join(this.#dataDir, "local-runtimes", `opencode-staging-${this.#now()}`);
    try {
      await mkdir(staging, { recursive: true });
      await this.#extractArchive(archive, staging);
      const exeName = this.#platform === "win32" ? "opencode.exe" : "opencode";
      const extracted = await this.#findExtractedBinary(staging, exeName);
      if (!extracted) throw new Error("install_failed");
      await mkdir(installDir, { recursive: true });
      const destination = path.join(installDir, exeName);
      await rm(destination, { force: true });
      await cp(extracted, destination);
      if (this.#platform !== "win32") await chmod(destination, 0o755);
      if (this.#platform === "darwin") {
        // The official SHA256 digest is the gate. A signature check is a
        // bonus when the binary carries one; an unsigned binary that
        // matches the official digest is still accepted, and we never
        // claim a signature we did not verify.
        await this.#execFile("codesign", ["--verify", "--deep", "--strict", destination], {
          timeout: 120000,
        }).catch(() => {});
      }
    } finally {
      await rm(staging, { recursive: true, force: true }).catch(() => {});
      await rm(archive, { force: true }).catch(() => {});
    }
    const binary = await this.#findBinary("opencode");
    if (!binary) throw new Error("install_failed");
    this.#ensureOpenCodePassword();
    const probe = await this.#probe("opencode");
    if (!probe.running || probe.authError) await this.#startServer("opencode", binary);
  }

  async #extractArchive(archive, destinationDir) {
    // List first and refuse path traversal before extracting anything.
    const { stdout } = await this.#execFile("tar", ["-tf", archive], { timeout: 120000 });
    for (const entry of String(stdout || "").split(/\r?\n/)) {
      const name = entry.trim();
      if (!name) continue;
      const normalized = name.replace(/\\/g, "/");
      if (normalized.startsWith("/") || /^[a-zA-Z]:/.test(normalized) || normalized.split("/").includes("..")) {
        throw new Error("install_failed");
      }
    }
    await this.#execFile("tar", ["-xf", archive, "-C", destinationDir], {
      timeout: 300000,
    });
  }

  async #findExtractedBinary(dir, exeName, depth = 0) {
    if (depth > 4) return null;
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return null;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isFile() && entry.name === exeName) {
        const resolved = path.resolve(full);
        // The binary must live inside the staging tree we extracted into.
        if (resolved.startsWith(`${path.resolve(dir)}${path.sep}`)) return resolved;
        return null;
      }
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const found = await this.#findExtractedBinary(path.join(dir, entry.name), exeName, depth + 1);
      if (found) return found;
    }
    return null;
  }

  // ---- pull models ---------------------------------------------------------

  async pull(runtimeId, model) {
    this.#assertRuntime(runtimeId);
    const wanted = String(model || "").trim();
    if (!wanted || wanted.length > 200 || /[\s]/.test(wanted))
      return this.#setFailed(runtimeId, "Nama model tidak valid.");
    this.#cache[runtimeId].label = null;
    if (runtimeId === "ollama") return this.#pullOllama(wanted);
    return this.#pullOpenCode(wanted);
  }

  async #pullOllama(model) {
    let status = await this.#runtimeStatus("ollama");
    if (!status.installed) return this.#setFailed("ollama", "Ollama belum terpasang. Tekan Pasang dulu.");
    if (!status.running) {
      try {
        status = await this.ensureReady("ollama");
      } catch {
        return this.#setFailed("ollama", "Ollama belum bisa dijalankan. Coba lagi.", status);
      }
    }
    this.#setBusy("ollama", "pulling", 0);
    try {
      const response = await this.#fetch(`${OLLAMA_BASE}/api/pull`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ model, stream: true }),
        signal:
          typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(60 * 60 * 1000) : undefined,
      });
      if (!response.ok) throw new Error("pull_failed");
      const onLine = (line) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        let row;
        try {
          row = JSON.parse(trimmed);
        } catch {
          return;
        }
        if (row.error) throw new Error("pull_failed");
        const total = Number(row.total || 0);
        const completed = Number(row.completed || 0);
        if (total > 0) this.#cache.ollama.progress = Math.min(100, Math.round((completed / total) * 100));
      };
      const reader = response.body?.getReader?.();
      if (reader) {
        const decoder = new TextDecoder();
        let buffer = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) onLine(line);
        }
        if (buffer) onLine(buffer);
      } else if (typeof response.text === "function") {
        for (const line of (await response.text()).split("\n")) onLine(line);
      }
    } catch {
      return this.#setFailed(
        "ollama",
        "Model belum berhasil diunduh. Periksa nama model dan koneksi internet, lalu coba lagi.",
        { installed: true, running: true },
      );
    }
    this.#cache.ollama.state = "ready";
    this.#cache.ollama.progress = null;
    const refreshed = await this.#runtimeStatus("ollama");
    return { ...refreshed, label: `Model ${model} siap dipakai.` };
  }

  async #pullOpenCode(model) {
    if (model.startsWith("ollama/")) {
      const suffix = model.slice("ollama/".length);
      const ollamaStatus = await this.#pullOllama(suffix);
      if (ollamaStatus.state === "failed") {
        return this.#setFailed("opencode", ollamaStatus.error || ollamaStatus.label);
      }
      const status = await this.#runtimeStatus("opencode").catch(() => null);
      const base = status ?? this.#snapshot("opencode", { state: "installed", installed: true, running: false });
      this.#cache.opencode.label = `Model ${model} siap lewat Ollama.`;
      return { ...base, label: this.#cache.opencode.label, error: null };
    }
    let status;
    try {
      status = await this.ensureReady("opencode");
    } catch (error) {
      if (error?.message === "local_runtime_not_installed")
        return this.#setFailed("opencode", "OpenCode belum terpasang. Tekan Pasang dulu.");
      return this.#setFailed("opencode", "OpenCode belum bisa dijalankan. Coba lagi.");
    }
    if (status.models.includes(model)) {
      this.#cache.opencode.label = isFreeOpenCodeModel(model)
        ? "Model tersedia lewat OpenCode. Model gratis dapat kena batas pemakaian saat dipakai."
        : "Model tersedia lewat OpenCode.";
      return { ...status, label: this.#cache.opencode.label, error: null };
    }
    const provider = model.split("/")[0];
    const message = `Provider ${provider} belum terhubung di OpenCode, jadi model ini belum bisa dipakai.`;
    this.#cache.opencode.label = message;
    return { ...status, state: "failed", label: message, error: message, progress: null };
  }

  // ---- OpenCode generation (no tools) --------------------------------------

  #openCodeErrorCode(status, message) {
    const text = String(message || "");
    if (/free usage limit|free models work in opencode/i.test(text)) return "local_opencode_free_limit";
    if (/authentication required/i.test(text)) return "local_opencode_auth";
    if (/api[_ ]?key is not set|api key.*missing|no api key/i.test(text)) return "provider_key_missing";
    if (status === 429 || /rate limit|too many requests|usage limit/i.test(text)) return "provider_rate_limited";
    if (status === 404 || /model.*(not found|unavailable|does not exist)/i.test(text))
      return "provider_model_not_found";
    if (status === 401 || status === 403 || /invalid api key|unauthorized/i.test(text)) return "provider_key_rejected";
    return "provider_unreachable";
  }

  async generateOpenCode(settings, { system = "", prompt = "", maxOutputTokens = null } = {}) {
    const model = String(settings?.model || "").trim();
    const separator = model.indexOf("/");
    if (separator <= 0 || separator === model.length - 1 || /\s/.test(model)) throw new Error("provider_model_missing");
    const providerID = model.slice(0, separator);
    const modelID = model.slice(separator + 1);
    const baseUrl = String(settings?.baseUrl || OPENCODE_BASE).replace(/\/+$/, "");
    let parsedBase;
    try {
      parsedBase = new URL(baseUrl);
    } catch {
      throw new Error("provider_unreachable");
    }
    if (!["127.0.0.1", "localhost", "[::1]", "::1"].includes(parsedBase.hostname))
      throw new Error("provider_unreachable");

    await this.ensureReady("opencode", model);
    const { workspace, config, configPath } = await this.#openCodeWorkspace();
    const message = [
      system ? `Instruksi sistem:\n${String(system)}` : "",
      String(prompt || ""),
      maxOutputTokens ? `Jawab ringkas, paling banyak sekitar ${Math.round(maxOutputTokens)} token.` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    // Server API first. OpenCode v2.5.1 `run` has no --dir flag and the CLI
    // retries a free model past its limit for minutes with no output, while
    // the session API answers at once with the real reason. One session per
    // generation, deleted afterwards, agent crm keeps the deny-all config
    // of the workspace the server was started in.
    const headers = this.#openCodeAuthHeaders();
    let sessionId = null;
    try {
      const created = await this.#fetchJson(`${baseUrl}/api/session`, {
        headers,
        method: "POST",
        timeoutMs: 30000,
        body: { agent: "crm", model: { id: modelID, providerID }, title: "CRM Studio" },
      });
      if (created.response.status === 404) {
        // Older OpenCode without the session API: CLI without --dir.
        return await this.#generateOpenCodeCli({ model, workspace, config, configPath, message });
      }
      if (!created.response.ok)
        throw new Error(this.#openCodeErrorCode(created.response.status, created.body?.message));
      sessionId = String(created.body?.data?.id || "");
      if (!sessionId) throw new Error("provider_unreachable");
      const generated = await this.#fetchJson(`${baseUrl}/api/session/${encodeURIComponent(sessionId)}/generate`, {
        headers,
        method: "POST",
        timeoutMs: 180000,
        body: { prompt: message },
      });
      if (!generated.response.ok)
        throw new Error(this.#openCodeErrorCode(generated.response.status, generated.body?.message));
      const text = String(generated.body?.data?.text || "").trim();
      if (!text) throw new Error("provider_empty_response");
      const tokens = generated.body?.data?.tokens ?? {};
      const inputTokens = Number(tokens.input || tokens.inputTokens || 0) || Math.ceil(message.length / 4);
      const outputTokens = Number(tokens.output || tokens.outputTokens || 0) || Math.ceil(text.length / 4);
      return { text, inputTokens, outputTokens };
    } catch (error) {
      if (error?.name === "TimeoutError" || error?.name === "AbortError") throw new Error("provider_timeout");
      if (/^(local_|provider_)/.test(String(error?.message || ""))) throw error;
      throw new Error("provider_unreachable");
    } finally {
      if (sessionId) {
        await this.#fetchJson(`${baseUrl}/api/session/${encodeURIComponent(sessionId)}`, {
          headers,
          method: "DELETE",
          timeoutMs: 5000,
        }).catch(() => {});
      }
    }
  }

  async #generateOpenCodeCli({ model, workspace, config, configPath, message }) {
    const binary = await this.#findBinary("opencode");
    if (!binary) throw new Error("local_runtime_not_installed");
    const password = this.#ensureOpenCodePassword();
    const env = {
      ...safeChildEnv(this.#env),
      OPENCODE_PASSWORD: password,
      OPENCODE_SERVER_PASSWORD: password,
      OPENCODE_CONFIG: configPath,
      OPENCODE_CONFIG_CONTENT: JSON.stringify(config),
    };
    const variants = [
      ["run", "--standalone", "--model", model, "--format", "json", "--agent", "crm", message],
      ["run", "--model", model, "--format", "json", "--agent", "crm", message],
      ["run", "--model", model, "--format", "json", message],
    ];
    for (let index = 0; index < variants.length; index += 1) {
      let stdout = "";
      try {
        const result = await this.#execFile(binary, variants[index], {
          cwd: workspace,
          env,
          timeout: 180000,
          maxBuffer: 16 * 1024 * 1024,
        });
        stdout = String(result.stdout || "");
      } catch (error) {
        stdout = String(error?.stdout || "");
        const detail = `${error?.stderr || ""} ${stdout}`;
        if (this.#hasToolEvent(stdout)) throw new Error("local_opencode_tools_blocked");
        const flagProblem =
          index < 2 &&
          /unrecognized flag: --(standalone|agent)|unknown (flag|option):? --(standalone|agent)/i.test(detail);
        const agentProblem = index === 1 && /unknown agent|agent .*not found/i.test(detail);
        if (flagProblem || agentProblem) continue;
        if (error?.killed || error?.signal === "SIGTERM") throw new Error("provider_timeout");
        throw new Error(this.#openCodeErrorCode(0, detail));
      }
      return this.#parseOpenCodeOutput(stdout, message);
    }
    throw new Error("provider_unreachable");
  }

  #hasToolEvent(stdout) {
    for (const line of String(stdout || "").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("{")) continue;
      let event;
      try {
        event = JSON.parse(trimmed);
      } catch {
        continue;
      }
      if (this.#eventHasTool(event)) return true;
    }
    return false;
  }

  #eventHasTool(node, depth = 0) {
    if (!node || typeof node !== "object" || depth > 6) return false;
    const type = String(node.type || "");
    if (/^tool($|[-_])/.test(type) || type === "tool_use" || type === "tool-invocation") return true;
    if (type === "step_finish" || type === "step-finish") {
      const reason = String(node.part?.reason || node.reason || "");
      if (/tool/i.test(reason)) return true;
    }
    return Object.values(node).some((value) => this.#eventHasTool(value, depth + 1));
  }

  #parseOpenCodeOutput(stdout, message) {
    const texts = [];
    let inputTokens = 0;
    let outputTokens = 0;
    let sawJson = false;
    for (const line of String(stdout || "").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (!trimmed.startsWith("{")) continue;
      let event;
      try {
        event = JSON.parse(trimmed);
      } catch {
        continue;
      }
      sawJson = true;
      if (this.#eventHasTool(event)) throw new Error("local_opencode_tools_blocked");
      const type = String(event.type || "");
      if (type === "text" && typeof event.part?.text === "string") texts.push(event.part.text);
      else if (type === "message" && typeof event.content === "string") texts.push(event.content);
      const tokens = event.part?.tokens || event.tokens || event.usage;
      if (tokens && typeof tokens === "object") {
        inputTokens += Number(tokens.input || tokens.inputTokens || tokens.prompt_tokens || 0);
        outputTokens += Number(tokens.output || tokens.outputTokens || tokens.completion_tokens || 0);
      }
    }
    let text = texts.join("\n").trim();
    if (!text && !sawJson) text = String(stdout || "").trim();
    if (!text) throw new Error("provider_empty_response");
    if (!inputTokens) inputTokens = Math.ceil(String(message || "").length / 4);
    if (!outputTokens) outputTokens = Math.ceil(text.length / 4);
    return { text, inputTokens, outputTokens };
  }
}
