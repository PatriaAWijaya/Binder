// CRM Studio model provider. API keys live only in the sealed secrets
// object owned by the daemon (channel-secrets.json, mode 0600), one key per
// provider. This module never returns a key, never logs a key, and every
// paid provider call is budget checked before it leaves the device.

export const PROVIDER_DEFS = Object.freeze([
  {
    id: "openai",
    name: "OpenAI",
    kind: "openai",
    baseUrl: "https://api.openai.com/v1",
    keyRequired: true,
    local: false,
    defaultModel: "gpt-4.1-mini",
    models: ["gpt-4.1-mini", "gpt-4.1", "gpt-4o-mini"],
  },
  {
    id: "anthropic",
    name: "Anthropic Claude",
    kind: "anthropic",
    baseUrl: "https://api.anthropic.com/v1",
    keyRequired: true,
    local: false,
    defaultModel: "claude-sonnet-4-5",
    models: ["claude-sonnet-4-5", "claude-haiku-4-5"],
  },
  {
    id: "gemini",
    name: "Google Gemini",
    kind: "gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    keyRequired: true,
    local: false,
    defaultModel: "gemini-2.5-flash",
    models: ["gemini-2.5-flash", "gemini-2.5-pro"],
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    kind: "openai",
    baseUrl: "https://openrouter.ai/api/v1",
    keyRequired: true,
    local: false,
    defaultModel: "openai/gpt-4.1-mini",
    models: ["openai/gpt-4.1-mini", "anthropic/claude-sonnet-4.5", "google/gemini-2.5-flash"],
  },
  {
    id: "ollama",
    name: "Ollama lokal",
    kind: "openai",
    baseUrl: "http://127.0.0.1:11434/v1",
    keyRequired: false,
    local: true,
    defaultModel: "llama3.1",
    models: ["llama3.1", "qwen2.5"],
  },
  {
    id: "opencode",
    name: "OpenCode lokal",
    kind: "opencode",
    baseUrl: "http://127.0.0.1:4096",
    keyRequired: false,
    local: true,
    defaultModel: "opencode/beam-free",
    models: ["opencode/beam-free", "opencode/big-pickle", "opencode/glm-5.3-flash-free"],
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
  },
]);

function defaultProfiles() {
  return Object.fromEntries(PROVIDER_DEFS.map((def) => [def.id, { model: def.defaultModel, baseUrl: "" }]));
}

export const DEFAULT_PROVIDER_SETTINGS = Object.freeze({
  provider: "openai",
  model: "gpt-4.1-mini",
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
    syncedAt: Number.isFinite(Number(input.syncedAt)) ? Number(input.syncedAt) : null,
  };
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
  if (normalized.provider === "ollama") return true;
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
  const binderBlocked = normalized.source === "binder" && normalized.binder && normalized.binder.state !== "synced";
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
      ? `Sinkron dari BINDER · ${normalized.binder.agentName || "Agen"} · ${def.name} · ${normalized.model}.`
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
      ? normalized.binder.label || "Provider BINDER belum bisa disinkronkan."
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
    if (!normalized.model || !validProviderModel(def.id, normalized.model)) throw new Error("provider_model_missing");
    if (normalized.source === "binder" && normalized.binder && normalized.binder.state !== "synced")
      throw new Error("provider_binder_not_synced");
    if (def.keyRequired && !this.#key(normalized)) throw new Error("provider_key_missing");
    if (def.id === "custom" && !normalized.baseUrl) throw new Error("provider_base_url_missing");
    return normalized;
  }

  async #ensureLocal(normalized) {
    if (!providerDef(normalized.provider).local || !this.#localManager) return;
    await this.#localManager.ensureReady(normalized.provider, normalized.model);
  }

  async listModels(settings) {
    const normalized = this.#assertReady({
      ...settings,
      model: settings?.model || providerDef(settings?.provider).defaultModel || "model",
    });
    await this.#ensureLocal(normalized);
    const def = providerDef(normalized.provider);
    const root = baseUrl(normalized);
    const key = this.#key(normalized);
    let url;
    let headers = {};
    if (def.kind === "anthropic") {
      url = `${root}/models`;
      headers = { "x-api-key": key, "anthropic-version": "2023-06-01" };
    } else if (def.kind === "gemini") {
      url = `${root}/models`;
      headers = { "x-goog-api-key": key };
    } else if (def.kind === "opencode") {
      url = `${root}/api/model`;
      const password = this.#secrets.opencodeServerPassword;
      if (password) headers = { authorization: `Basic ${Buffer.from(`opencode:${password}`).toString("base64")}` };
    } else {
      url = `${root}/models`;
      if (key) headers = { authorization: `Bearer ${key}` };
    }
    let response;
    try {
      response = await this.#fetch(url, { headers, redirect: "error", signal: AbortSignal.timeout(20000) });
    } catch {
      throw new Error("provider_unreachable");
    }
    const body = await readProviderJson(response);
    const rows = Array.isArray(body)
      ? body
      : Array.isArray(body.data)
        ? body.data
        : Array.isArray(body.models)
          ? body.models
          : Array.isArray(body.items)
            ? body.items
            : [];
    const models = [...new Set(rows.map(modelIdFromRow).filter((model) => validProviderModel(def.id, model)))].slice(
      0,
      300,
    );
    return {
      ok: true,
      provider: def.id,
      models,
      label: models.length ? `${models.length} model ditemukan.` : "Tidak ada model dari provider.",
    };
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
    return { ...result, ok: true, label: `Terhubung ke ${providerDef(result.provider).name} · ${result.model}.` };
  }
}
