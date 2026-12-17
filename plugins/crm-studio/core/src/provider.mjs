// CRM Studio model provider. API keys live only in the sealed secrets
// object owned by the daemon (channel-secrets.json, mode 0600). This
// module never returns a key, never logs a key, and every provider call
// is budget checked before it leaves the device.

export const PROVIDER_DEFS = Object.freeze([
  {
    id: "openai",
    name: "OpenAI",
    kind: "openai",
    baseUrl: "https://api.openai.com/v1",
    keyRequired: true,
    models: ["gpt-4.1-mini", "gpt-4.1", "gpt-4o-mini"],
  },
  {
    id: "anthropic",
    name: "Anthropic Claude",
    kind: "anthropic",
    baseUrl: "https://api.anthropic.com/v1",
    keyRequired: true,
    models: ["claude-sonnet-4-5", "claude-haiku-4-5"],
  },
  {
    id: "gemini",
    name: "Google Gemini",
    kind: "gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    keyRequired: true,
    models: ["gemini-2.5-flash", "gemini-2.5-pro"],
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    kind: "openai",
    baseUrl: "https://openrouter.ai/api/v1",
    keyRequired: true,
    models: ["openai/gpt-4.1-mini", "anthropic/claude-sonnet-4.5", "google/gemini-2.5-flash"],
  },
  {
    id: "ollama",
    name: "Ollama lokal",
    kind: "openai",
    baseUrl: "http://127.0.0.1:11434/v1",
    keyRequired: false,
    models: ["llama3.1", "qwen2.5"],
  },
  { id: "custom", name: "OpenAI-compatible", kind: "openai", baseUrl: "", keyRequired: false, models: [] },
]);

export const DEFAULT_PROVIDER_SETTINGS = Object.freeze({
  provider: "openai",
  model: "gpt-4.1-mini",
  baseUrl: "",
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

function finite(value, fallback, min, max) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback;
}

export function normalizeProviderSettings(input = {}) {
  const merged = { ...DEFAULT_PROVIDER_SETTINGS, ...(input ?? {}) };
  const def = providerDef(String(merged.provider || "openai"));
  const usage = { ...DEFAULT_PROVIDER_SETTINGS.usage, ...(merged.usage ?? {}) };
  return {
    provider: def.id,
    model: String(merged.model || def.models[0] || "")
      .trim()
      .slice(0, 160),
    baseUrl: String(merged.baseUrl || "")
      .trim()
      .replace(/\/+$/, "")
      .slice(0, 500),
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
  return (
    (Number(inputTokens || 0) * normalized.inputPricePerMillionUsd +
      Number(outputTokens || 0) * normalized.outputPricePerMillionUsd) /
    1_000_000
  );
}

export function providerStatus(settings, secrets = {}, nowMs = Date.now()) {
  const normalized = normalizeProviderSettings(settings);
  const def = providerDef(normalized.provider);
  const usage = providerUsage(normalized, nowMs);
  const keySet = Boolean(secrets.providerApiKey);
  const configured = Boolean(
    normalized.model && (!def.keyRequired || keySet) && (def.id !== "custom" || normalized.baseUrl),
  );
  const remainingUsd = Math.max(0, normalized.monthlyBudgetUsd - usage.spentUsd);
  return {
    providers: PROVIDER_DEFS.map(({ id, name, keyRequired, models }) => ({ id, name, keyRequired, models })),
    settings: { ...normalized, usage },
    keySet,
    configured,
    usage,
    remainingUsd,
    label: !normalized.model
      ? "Model belum dipilih."
      : def.keyRequired && !keySet
        ? "API key belum tersimpan."
        : def.id === "custom" && !normalized.baseUrl
          ? "Base URL belum diisi."
          : normalized.monthlyBudgetUsd <= 0 || usage.spentUsd >= normalized.monthlyBudgetUsd
            ? "Batas biaya bulan ini tercapai."
            : `${def.name} · ${normalized.model} aktif.`,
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

export class ModelProvider {
  #fetch;
  #secrets;
  #now;

  constructor(secrets, { fetchImpl, now = () => Date.now() } = {}) {
    this.#secrets = secrets;
    this.#fetch = fetchImpl ?? ((...args) => fetch(...args));
    this.#now = now;
  }

  status(settings) {
    return providerStatus(settings, this.#secrets, this.#now());
  }

  #assertReady(settings) {
    const normalized = normalizeProviderSettings(settings);
    const def = providerDef(normalized.provider);
    if (!normalized.model) throw new Error("provider_model_missing");
    if (def.keyRequired && !this.#secrets.providerApiKey) throw new Error("provider_key_missing");
    if (def.id === "custom" && !normalized.baseUrl) throw new Error("provider_base_url_missing");
    return normalized;
  }

  async listModels(settings) {
    const normalized = this.#assertReady({ ...settings, model: settings?.model || "model" });
    const def = providerDef(normalized.provider);
    const root = baseUrl(normalized);
    let url;
    let headers = {};
    if (def.kind === "anthropic") {
      url = `${root}/models`;
      headers = { "x-api-key": this.#secrets.providerApiKey, "anthropic-version": "2023-06-01" };
    } else if (def.kind === "gemini") {
      url = `${root}/models`;
      headers = { "x-goog-api-key": this.#secrets.providerApiKey };
    } else {
      url = `${root}/models`;
      if (this.#secrets.providerApiKey) headers = { authorization: `Bearer ${this.#secrets.providerApiKey}` };
    }
    let response;
    try {
      response = await this.#fetch(url, { headers, signal: AbortSignal.timeout(20000) });
    } catch {
      throw new Error("provider_unreachable");
    }
    const body = await readProviderJson(response);
    const rows = Array.isArray(body.data) ? body.data : Array.isArray(body.models) ? body.models : [];
    const models = rows
      .map((row) => String(row.id || row.name || "").replace(/^models\//, ""))
      .filter(Boolean)
      .slice(0, 300);
    return {
      ok: true,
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
    if (normalized.monthlyBudgetUsd <= 0 || usage.spentUsd + estimatedCost > normalized.monthlyBudgetUsd)
      throw new Error("provider_budget_exceeded");

    const def = providerDef(normalized.provider);
    const root = baseUrl(normalized);
    let url;
    let headers = { "content-type": "application/json" };
    let payload;
    if (def.kind === "anthropic") {
      url = `${root}/messages`;
      headers = { ...headers, "x-api-key": this.#secrets.providerApiKey, "anthropic-version": "2023-06-01" };
      payload = {
        model: normalized.model,
        max_tokens: outputLimit,
        temperature: normalized.temperature,
        system: String(system || ""),
        messages: [{ role: "user", content: String(prompt || "") }],
      };
    } else if (def.kind === "gemini") {
      url = `${root}/models/${encodeURIComponent(normalized.model)}:generateContent`;
      headers = { ...headers, "x-goog-api-key": this.#secrets.providerApiKey };
      payload = {
        systemInstruction: { parts: [{ text: String(system || "") }] },
        contents: [{ role: "user", parts: [{ text: String(prompt || "") }] }],
        generationConfig: { maxOutputTokens: outputLimit, temperature: normalized.temperature },
      };
    } else {
      url = `${root}/chat/completions`;
      if (this.#secrets.providerApiKey) headers.authorization = `Bearer ${this.#secrets.providerApiKey}`;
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
        signal: AbortSignal.timeout(60000),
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
