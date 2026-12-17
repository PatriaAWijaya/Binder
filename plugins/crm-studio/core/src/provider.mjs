import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// CRM Studio model provider. API keys live only in the sealed secrets
// object owned by the daemon (channel-secrets.json, mode 0600), one key per
// provider. This module never returns a key, never logs a key, and every
// paid provider call is budget checked before it leaves the device.

export const PROVIDER_CATALOG_VERIFIED_AT = "2026-12-17";

export const PROVIDER_DEFS = Object.freeze([
  {
    id: "binder",
    name: "Agen BINDER",
    kind: "binder",
    baseUrl: "",
    keyRequired: false,
    local: false,
    defaultModel: "",
    models: [],
    deprecatedModels: [],
    catalogSource: "Agen BINDER terpilih",
  },
  {
    id: "openai",
    name: "OpenAI",
    kind: "openai",
    baseUrl: "https://api.openai.com/v1",
    keyRequired: true,
    local: false,
    defaultModel: "gpt-6-luna",
    models: [
      "gpt-6-luna",
      "gpt-6.1-terra",
      "gpt-6.2-sol",
      "gpt-6.2-astra",
      "gpt-6.3-astra",
      "gpt-6.1-sol",
      "gpt-6-sol",
      "gpt-6-astra",
      "gpt-5.6-luna",
      "gpt-5.6-terra",
      "gpt-5.6-sol",
      "gpt-5.5",
      "gpt-5.4-mini",
      "gpt-5.4-nano",
      "gpt-5.4",
      "gpt-5.3-codex",
      "gpt-5.2",
      "gpt-5.1",
      "chat-latest",
    ],
    deprecatedModels: [
      "gpt-5",
      "gpt-5-mini",
      "gpt-5-nano",
      "gpt-5-pro",
      "o3",
      "o3-pro",
      "gpt-4.1",
      "gpt-4.1-mini",
      "gpt-4.1-nano",
      "gpt-4o",
      "gpt-4o-mini",
    ],
    catalogSource: "Dokumentasi resmi OpenAI",
  },
  {
    id: "anthropic",
    name: "Anthropic Claude",
    kind: "anthropic",
    baseUrl: "https://api.anthropic.com/v1",
    keyRequired: true,
    local: false,
    defaultModel: "claude-sonnet-5-5",
    models: [
      "claude-haiku-5-5",
      "claude-sonnet-5-5",
      "claude-opus-5-5",
      "claude-fable-5-2",
      "claude-mythos-5-2",
      "claude-fable-5-1",
      "claude-mythos-5-1",
      "claude-fable-5",
      "claude-opus-5",
      "claude-sonnet-5",
      "claude-opus-4-8",
      "claude-sonnet-4-6",
      "claude-haiku-4-5-20251001",
    ],
    deprecatedModels: [
      "claude-opus-4-5",
      "claude-opus-4-5-20251101",
      "claude-sonnet-4-5",
      "claude-sonnet-4-5-20250929",
    ],
    catalogSource: "Dokumentasi resmi Anthropic",
  },
  {
    id: "gemini",
    name: "Google Gemini",
    kind: "gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    keyRequired: true,
    local: false,
    defaultModel: "gemini-3.8-flash",
    models: [
      "gemini-3.8-flash",
      "gemini-4-hydrogen",
      "gemini-4-neon",
      "gemini-4-carbon",
      "gemini-3.6-flash",
      "gemini-3.5-flash",
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
      "gemini-3.1-pro-preview",
      "gemini-3-flash-preview",
      "gemini-2.5-flash-lite",
    ],
    deprecatedModels: ["gemini-4-argon", "gemini-3.7-flash", "gemini-2.5-pro", "gemini-2.5-flash"],
    catalogSource: "Dokumentasi resmi Google Gemini API",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    kind: "openai",
    baseUrl: "https://openrouter.ai/api/v1",
    keyRequired: true,
    local: false,
    defaultModel: "openai/gpt-6-luna",
    models: [
      "openai/gpt-6-luna",
      "openai/gpt-6.1-terra",
      "openai/gpt-6.2-sol",
      "anthropic/claude-haiku-5.5",
      "anthropic/claude-sonnet-5.5",
      "anthropic/claude-opus-5.5",
      "google/gemini-3.8-flash",
      "google/gemini-4-hydrogen",
      "google/gemini-4-neon",
      "deepseek/deepseek-v4.1-flash",
      "qwen/qwen3.5-9b",
      "meta-llama/llama-3.3-70b-instruct",
      "mistralai/mistral-small-3.2-24b-instruct",
    ],
    deprecatedModels: [
      "openai/gpt-5",
      "openai/gpt-5-mini",
      "openai/gpt-4.1-mini",
      "anthropic/claude-sonnet-4.5",
      "google/gemini-2.5-flash",
    ],
    catalogSource: "Katalog resmi OpenRouter",
  },
  {
    id: "ollama",
    name: "Ollama lokal",
    kind: "openai",
    baseUrl: "http://127.0.0.1:11434/v1",
    keyRequired: false,
    local: true,
    defaultModel: "qwen3:4b",
    models: [
      "qwen3:4b",
      "qwen3:8b",
      "qwen3:14b",
      "qwen3.5:4b",
      "qwen3.5:9b",
      "llama3.2:3b",
      "llama3.2:1b",
      "llama3.1:8b",
      "llama3.3:70b",
      "gemma4:e2b",
      "gemma4:e4b",
      "gemma4:12b",
      "gemma3:4b",
      "gemma3:12b",
      "deepseek-r1:7b",
      "deepseek-r1:8b",
      "deepseek-r1:14b",
      "mistral:7b",
      "mistral-nemo:12b",
      "phi4-mini:3.8b",
      "phi4:14b",
      "qwen2.5:7b",
      "qwen2.5:14b",
      "qwen2.5-coder:7b",
      "qwen2.5-coder:14b",
    ],
    deprecatedModels: [],
    catalogSource: "Library resmi Ollama",
  },
  {
    id: "opencode",
    name: "OpenCode lokal",
    kind: "opencode",
    baseUrl: "http://127.0.0.1:4096",
    keyRequired: false,
    local: true,
    defaultModel: "opencode/big-pickle",
    models: [
      "opencode/big-pickle",
      "opencode/muse-ember-1.1-free",
      "opencode/tidepool-alpha-free",
      "opencode/iceman-free",
      "opencode/deepseek-v4.1-flash-free",
      "opencode/flint-1.1-free",
      "opencode/hy4-flash-free",
      "opencode/mimo-v2.6-flash-free",
      "opencode/nemotron-3.5-lightning-free",
      "opencode/nemotron-3.5-super-vl-free",
      "opencode/subq-savant-1.4-free",
    ],
    deprecatedModels: [
      "opencode/beam-free",
      "opencode/seaglass-alpha-free",
      "opencode/flint-40b-free",
      "opencode/glm-5.3-flash-free",
    ],
    catalogSource: "Dokumentasi resmi OpenCode Console",
  },
  {
    id: "custom",
    name: "OpenAI-compatible",
    kind: "openai",
    baseUrl: "",
    keyRequired: false,
    local: false,
    defaultModel: "",
    models: [],
    deprecatedModels: [],
    catalogSource: "Endpoint pengguna",
  },
]);

function defaultProfiles() {
  return Object.fromEntries(PROVIDER_DEFS.map((def) => [def.id, { model: def.defaultModel, baseUrl: "" }]));
}

export const DEFAULT_PROVIDER_SETTINGS = Object.freeze({
  provider: "openai",
  model: "gpt-6-luna",
  baseUrl: "",
  profiles: defaultProfiles(),
  source: "manual",
  binder: null,
  monthlyBudgetUsd: 10,
  inputPricePerMillionUsd: 0,
  outputPricePerMillionUsd: 0,
  maxOutputTokens: 500,
  temperature: 0.4,
  usage: { month: "", spentUsd: 0, inputTokens: 0, outputTokens: 0, calls: 0 },
  lastTest: null,
});

export function providerDef(id) {
  return PROVIDER_DEFS.find((provider) => provider.id === id) ?? PROVIDER_DEFS[0];
}

export function isProviderId(id) {
  return PROVIDER_DEFS.some((provider) => provider.id === id);
}

/**
 * Whether a model id can belong to a provider. Known cloud providers reject
 * another provider's obvious model ids, so Anthropic can never keep an
 * OpenAI model after a switch. OpenRouter, Ollama, OpenCode, and custom
 * endpoints keep legitimate free-form ids from their own catalogues.
 */
export function validProviderModel(providerId, model) {
  const value = String(model || "").trim();
  if (!value || value.length > 160 || value.startsWith("-") || /[\s;|&$`"'\\<>]/.test(value)) return false;
  switch (providerId) {
    case "openai":
      return /^(gpt-|chatgpt-|o[134](?:-|$)|ft:gpt-)/i.test(value);
    case "anthropic":
      return /^claude-/i.test(value);
    case "gemini":
      return /^gemini-/i.test(value);
    case "openrouter":
      return /^[^/\s]+\/[^/\s]+/.test(value);
    case "ollama":
      return !/^(gpt-|claude-|gemini-|openai\/|anthropic\/|google\/|opencode\/)/i.test(value);
    case "opencode":
      return /^[^/\s]+\/[^/\s]+/.test(value);
    case "binder":
    case "custom":
      return true;
    default:
      return false;
  }
}

function finite(value, fallback, min, max) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback;
}

function cleanBaseUrl(value, def) {
  const cleaned = String(value || "")
    .trim()
    .replace(/\/+$/, "")
    .slice(0, 500);
  if (!cleaned) return "";
  // A saved base URL that is exactly another provider's default is stale
  // state from before per-provider profiles. Reset it to this provider's
  // own default instead of sending one provider's key to another endpoint.
  if (PROVIDER_DEFS.some((other) => other.id !== def.id && other.baseUrl && other.baseUrl === cleaned)) return "";
  let parsed;
  try {
    parsed = new URL(cleaned);
  } catch {
    return "";
  }
  const loopback = ["127.0.0.1", "localhost", "[::1]", "::1"].includes(parsed.hostname);
  if (parsed.username || parsed.password || parsed.search || parsed.hash) return "";
  if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && loopback)) return "";
  if (def.local && !loopback) return "";
  return cleaned;
}

function normalizeProfile(def, input) {
  const raw = input && typeof input === "object" ? input : {};
  const model = String(raw.model || "")
    .trim()
    .slice(0, 160);
  return {
    model: validProviderModel(def.id, model) ? model : def.defaultModel,
    baseUrl: cleanBaseUrl(raw.baseUrl, def),
  };
}

function normalizeBinder(input) {
  if (!input || typeof input !== "object") return null;
  const state = ["synced", "unsupported", "key_missing", "oauth_only", "inactive"].includes(input.state)
    ? input.state
    : "inactive";
  return {
    agentId: String(input.agentId || "").slice(0, 160),
    agentName: String(input.agentName || "").slice(0, 160),
    binderProvider: String(input.binderProvider || "").slice(0, 80),
    binderModel: String(input.binderModel || "").slice(0, 160),
    state,
    label: String(input.label || "").slice(0, 240),
    brokerUrl: validBinderBrokerUrl(input.brokerUrl) ? String(input.brokerUrl).replace(/\/+$/, "") : "",
    syncedAt: Number.isFinite(Number(input.syncedAt)) ? Number(input.syncedAt) : null,
  };
}

export function validBinderBrokerUrl(value) {
  try {
    const url = new URL(String(value || ""));
    return (
      url.protocol === "http:" &&
      url.hostname === "127.0.0.1" &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      url.pathname === "/" &&
      Number(url.port) > 0
    );
  } catch {
    return false;
  }
}

export function normalizeProviderSettings(input = {}) {
  const rawInput = input && typeof input === "object" ? input : {};
  const merged = { ...DEFAULT_PROVIDER_SETTINGS, ...rawInput };
  const def = providerDef(String(merged.provider || "openai"));
  const usage = { ...DEFAULT_PROVIDER_SETTINGS.usage, ...(merged.usage ?? {}) };
  const rawProfiles = merged.profiles && typeof merged.profiles === "object" ? merged.profiles : {};
  const profiles = {};
  for (const provider of PROVIDER_DEFS) profiles[provider.id] = normalizeProfile(provider, rawProfiles[provider.id]);
  // Old settings carried one model and base URL at the top level. They
  // belong to the saved provider only, and only when the pair is valid.
  // An invalid saved pair self-heals to that provider's default model.
  if (!rawProfiles[def.id] || rawInput.model !== undefined || rawInput.baseUrl !== undefined) {
    const topModel = String(rawInput.model ?? merged.model ?? "")
      .trim()
      .slice(0, 160);
    profiles[def.id] = {
      model: validProviderModel(def.id, topModel) ? topModel : profiles[def.id].model,
      baseUrl: cleanBaseUrl(rawInput.baseUrl ?? merged.baseUrl, def) || profiles[def.id].baseUrl,
    };
  }
  const active = profiles[def.id];
  return {
    provider: def.id,
    model: active.model,
    baseUrl: active.baseUrl,
    profiles,
    source: merged.source === "binder" ? "binder" : "manual",
    binder: normalizeBinder(merged.binder),
    monthlyBudgetUsd: finite(merged.monthlyBudgetUsd, 10, 0, 100000),
    inputPricePerMillionUsd: finite(merged.inputPricePerMillionUsd, 0, 0, 100000),
    outputPricePerMillionUsd: finite(merged.outputPricePerMillionUsd, 0, 0, 100000),
    maxOutputTokens: Math.round(finite(merged.maxOutputTokens, 500, 16, 8000)),
    temperature: finite(merged.temperature, 0.4, 0, 2),
    usage: {
      month: String(usage.month || ""),
      spentUsd: finite(usage.spentUsd, 0, 0, 1000000),
      inputTokens: Math.round(finite(usage.inputTokens, 0, 0, 1000000000)),
      outputTokens: Math.round(finite(usage.outputTokens, 0, 0, 1000000000)),
      calls: Math.round(finite(usage.calls, 0, 0, 1000000000)),
    },
    lastTest: merged.lastTest && typeof merged.lastTest === "object" ? merged.lastTest : null,
  };
}

export function providerMonth(nowMs) {
  const date = new Date(nowMs + 7 * 3600_000);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function providerUsage(settings, nowMs) {
  const normalized = normalizeProviderSettings(settings);
  return normalized.usage.month === providerMonth(nowMs)
    ? normalized.usage
    : { month: providerMonth(nowMs), spentUsd: 0, inputTokens: 0, outputTokens: 0, calls: 0 };
}

export function providerCostUsd(settings, inputTokens, outputTokens) {
  const normalized = normalizeProviderSettings(settings);
  if (isFreeLocalModel(normalized)) return 0;
  return (
    (Number(inputTokens || 0) * normalized.inputPricePerMillionUsd +
      Number(outputTokens || 0) * normalized.outputPricePerMillionUsd) /
    1_000_000
  );
}

/** Local weights and OpenCode's free tier never consume the cloud budget. */
export function isFreeLocalModel(settings) {
  const normalized = normalizeProviderSettings(settings);
  if (normalized.provider === "ollama" || normalized.provider === "binder") return true;
  if (normalized.provider !== "opencode") return false;
  const model = normalized.model.toLowerCase();
  return model.startsWith("ollama/") || model === "opencode/big-pickle" || /(?:^|\/)free$|-free$/.test(model);
}

/**
 * The sealed key for one provider. The legacy single key is read only for
 * the currently saved provider until the runtime migrates it into the
 * per-provider map; it is never lent to another provider.
 */
export function providerApiKey(secrets, providerId, settings = null) {
  const map = secrets?.providerApiKeys;
  if (map && typeof map === "object" && typeof map[providerId] === "string" && map[providerId]) return map[providerId];
  if (settings && normalizeProviderSettings(settings).provider === providerId && secrets?.providerApiKey)
    return String(secrets.providerApiKey);
  return "";
}

export function providerKeySource(secrets, providerId) {
  const source = secrets?.providerKeySources?.[providerId];
  return source === "binder" || source === "manual" ? source : null;
}

export function providerStatus(settings, secrets = {}, nowMs = Date.now()) {
  const normalized = normalizeProviderSettings(settings);
  const def = providerDef(normalized.provider);
  const usage = providerUsage(normalized, nowMs);
  const keySet = Boolean(providerApiKey(secrets, def.id, normalized));
  const freeLocal = isFreeLocalModel(normalized);
  const budgetBlocked =
    !freeLocal && (normalized.monthlyBudgetUsd <= 0 || usage.spentUsd >= normalized.monthlyBudgetUsd);
  const binderBlocked =
    normalized.source === "binder" &&
    (normalized.binder?.state !== "synced" ||
      (def.id === "binder" && (!normalized.binder.brokerUrl || !secrets?.binderBrokerToken)));
  const configured = Boolean(
    normalized.model &&
      validProviderModel(def.id, normalized.model) &&
      (!def.keyRequired || keySet) &&
      (def.id !== "custom" || normalized.baseUrl) &&
      !binderBlocked,
  );
  const remainingUsd = Math.max(0, normalized.monthlyBudgetUsd - usage.spentUsd);
  const binderLabel =
    normalized.source === "binder" && normalized.binder
      ? `Sinkron dari BINDER · ${normalized.binder.agentName || "Agen"} · ${normalized.binder.binderProvider || def.name} · ${normalized.model}.`
      : null;
  return {
    providers: PROVIDER_DEFS.map((provider) => ({
      id: provider.id,
      name: provider.name,
      keyRequired: provider.keyRequired,
      local: provider.local,
      defaultModel: provider.defaultModel,
      baseUrl: provider.baseUrl,
      models: provider.models,
      deprecatedModels: provider.deprecatedModels,
      catalogVerifiedAt: PROVIDER_CATALOG_VERIFIED_AT,
      catalogSource: provider.catalogSource,
      profile: normalized.profiles[provider.id],
      keySet: Boolean(providerApiKey(secrets, provider.id, normalized)),
      keySource: providerKeySource(secrets, provider.id),
    })),
    settings: { ...normalized, usage },
    keySet,
    keySource: providerKeySource(secrets, def.id),
    configured,
    usage,
    remainingUsd,
    label: binderBlocked
      ? normalized.binder?.state === "inactive"
        ? "Agen BINDER belum dipilih untuk CRM Studio."
        : "BINDER belum terhubung. Buka BINDER lalu pilih agen CRM Studio."
      : !normalized.model
        ? "Model belum dipilih."
        : def.keyRequired && !keySet
          ? "API key belum tersimpan."
          : def.id === "custom" && !normalized.baseUrl
            ? "Base URL belum diisi."
            : budgetBlocked
              ? "Batas biaya bulan ini tercapai."
              : binderLabel || `${def.name} · ${normalized.model} aktif.`,
  };
}

function baseUrl(settings) {
  const def = providerDef(settings.provider);
  return (settings.baseUrl || def.baseUrl).replace(/\/+$/, "");
}

function plainProviderError(status) {
  if (status === 401 || status === 403) return new Error("provider_key_rejected");
  if (status === 404) return new Error("provider_model_not_found");
  if (status === 429) return new Error("provider_rate_limited");
  return new Error("provider_unreachable");
}

async function readProviderJson(response) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw plainProviderError(response.status);
  return body;
}

function modelIdFromRow(row) {
  if (typeof row === "string") return row;
  if (!row || typeof row !== "object") return "";
  const direct = String(row.id || row.modelID || row.modelId || row.name || "").replace(/^models\//, "");
  const provider = String(row.providerID || row.providerId || row.provider || "");
  if (provider && direct && !direct.includes("/")) return `${provider}/${direct}`;
  return direct;
}

function catalogEntry(def, id, origin, label = "", state = "ready") {
  const deprecated = def.deprecatedModels?.includes(id);
  return { id, label: String(label || id).slice(0, 200), origin, state: deprecated ? "deprecated" : state };
}

function fallbackCatalog(def, status, label, errorCode = null) {
  const origin = def.local ? "pullable" : "fallback";
  const entries = def.models.map((id) => catalogEntry(def, id, origin, id, def.local ? "needs_pull" : "unverified"));
  return {
    ok: status !== "unavailable",
    provider: def.id,
    models: entries.map((entry) => entry.id),
    entries,
    source: def.local ? "pull_catalog" : "fallback",
    status,
    label,
    errorCode,
    verifiedAt: PROVIDER_CATALOG_VERIFIED_AT,
    fetchedAt: null,
    hiddenCount: 0,
    deprecatedModels: entries.filter((entry) => entry.state === "deprecated").map((entry) => entry.id),
  };
}

function liveCatalog(
  def,
  entries,
  { source = "live", label, fetchedAt, hiddenCount = 0, status = "live", errorCode = null } = {},
) {
  const unique = [];
  const seen = new Set();
  for (const entry of entries) {
    if (!entry?.id || seen.has(entry.id) || !validProviderModel(def.id, entry.id)) continue;
    seen.add(entry.id);
    unique.push(catalogEntry(def, entry.id, entry.origin || "live", entry.label, entry.state || "ready"));
    if (unique.length >= 1000) break;
  }
  return {
    ok: true,
    provider: def.id,
    models: unique.map((entry) => entry.id),
    entries: unique,
    source,
    status,
    label: label || `${unique.length} model teks dari katalog live ${def.name}.`,
    errorCode,
    verifiedAt: PROVIDER_CATALOG_VERIFIED_AT,
    fetchedAt,
    hiddenCount,
    deprecatedModels: unique.filter((entry) => entry.state === "deprecated").map((entry) => entry.id),
  };
}

function rowLabel(row, id) {
  return String(row?.display_name || row?.displayName || row?.name || id)
    .replace(/^models\//, "")
    .slice(0, 200);
}

function isDeprecatedRow(row) {
  return Boolean(
    row?.deprecated ||
      row?.is_deprecated ||
      row?.shutdown_date ||
      row?.retirement_date ||
      /deprecated|retired|shutdown/i.test(String(row?.status || "")),
  );
}

export class ModelProvider {
  #fetch;
  #secrets;
  #now;
  #localManager;

  constructor(secrets, { fetchImpl, now = () => Date.now(), localManager = null } = {}) {
    this.#secrets = secrets;
    this.#fetch = fetchImpl ?? ((...args) => fetch(...args));
    this.#now = now;
    this.#localManager = localManager;
  }

  status(settings) {
    return providerStatus(settings, this.#secrets, this.#now());
  }

  #key(settings) {
    return providerApiKey(this.#secrets, settings.provider, settings);
  }

  #assertReady(settings) {
    const normalized = normalizeProviderSettings(settings);
    const def = providerDef(normalized.provider);
    if (normalized.source === "binder" && normalized.binder?.state === "inactive")
      throw new Error("provider_binder_agent_missing");
    if (!normalized.model || !validProviderModel(def.id, normalized.model)) throw new Error("provider_model_missing");
    if (normalized.source === "binder" && normalized.binder?.state !== "synced")
      throw new Error(
        normalized.binder?.state === "inactive" ? "provider_binder_agent_missing" : "provider_binder_unreachable",
      );
    if (def.id === "binder" && (!normalized.binder?.brokerUrl || !this.#secrets?.binderBrokerToken))
      throw new Error("provider_binder_unreachable");
    if (def.keyRequired && !this.#key(normalized)) throw new Error("provider_key_missing");
    if (def.id === "custom" && !normalized.baseUrl) throw new Error("provider_base_url_missing");
    return normalized;
  }

  async #ensureLocal(normalized) {
    if (!providerDef(normalized.provider).local || !this.#localManager) return;
    await this.#localManager.ensureReady(normalized.provider, normalized.model);
  }

  async #binderRequest(normalized, body) {
    const token = String(this.#secrets.binderBrokerToken || "");
    const root = normalized.binder.brokerUrl;
    const nonce = randomBytes(24).toString("base64url");
    let challenge;
    try {
      challenge = await this.#fetch(`${root}/v1/challenge?nonce=${encodeURIComponent(nonce)}`, {
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new Error("provider_binder_unreachable");
    }
    const proofBody = await challenge.json().catch(() => ({}));
    const expected = createHmac("sha256", token).update(`challenge:${nonce}`).digest("hex");
    const proof = String(proofBody.proof || "");
    if (
      !challenge.ok ||
      proof.length !== expected.length ||
      !timingSafeEqual(Buffer.from(proof), Buffer.from(expected))
    )
      throw new Error("provider_binder_unreachable");
    const textBody = JSON.stringify(body);
    const timestamp = String(Date.now());
    const requestNonce = randomBytes(24).toString("base64url");
    const signature = createHmac("sha256", token)
      .update(`${timestamp}.${requestNonce}.${createHash("sha256").update(textBody).digest("hex")}`)
      .digest("hex");
    let response;
    try {
      response = await this.#fetch(`${root}/v1/generate`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-crm-timestamp": timestamp,
          "x-crm-nonce": requestNonce,
          "x-crm-signature": signature,
        },
        body: textBody,
        redirect: "error",
        signal: AbortSignal.timeout(180000),
      });
    } catch {
      throw new Error("provider_binder_unreachable");
    }
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const brokerErrors = {
        agent_missing: "provider_binder_agent_missing",
        busy: "provider_binder_busy",
        provider_unavailable: "provider_binder_provider_unavailable",
        unavailable: "provider_binder_provider_unavailable",
        model_unavailable: "provider_binder_model_unavailable",
        usage_limit: "provider_binder_usage_limit",
        generation_failed: "provider_binder_generation_failed",
        agent_failed: "provider_binder_generation_failed",
      };
      throw new Error(
        brokerErrors[result.error] ||
          (response.status === 429
            ? "provider_binder_busy"
            : response.status === 409
              ? "provider_binder_agent_missing"
              : "provider_binder_rejected"),
      );
    }
    return result;
  }

  async listModels(settings, { apiKey = null } = {}) {
    const normalized = normalizeProviderSettings({
      ...settings,
      model: settings?.model || providerDef(settings?.provider).defaultModel || "model",
    });
    const def = providerDef(normalized.provider);
    const fetchedAt = this.#now();
    if (def.id === "binder") {
      if (!normalized.binder || normalized.binder.state === "inactive")
        return {
          ...fallbackCatalog(
            def,
            "unavailable",
            "Agen BINDER belum dipilih untuk CRM Studio.",
            "provider_binder_agent_missing",
          ),
          models: normalized.model ? [normalized.model] : [],
          entries: normalized.model
            ? [catalogEntry(def, normalized.model, "configured", normalized.model, "unverified")]
            : [],
        };
      if (normalized.binder.state !== "synced" || !normalized.binder.brokerUrl || !this.#secrets?.binderBrokerToken)
        return {
          ...fallbackCatalog(
            def,
            "unavailable",
            "BINDER belum terhubung. Buka BINDER lalu pilih agen CRM Studio.",
            "provider_binder_unreachable",
          ),
          models: normalized.model ? [normalized.model] : [],
          entries: normalized.model
            ? [catalogEntry(def, normalized.model, "configured", normalized.model, "unverified")]
            : [],
        };
      try {
        const result = await this.#binderRequest(normalized, {
          agentId: normalized.binder.agentId,
          purpose: "models",
          system: "",
          prompt: "",
          maxOutputTokens: 1,
        });
        const rows =
          Array.isArray(result.models) && result.models.length
            ? result.models
            : [{ id: result.model || normalized.model, label: result.model || normalized.model }];
        const entries = rows.map((row) => ({
          id: String(row?.id || row || ""),
          label: String(row?.label || row?.name || row?.id || row || ""),
          origin: "binder",
          state: String(row?.id || row) === normalized.model ? "ready" : "available",
        }));
        if (!entries.some((entry) => entry.id === normalized.model))
          entries.unshift({ id: normalized.model, label: normalized.model, origin: "binder", state: "ready" });
        return liveCatalog(def, entries, {
          source: "binder",
          fetchedAt,
          label: `${entries.length} model tersedia untuk agen BINDER ${normalized.binder.agentName || "terpilih"}. Model aktif ${normalized.model}.`,
        });
      } catch (error) {
        return {
          ...fallbackCatalog(
            def,
            "unavailable",
            "BINDER belum terhubung. Buka BINDER lalu coba Perbarui model.",
            error?.message || "provider_binder_unreachable",
          ),
          models: normalized.model ? [normalized.model] : [],
          entries: normalized.model
            ? [catalogEntry(def, normalized.model, "configured", normalized.model, "unverified")]
            : [],
        };
      }
    }

    if (def.local) {
      let installed = [];
      let running = false;
      try {
        const status = this.#localManager?.status ? (await this.#localManager.status())?.[def.id] : null;
        installed =
          status?.models ?? (this.#localManager?.listModels ? await this.#localManager.listModels(def.id) : []);
        running = Boolean(status?.running || installed.length);
      } catch {
        installed = [];
      }
      const entries = [];
      for (const id of installed) entries.push({ id, label: id, origin: "installed", state: "ready" });
      for (const id of def.models)
        if (!entries.some((entry) => entry.id === id))
          entries.push({ id, label: id, origin: "pullable", state: "needs_pull" });
      const result = liveCatalog(def, entries, {
        source: running ? "installed_and_pull" : "pull_catalog",
        status: running ? "live" : "fallback_error",
        fetchedAt: running ? fetchedAt : null,
        errorCode: running ? null : "provider_unreachable",
        label: running
          ? `${installed.length} model terpasang dan ${Math.max(0, entries.length - installed.length)} model katalog tarik ${def.name}.`
          : `${def.name} belum berjalan. Menampilkan katalog tarik resmi terverifikasi ${PROVIDER_CATALOG_VERIFIED_AT}.`,
      });
      result.installedModels = [...new Set(installed.filter((id) => validProviderModel(def.id, id)))];
      result.pullableModels = entries.filter((entry) => entry.origin === "pullable").map((entry) => entry.id);
      return result;
    }

    const key = apiKey === null ? this.#key(normalized) : String(apiKey || "").trim();
    if (def.id === "custom" && !normalized.baseUrl)
      return fallbackCatalog(
        def,
        "unavailable",
        "Isi Base URL dulu untuk memuat katalog endpoint custom, atau ketik model kustom.",
        "provider_base_url_missing",
      );
    if (def.keyRequired && !key && def.id !== "openrouter")
      return fallbackCatalog(
        def,
        "fallback_no_credentials",
        `API key belum tersimpan. Menampilkan katalog resmi ${def.name} terverifikasi ${PROVIDER_CATALOG_VERIFIED_AT}.`,
        "provider_key_missing",
      );

    const root = baseUrl(normalized);
    const fetchPage = async (url, headers) => {
      let response;
      try {
        response = await this.#fetch(url, { headers, redirect: "error", signal: AbortSignal.timeout(20000) });
      } catch {
        throw new Error("provider_unreachable");
      }
      return readProviderJson(response);
    };
    try {
      let rows = [];
      let hiddenCount = 0;
      let source = "live";
      let warning = "";
      if (def.kind === "anthropic") {
        let afterId = "";
        for (let page = 0; page < 5; page += 1) {
          const query = new URLSearchParams({ limit: "1000" });
          if (afterId) query.set("after_id", afterId);
          const body = await fetchPage(`${root}/models?${query}`, {
            "x-api-key": key,
            "anthropic-version": "2023-06-01",
          });
          const pageRows = Array.isArray(body.data) ? body.data : [];
          rows.push(...pageRows);
          if (!body.has_more || !body.last_id || body.last_id === afterId) break;
          afterId = String(body.last_id);
        }
      } else if (def.kind === "gemini") {
        let pageToken = "";
        for (let page = 0; page < 5; page += 1) {
          const query = new URLSearchParams({ pageSize: "1000" });
          if (pageToken) query.set("pageToken", pageToken);
          const body = await fetchPage(`${root}/models?${query}`, { "x-goog-api-key": key });
          const pageRows = Array.isArray(body.models) ? body.models : [];
          for (const row of pageRows) {
            const methods = row.supportedGenerationMethods ?? row.supported_generation_methods;
            if (Array.isArray(methods) && methods.length && !methods.includes("generateContent")) hiddenCount += 1;
            else rows.push(row);
          }
          if (!body.nextPageToken || body.nextPageToken === pageToken) break;
          pageToken = String(body.nextPageToken);
        }
      } else if (def.id === "openrouter") {
        const headers = key ? { authorization: `Bearer ${key}` } : {};
        let body;
        if (key) {
          try {
            body = await fetchPage(`${root}/models/user`, headers);
            source = "live_account";
          } catch (error) {
            body = await fetchPage(`${root}/models`, {});
            source = "live_public";
            warning =
              error?.message === "provider_key_rejected"
                ? " API key ditolak untuk katalog akun, katalog publik ditampilkan."
                : " Katalog akun gagal, katalog publik ditampilkan.";
          }
        } else {
          body = await fetchPage(`${root}/models`, {});
          source = "live_public";
        }
        rows = Array.isArray(body.data) ? body.data : [];
        rows = rows.filter((row) => {
          const outputs = row.architecture?.output_modalities ?? row.output_modalities;
          const keep = !Array.isArray(outputs) || outputs.includes("text");
          if (!keep) hiddenCount += 1;
          return keep;
        });
      } else {
        const body = await fetchPage(`${root}/models`, key ? { authorization: `Bearer ${key}` } : {});
        rows = Array.isArray(body)
          ? body
          : Array.isArray(body.data)
            ? body.data
            : Array.isArray(body.models)
              ? body.models
              : Array.isArray(body.items)
                ? body.items
                : [];
        if (def.id === "openai") {
          rows = rows.filter((row) => {
            const id = modelIdFromRow(row);
            const keep =
              /^(gpt-|chatgpt-|chat-latest$|o[134](?:-|$)|ft:gpt-)/i.test(id) &&
              !/(embedding|whisper|tts|dall-e|image|moderation|realtime|audio|transcribe|sora)/i.test(id);
            if (!keep) hiddenCount += 1;
            return keep;
          });
        }
      }
      const entries = rows
        .map((row) => {
          const id = modelIdFromRow(row);
          return { id, label: rowLabel(row, id), origin: "live", state: isDeprecatedRow(row) ? "deprecated" : "ready" };
        })
        .filter((entry) => validProviderModel(def.id, entry.id));
      if (!entries.length) {
        const fallback = fallbackCatalog(
          def,
          "fallback_error",
          `Katalog live ${def.name} kosong atau tidak berisi model teks. Menampilkan katalog resmi terverifikasi ${PROVIDER_CATALOG_VERIFIED_AT}.`,
          "provider_empty_response",
        );
        fallback.hiddenCount = hiddenCount;
        return fallback;
      }
      return liveCatalog(def, entries, {
        source,
        fetchedAt,
        hiddenCount,
        label: `${entries.length} model teks dari katalog ${source === "live_public" ? "publik live" : source === "live_account" ? "akun live" : "live"} ${def.name}.${hiddenCount ? ` ${hiddenCount} model nonteks disembunyikan.` : ""}${warning}`,
        errorCode: warning ? "provider_key_rejected" : null,
      });
    } catch (error) {
      const code = error?.message || "provider_unreachable";
      const reason =
        code === "provider_key_rejected"
          ? "API key ditolak"
          : code === "provider_rate_limited"
            ? "provider membatasi laju"
            : "provider belum bisa dihubungi";
      return fallbackCatalog(
        def,
        "fallback_error",
        `Gagal memuat katalog live ${def.name} karena ${reason}. Menampilkan katalog resmi terverifikasi ${PROVIDER_CATALOG_VERIFIED_AT}. Model aktif tidak diganti.`,
        code,
      );
    }
  }

  async generate(settings, { system, prompt, maxOutputTokens = null, purpose = "draft" } = {}) {
    const normalized = this.#assertReady(settings);
    const usage = providerUsage(normalized, this.#now());
    const outputLimit = Math.round(
      finite(maxOutputTokens ?? normalized.maxOutputTokens, normalized.maxOutputTokens, 16, 8000),
    );
    const estimatedInput = Math.ceil((String(system || "").length + String(prompt || "").length) / 4);
    const estimatedCost = providerCostUsd(normalized, estimatedInput, outputLimit);
    if (
      !isFreeLocalModel(normalized) &&
      (normalized.monthlyBudgetUsd <= 0 || usage.spentUsd + estimatedCost > normalized.monthlyBudgetUsd)
    )
      throw new Error("provider_budget_exceeded");
    if (normalized.provider === "binder") {
      const local = await this.#binderRequest(normalized, {
        agentId: normalized.binder.agentId,
        purpose,
        system: String(system || ""),
        prompt: String(prompt || ""),
        maxOutputTokens: outputLimit,
        temperature: normalized.temperature,
      });
      const text = String(local.text || "").trim();
      if (!text) throw new Error("provider_empty_response");
      const inputTokens = Number(local.inputTokens ?? estimatedInput);
      const outputTokens = Number(local.outputTokens ?? Math.ceil(text.length / 4));
      return {
        text,
        purpose,
        provider: "binder",
        model: String(local.model || normalized.model),
        inputTokens,
        outputTokens,
        costUsd: 0,
        usage: {
          month: usage.month,
          spentUsd: usage.spentUsd,
          inputTokens: usage.inputTokens + inputTokens,
          outputTokens: usage.outputTokens + outputTokens,
          calls: usage.calls + 1,
        },
      };
    }
    await this.#ensureLocal(normalized);

    const def = providerDef(normalized.provider);
    if (def.kind === "opencode") {
      if (!this.#localManager) throw new Error("provider_unreachable");
      const local = await this.#localManager.generateOpenCode(normalized, {
        system: String(system || ""),
        prompt: String(prompt || ""),
        maxOutputTokens: outputLimit,
      });
      const inputTokens = Number(local.inputTokens ?? estimatedInput);
      const outputTokens = Number(local.outputTokens ?? outputLimit);
      const costUsd = providerCostUsd(normalized, inputTokens, outputTokens);
      const text = String(local.text || "").trim();
      if (!text) throw new Error("provider_empty_response");
      return {
        text,
        purpose,
        provider: normalized.provider,
        model: normalized.model,
        inputTokens,
        outputTokens,
        costUsd,
        usage: {
          month: usage.month,
          spentUsd: usage.spentUsd + costUsd,
          inputTokens: usage.inputTokens + inputTokens,
          outputTokens: usage.outputTokens + outputTokens,
          calls: usage.calls + 1,
        },
      };
    }

    const root = baseUrl(normalized);
    const key = this.#key(normalized);
    let url;
    let headers = { "content-type": "application/json" };
    let payload;
    if (def.kind === "anthropic") {
      url = `${root}/messages`;
      headers = { ...headers, "x-api-key": key, "anthropic-version": "2023-06-01" };
      payload = {
        model: normalized.model,
        max_tokens: outputLimit,
        temperature: normalized.temperature,
        system: String(system || ""),
        messages: [{ role: "user", content: String(prompt || "") }],
      };
    } else if (def.kind === "gemini") {
      url = `${root}/models/${encodeURIComponent(normalized.model)}:generateContent`;
      headers = { ...headers, "x-goog-api-key": key };
      payload = {
        systemInstruction: { parts: [{ text: String(system || "") }] },
        contents: [{ role: "user", parts: [{ text: String(prompt || "") }] }],
        generationConfig: { maxOutputTokens: outputLimit, temperature: normalized.temperature },
      };
    } else {
      url = `${root}/chat/completions`;
      if (key) headers.authorization = `Bearer ${key}`;
      payload = {
        model: normalized.model,
        max_tokens: outputLimit,
        temperature: normalized.temperature,
        messages: [
          { role: "system", content: String(system || "") },
          { role: "user", content: String(prompt || "") },
        ],
      };
    }

    let response;
    try {
      response = await this.#fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        redirect: "error",
        signal: AbortSignal.timeout(120000),
      });
    } catch {
      throw new Error("provider_unreachable");
    }
    const body = await readProviderJson(response);
    let text = "";
    let inputTokens = estimatedInput;
    let outputTokens = outputLimit;
    if (def.kind === "anthropic") {
      text = (body.content ?? [])
        .filter((part) => part.type === "text")
        .map((part) => part.text)
        .join("\n")
        .trim();
      inputTokens = Number(body.usage?.input_tokens ?? inputTokens);
      outputTokens = Number(body.usage?.output_tokens ?? outputTokens);
    } else if (def.kind === "gemini") {
      text = (body.candidates?.[0]?.content?.parts ?? [])
        .map((part) => part.text || "")
        .join("\n")
        .trim();
      inputTokens = Number(body.usageMetadata?.promptTokenCount ?? inputTokens);
      outputTokens = Number(body.usageMetadata?.candidatesTokenCount ?? outputTokens);
    } else {
      text = String(body.choices?.[0]?.message?.content || "").trim();
      inputTokens = Number(body.usage?.prompt_tokens ?? inputTokens);
      outputTokens = Number(body.usage?.completion_tokens ?? outputTokens);
    }
    if (!text) throw new Error("provider_empty_response");
    const costUsd = providerCostUsd(normalized, inputTokens, outputTokens);
    return {
      text,
      purpose,
      provider: normalized.provider,
      model: normalized.model,
      inputTokens,
      outputTokens,
      costUsd,
      usage: {
        month: usage.month,
        spentUsd: usage.spentUsd + costUsd,
        inputTokens: usage.inputTokens + inputTokens,
        outputTokens: usage.outputTokens + outputTokens,
        calls: usage.calls + 1,
      },
    };
  }

  async test(settings) {
    const result = await this.generate(settings, {
      system: "Jawab singkat.",
      prompt: "Balas hanya: OK",
      maxOutputTokens: 16,
      purpose: "test",
    });
    return {
      ...result,
      ok: true,
      label:
        result.provider === "binder"
          ? `Terhubung ke agen BINDER · ${result.model}. Jawaban: ${result.text.slice(0, 80)}`
          : `Terhubung ke ${providerDef(result.provider).name} · ${result.model}.`,
    };
  }
}
