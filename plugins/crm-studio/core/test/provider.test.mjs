// Provider proof: sealed key, model list, test, budget, draft, segment.
import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { ModelProvider, normalizeProviderSettings, providerStatus, validProviderModel } from "../src/provider.mjs";
import { CrmRuntime } from "../src/runtime.mjs";

const NOW = Date.UTC(2027, 0, 15, 3, 0, 0);
const KEY = "provider-secret-synthetic";

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

test("OpenAI-compatible list and generate keep key in header only", async () => {
  const calls = [];
  const provider = new ModelProvider(
    { providerApiKeys: { custom: KEY, anthropic: KEY, gemini: KEY, openai: KEY } },
    {
      now: () => NOW,
      fetchImpl: async (url, init = {}) => {
        calls.push({ url, init });
        if (url.endsWith("/models")) return jsonResponse({ data: [{ id: "model-a" }, { id: "model-b" }] });
        return jsonResponse({
          choices: [{ message: { content: "Halo dari model" } }],
          usage: { prompt_tokens: 100, completion_tokens: 20 },
        });
      },
    },
  );
  const settings = {
    provider: "custom",
    model: "model-a",
    baseUrl: "https://provider.example/v1",
    monthlyBudgetUsd: 10,
    inputPricePerMillionUsd: 1,
    outputPricePerMillionUsd: 2,
  };
  const listed = await provider.listModels(settings);
  assert.deepEqual(listed.models, ["model-a", "model-b"]);
  const generated = await provider.generate(settings, { system: "Singkat", prompt: "Halo", purpose: "test" });
  assert.equal(generated.text, "Halo dari model");
  assert.equal(generated.costUsd, 0.00014);
  assert.equal(generated.usage.calls, 1);
  assert.equal(calls[0].init.headers.authorization, `Bearer ${KEY}`);
  assert.equal(calls[1].init.headers.authorization, `Bearer ${KEY}`);
  assert.ok(!JSON.stringify(generated).includes(KEY));
  assert.ok(
    !JSON.stringify(
      providerStatus(settings, { providerApiKeys: { custom: KEY, anthropic: KEY, gemini: KEY, openai: KEY } }, NOW),
    ).includes(KEY),
  );
});

test("Anthropic and Gemini request and response shapes", async () => {
  const seen = [];
  const provider = new ModelProvider(
    { providerApiKeys: { custom: KEY, anthropic: KEY, gemini: KEY, openai: KEY } },
    {
      now: () => NOW,
      fetchImpl: async (url, init = {}) => {
        seen.push({ url, init });
        if (url.includes("anthropic")) {
          return jsonResponse({
            content: [{ type: "text", text: "Claude OK" }],
            usage: { input_tokens: 10, output_tokens: 3 },
          });
        }
        return jsonResponse({
          candidates: [{ content: { parts: [{ text: "Gemini OK" }] } }],
          usageMetadata: { promptTokenCount: 11, candidatesTokenCount: 4 },
        });
      },
    },
  );
  const claude = await provider.generate(
    { provider: "anthropic", model: "claude-test", monthlyBudgetUsd: 10 },
    { system: "S", prompt: "P" },
  );
  const gemini = await provider.generate(
    { provider: "gemini", model: "gemini-test", monthlyBudgetUsd: 10 },
    { system: "S", prompt: "P" },
  );
  assert.equal(claude.text, "Claude OK");
  assert.equal(gemini.text, "Gemini OK");
  assert.equal(seen[0].init.headers["x-api-key"], KEY);
  assert.equal(seen[1].init.headers["x-goog-api-key"], KEY);
});

test("budget and provider errors stop plainly", async () => {
  let calls = 0;
  const blocked = new ModelProvider(
    { providerApiKeys: { custom: KEY, anthropic: KEY, gemini: KEY, openai: KEY } },
    {
      now: () => NOW,
      fetchImpl: async () => {
        calls += 1;
        return jsonResponse({});
      },
    },
  );
  await assert.rejects(
    blocked.generate(
      {
        provider: "openai",
        model: "gpt-test",
        monthlyBudgetUsd: 0.000001,
        inputPricePerMillionUsd: 100,
        outputPricePerMillionUsd: 100,
      },
      { system: "S", prompt: "P" },
    ),
    /provider_budget_exceeded/,
  );
  assert.equal(calls, 0);

  for (const [status, code] of [
    [401, "provider_key_rejected"],
    [404, "provider_model_not_found"],
    [429, "provider_rate_limited"],
    [500, "provider_unreachable"],
  ]) {
    const provider = new ModelProvider(
      { providerApiKeys: { custom: KEY, anthropic: KEY, gemini: KEY, openai: KEY } },
      { now: () => NOW, fetchImpl: async () => jsonResponse({ error: KEY }, status) },
    );
    await assert.rejects(
      provider.generate({ provider: "openai", model: "gpt-test", monthlyBudgetUsd: 10 }, { system: "S", prompt: "P" }),
      new RegExp(code),
    );
  }
});

test("runtime provider draft segment campaign and sealed key", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "crm-provider-"));
  const secrets = { telegramBotToken: "synthetic-telegram-token" };
  const calls = [];
  const runtime = await CrmRuntime.load(dataDir, {
    now: () => NOW,
    secrets,
    fetchImpl: async (url, init = {}) => {
      calls.push({ url, init });
      if (url.endsWith("/models")) return jsonResponse({ data: [{ id: "model-a" }] });
      const body = JSON.parse(init.body);
      const prompt = body.messages?.[1]?.content ?? "";
      const leadId = prompt.match(/[0-9a-f]{8}-[0-9a-f-]{27,}/)?.[0];
      const text = prompt.includes("Brief campaign dari user")
        ? prompt.includes("satu varian pengganti")
          ? JSON.stringify({
              text: "Halo {name}, varian pengganti hasil brief.",
            })
          : JSON.stringify({
              variants: Array.from({ length: Number(prompt.match(/tepat (\d+) varian/)?.[1] || 5) }, (_, i) => ({
                text: `Halo {name}, varian ${i + 1} hasil brief.`,
              })),
            })
        : prompt.includes("Tujuan:")
          ? JSON.stringify({ name: "Segmen AI Audit", leadIds: [leadId, "id-karangan"] })
          : prompt.includes("Campaign:")
            ? "Halo, ada penawaran untuk usaha Anda."
            : prompt.includes("Percakapan terakhir")
              ? "Terima kasih, kami bantu tindak lanjuti."
              : "OK";
      return jsonResponse({
        choices: [{ message: { content: text } }],
        usage: { prompt_tokens: 50, completion_tokens: 10 },
      });
    },
  });

  await runtime.setSetting("provider", {
    provider: "custom",
    model: "model-a",
    baseUrl: "https://provider.example/v1",
    apiKey: KEY,
    monthlyBudgetUsd: 10,
    inputPricePerMillionUsd: 1,
    outputPricePerMillionUsd: 2,
  });
  assert.equal(secrets.providerApiKeys.custom, KEY);
  assert.equal(runtime.providerStatus().keySet, true);
  assert.ok(!JSON.stringify(runtime.getSettings()).includes(KEY));
  assert.ok(!(await readFile(join(dataDir, "runtime-state.json"), "utf8")).includes(KEY));

  await runtime.setSetting("provider", { apiKey: "" });
  assert.equal(secrets.providerApiKeys.custom, KEY, "blank key keeps sealed key");
  const models = await runtime.listProviderModels();
  assert.deepEqual(models.models, ["model-a"]);
  const tested = await runtime.testProvider();
  assert.equal(tested.ok, true);
  assert.match(tested.label, /Terhubung/);

  const lead = await runtime.addLead({
    name: "Resto Provider",
    phone: "081200001111",
    email: "provider@example.com",
    city: "Surabaya",
    category: "restoran",
  });
  const segment = await runtime.aiSegmentLeads("restoran Surabaya siap dihubungi");
  assert.equal(segment.segment.name, "Segmen AI Audit");
  assert.deepEqual(segment.segment.leadIds, [lead.id]);

  const draft = await runtime.draftFollowup(lead.id, null);
  assert.equal(draft.text, "Terima kasih, kami bantu tindak lanjuti.");
  assert.equal(draft.provider, "custom");
  assert.equal(draft.model, "model-a");

  for (const count of [1, 3, 5]) {
    const byCount = await runtime.generateCampaignVariants({
      brief: "Ajak resto mencoba konsultasi brand.",
      count,
    });
    assert.equal(byCount.variantCount, count);
    assert.equal(byCount.variants.length, count);
  }
  const generated = await runtime.generateCampaignVariants({
    brief: "Ajak resto mencoba konsultasi brand.",
  });
  assert.equal(generated.variantCount, 5);
  assert.equal(generated.variants.length, 5);
  assert.deepEqual(
    generated.variants.map((variant) => variant.label),
    ["Varian 1", "Varian 2", "Varian 3", "Varian 4", "Varian 5"],
  );
  const regenerated = await runtime.generateCampaignVariants({
    brief: "Ajak resto mencoba konsultasi brand.",
    regenerateIndex: 1,
    currentVariants: generated.variants,
  });
  generated.variants[1] = regenerated.variants[0];
  generated.variants[0] = {
    ...generated.variants[0],
    text: "Halo {name}, hasil edit user.",
    edited: true,
  };
  const aiPayload = {
    name: "Campaign Varian AI",
    segmentId: segment.segment.id,
    channel: "telegram-1",
    link: "https://example.com",
    media: { filename: "promo.png", mimetype: "image/png", dataBase64: "" },
    followSteps: [
      { type: "wait", waitDays: 2 },
      { type: "task", taskTitle: "Telepon manual" },
    ],
    message: {
      mode: "ai",
      brief: "Ajak resto mencoba konsultasi brand.",
      variants: generated.variants,
      variantCount: 5,
      selectedVariantIds: ["varian-1", "varian-2"],
    },
  };
  const trimmedPreview = runtime.previewCampaign({
    ...aiPayload,
    message: { ...aiPayload.message, variantCount: 3, selectedVariantIds: ["varian-1", "varian-4", "varian-5"] },
  });
  assert.equal(trimmedPreview.valid, true, trimmedPreview.errors);
  assert.deepEqual(
    trimmedPreview.variants.map((variant) => variant.id),
    ["varian-1"],
  );
  const preview = runtime.previewCampaign(aiPayload);
  assert.equal(preview.valid, true, preview.errors);
  assert.equal(preview.variants.length, 2);
  assert.match(preview.sampleRecipient.contact, /•••/);
  assert.ok(!JSON.stringify(preview).includes(lead.phone));
  await assert.rejects(runtime.createCampaign(aiPayload), /campaign_preview_required/);
  const aiCampaign = await runtime.createCampaign({
    ...aiPayload,
    previewHash: preview.hash,
  });
  assert.equal(aiCampaign.message.mode, "ai");
  assert.equal(aiCampaign.preview.hash, preview.hash);
  const aiRun = await runtime.runCampaign(aiCampaign.id);
  assert.equal(aiRun.drafted, 1);
  assert.equal(aiRun.queued, 0);
  assert.equal(runtime.data.outbox.filter((item) => item.campaignId === aiCampaign.id).length, 0);
  assert.ok(runtime.data.audit.some((row) => row.event === "campaign_created" && row.previewHash === preview.hash));

  const campaign = await runtime.createCampaign({
    name: "Campaign AI",
    segmentId: segment.segment.id,
    channel: "whatsapp",
    template: "",
  });
  await runtime.runCampaign(campaign.id);
  const campaignDraft = runtime.data.drafts.find((item) => item.campaignId === campaign.id);
  assert.equal(campaignDraft.text, "Halo, ada penawaran untuk usaha Anda.");
  assert.ok(runtime.providerStatus().usage.calls >= 4);
  assert.ok(!JSON.stringify(runtime.data.audit).includes(KEY));
  assert.ok(calls.every((call) => call.init.headers?.authorization === `Bearer ${KEY}` || !call.init.headers));

  await runtime.setSetting("provider", { deleteApiKey: true });
  assert.equal(secrets.providerApiKeys.custom, undefined);
  assert.equal(runtime.providerStatus().keySet, false);
});

test("provider switch never keeps another provider model", async () => {
  const healed = normalizeProviderSettings({ provider: "anthropic", model: "gpt-4.1-mini" });
  assert.equal(healed.model, "claude-sonnet-5-5");
  assert.equal(validProviderModel("anthropic", "gpt-4.1-mini"), false);
  assert.equal(validProviderModel("openai", "claude-sonnet-4-5"), false);
  assert.equal(validProviderModel("gemini", "gemini-2.5-pro"), true);
  assert.equal(validProviderModel("openrouter", "anthropic/claude-sonnet-4.5"), true);
  assert.equal(validProviderModel("ollama", "qwen2.5:7b"), true);
  assert.equal(validProviderModel("opencode", "opencode/beam-free"), true);

  const dataDir = await mkdtemp(join(tmpdir(), "crm-provider-switch-"));
  const secrets = {};
  const runtime = await CrmRuntime.load(dataDir, { now: () => NOW, secrets });
  for (const [provider, model] of [
    ["openai", "gpt-4.1-mini"],
    ["anthropic", "claude-sonnet-5-5"],
    ["gemini", "gemini-3.8-flash"],
    ["openrouter", "openai/gpt-6-luna"],
    ["ollama", "qwen3:4b"],
    ["opencode", "opencode/big-pickle"],
  ]) {
    await runtime.setSetting("provider", { source: "manual", provider, model: "gpt-4.1-mini" });
    assert.equal(runtime.providerSettings().provider, provider);
    assert.equal(runtime.providerSettings().model, model, `${provider} default replaces stale OpenAI model`);
  }
  await runtime.setSetting("provider", {
    source: "manual",
    provider: "anthropic",
    model: "claude-haiku-5-5",
    apiKey: "anthropic-key",
  });
  await runtime.setSetting("provider", {
    source: "manual",
    provider: "openai",
    model: "gpt-6.1-terra",
    apiKey: "openai-key",
  });
  assert.equal(secrets.providerApiKeys.anthropic, "anthropic-key");
  assert.equal(secrets.providerApiKeys.openai, "openai-key");
  await runtime.setSetting("provider", { source: "manual", provider: "anthropic" });
  assert.equal(runtime.providerSettings().model, "claude-haiku-5-5", "saved profile returns");
  assert.equal(runtime.providerStatus().keySet, true);
  await runtime.setSetting("provider", { source: "manual", provider: "anthropic", deleteApiKey: true });
  assert.equal(secrets.providerApiKeys.anthropic, undefined);
  assert.equal(secrets.providerApiKeys.openai, "openai-key", "delete only selected provider key");
});

test("legacy single key migrates only to saved provider", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "crm-provider-legacy-"));
  const secrets = { providerApiKey: "legacy-key" };
  const runtime = await CrmRuntime.load(dataDir, { now: () => NOW, secrets });
  await runtime.setSetting("provider", { source: "manual", provider: "anthropic", model: "claude-sonnet-5-5" });
  // Load happened while saved provider was OpenAI, so the legacy key is
  // OpenAI's and is never lent to Anthropic.
  assert.equal(secrets.providerApiKey, undefined);
  assert.equal(secrets.providerApiKeys.openai, "legacy-key");
  assert.equal(runtime.providerStatus().keySet, false);
});

test("BINDER OAuth agent broker syncs model and generates without a key", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "crm-provider-binder-"));
  const brokerToken = "broker-secret-synthetic";
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, init });
    if (url.includes("/v1/challenge")) {
      const nonce = new URL(url).searchParams.get("nonce");
      return jsonResponse({ proof: createHmac("sha256", brokerToken).update(`challenge:${nonce}`).digest("hex") });
    }
    const body = JSON.parse(init.body);
    const expected = createHmac("sha256", brokerToken)
      .update(
        `${init.headers["x-crm-timestamp"]}.${init.headers["x-crm-nonce"]}.${createHash("sha256").update(init.body).digest("hex")}`,
      )
      .digest("hex");
    assert.equal(init.headers["x-crm-signature"], expected);
    assert.equal(body.agentId, "agent-2");
    return jsonResponse({
      text: body.purpose === "models" ? "OK" : "OK dari agen BINDER",
      provider: "codex",
      model: "gpt-5",
      agentId: "agent-2",
      agentName: "Agen Dua",
    });
  };
  const secrets = { providerApiKeys: { openai: "manual-openai" }, providerKeySources: { openai: "manual" } };
  const runtime = await CrmRuntime.load(dataDir, { now: () => NOW, secrets, fetchImpl });
  const synced = await runtime.syncBinderProvider({
    state: "oauth_only",
    agentId: "agent-2",
    agentName: "Agen Dua",
    binderProvider: "codex",
    binderModel: "gpt-5",
    provider: "openai",
    model: "gpt-5",
    brokerUrl: "http://127.0.0.1:45678",
    brokerToken,
  });
  assert.equal(synced.ok, true);
  assert.equal(runtime.providerSettings().source, "binder");
  assert.equal(runtime.providerSettings().provider, "binder");
  assert.equal(runtime.providerSettings().model, "gpt-5");
  assert.equal(runtime.providerStatus().configured, true);
  assert.equal(secrets.binderBrokerToken, brokerToken);
  assert.equal(secrets.providerApiKeys.openai, "manual-openai");
  assert.ok(!JSON.stringify(runtime.providerStatus()).includes(brokerToken));
  assert.ok(!JSON.stringify(runtime.data.audit).includes(brokerToken));
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(runtime.providerStatus().catalog.source, "binder", "sync refreshes stale BINDER catalogue");
  assert.deepEqual(runtime.providerStatus().catalog.models, ["gpt-5"]);
  await runtime.setSetting("provider", {
    source: "binder",
    provider: "openai",
    model: "gpt-4.1-mini",
    monthlyBudgetUsd: 12,
    temperature: 0.4,
  });
  assert.equal(runtime.providerSettings().provider, "binder");
  assert.equal(runtime.providerSettings().monthlyBudgetUsd, 12);
  const models = await runtime.listProviderModels();
  assert.deepEqual(models.models, ["gpt-5"]);
  const tested = await runtime.testProvider();
  assert.equal(tested.ok, true);
  assert.match(tested.label, /agen BINDER/);
  const generated = await runtime.providerGenerate("draft", "Singkat", "Halo");
  assert.equal(generated.text, "OK dari agen BINDER");
  assert.equal(calls.filter((call) => call.url.endsWith("/v1/generate")).length, 4);
  const inactive = await runtime.syncBinderProvider({
    state: "inactive",
    agentId: "",
    agentName: "",
    binderProvider: "",
    binderModel: "",
  });
  assert.equal(inactive.ok, false);
  assert.equal(runtime.providerStatus().configured, false);
  assert.equal(secrets.binderBrokerToken, undefined);
  await assert.rejects(() => runtime.testProvider(), /provider_binder_agent_missing/);
  await runtime.setSetting("provider", { source: "manual", provider: "openai", model: "gpt-4.1-mini" });
  assert.equal(runtime.providerSettings().source, "manual");
  assert.equal(runtime.providerStatus().configured, true);
});

test("choosing Sinkron dari BINDER without a sync rejects plain and keeps manual state", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "crm-provider-binder-choice-"));
  const secrets = {};
  const runtime = await CrmRuntime.load(dataDir, { now: () => NOW, secrets });
  await runtime.setSetting("provider", { source: "manual", provider: "opencode", model: "opencode/beam-free" });
  await assert.rejects(
    () => runtime.setSetting("provider", { source: "binder", provider: "opencode", model: "opencode/beam-free" }),
    /provider_binder_not_synced/,
  );
  assert.equal(runtime.providerSettings().source, "manual");
  assert.equal(runtime.providerSettings().provider, "opencode");
  assert.equal(runtime.providerSettings().model, "opencode/beam-free");
});

test("BINDER broker diagnostic codes map to plain provider errors", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "crm-provider-binder-errors-"));
  const brokerToken = "broker-secret-synthetic";
  let brokerError = "usage_limit";
  const fetchImpl = async (url, init = {}) => {
    if (url.includes("/v1/challenge")) {
      const nonce = new URL(url).searchParams.get("nonce");
      return jsonResponse({ proof: createHmac("sha256", brokerToken).update(`challenge:${nonce}`).digest("hex") });
    }
    const body = JSON.parse(init.body);
    if (body.purpose === "models")
      return jsonResponse({ provider: "muse", model: "muse-spark-1.3", models: [{ id: "muse-spark-1.3" }] });
    return jsonResponse({ error: brokerError, detail: "raw provider detail must not surface" }, 502);
  };
  const runtime = await CrmRuntime.load(dataDir, { now: () => NOW, secrets: {}, fetchImpl });
  await runtime.syncBinderProvider({
    state: "synced",
    agentId: "agent-muse",
    agentName: "Edison",
    binderProvider: "muse",
    binderModel: "muse-spark-1.3",
    brokerUrl: "http://127.0.0.1:45678",
    brokerToken,
  });
  await new Promise((resolve) => setTimeout(resolve, 10));
  for (const [code, expected] of [
    ["usage_limit", /provider_binder_usage_limit/],
    ["model_unavailable", /provider_binder_model_unavailable/],
    ["provider_unavailable", /provider_binder_provider_unavailable/],
    ["generation_failed", /provider_binder_generation_failed/],
    ["busy", /provider_binder_busy/],
    ["agent_missing", /provider_binder_agent_missing/],
  ]) {
    brokerError = code;
    await assert.rejects(() => runtime.testProvider(), expected);
  }
});

test("provider hardening rejects flag models and unsafe base urls", () => {
  assert.equal(validProviderModel("ollama", "--help"), false);
  assert.equal(validProviderModel("ollama", "x;y"), false);
  assert.equal(validProviderModel("opencode", "opencode/beam-free"), true);
  const unsafe = normalizeProviderSettings({ provider: "custom", model: "m", baseUrl: "http://example.com/v1" });
  assert.equal(unsafe.baseUrl, "");
  const local = normalizeProviderSettings({ provider: "ollama", model: "llama3.1", baseUrl: "https://example.com/v1" });
  assert.equal(local.baseUrl, "");
  const proxy = normalizeProviderSettings({
    provider: "openai",
    model: "gpt-4.1-mini",
    baseUrl: "https://proxy.example/v1",
  });
  assert.equal(proxy.baseUrl, "https://proxy.example/v1");
});

test("model catalog live fallback pagination filters local and startup update detection", async () => {
  const calls = [];
  const provider = new ModelProvider(
    { providerApiKeys: { openai: KEY, anthropic: KEY, gemini: KEY, openrouter: KEY } },
    {
      now: () => NOW,
      localManager: {
        status: async () => ({
          ollama: { running: true, models: ["llama3.1:latest", "custom-local:latest"] },
          opencode: { running: true, models: ["opencode/big-pickle", "lab/model-a"] },
        }),
      },
      fetchImpl: async (url, init = {}) => {
        calls.push({ url: String(url), init });
        const href = String(url);
        if (href.includes("api.openai.com"))
          return jsonResponse({ data: [{ id: "gpt-6-luna" }, { id: "text-embedding-3-large" }, { id: "gpt-5" }] });
        if (href.includes("api.anthropic.com")) {
          return href.includes("after_id=claude-sonnet-5-5")
            ? jsonResponse({
                data: [{ id: "claude-haiku-5-5", display_name: "Claude Haiku 5.5" }],
                has_more: false,
                last_id: "claude-haiku-5-5",
              })
            : jsonResponse({ data: [{ id: "claude-sonnet-5-5" }], has_more: true, last_id: "claude-sonnet-5-5" });
        }
        if (href.includes("generativelanguage.googleapis.com")) {
          return href.includes("pageToken=next")
            ? jsonResponse({
                models: [{ name: "models/gemini-4-hydrogen", supportedGenerationMethods: ["generateContent"] }],
              })
            : jsonResponse({
                models: [
                  { name: "models/gemini-3.8-flash", supportedGenerationMethods: ["generateContent"] },
                  { name: "models/gemini-embedding", supportedGenerationMethods: ["embedContent"] },
                ],
                nextPageToken: "next",
              });
        }
        if (href.endsWith("/models/user"))
          return jsonResponse({
            data: [
              { id: "openai/gpt-6-luna", architecture: { output_modalities: ["text"] } },
              { id: "vendor/image", architecture: { output_modalities: ["image"] } },
            ],
          });
        if (href.includes("openrouter.ai"))
          return jsonResponse({
            data: [{ id: "anthropic/claude-sonnet-5.5", architecture: { output_modalities: ["text"] } }],
          });
        throw new Error("offline");
      },
    },
  );
  const openai = await provider.listModels({ provider: "openai", model: "gpt-6-luna" });
  assert.deepEqual(openai.models, ["gpt-6-luna", "gpt-5"]);
  assert.equal(openai.hiddenCount, 1);
  assert.deepEqual(openai.deprecatedModels, ["gpt-5"]);
  const anthropic = await provider.listModels({ provider: "anthropic", model: "claude-sonnet-5-5" });
  assert.deepEqual(anthropic.models, ["claude-sonnet-5-5", "claude-haiku-5-5"]);
  const gemini = await provider.listModels({ provider: "gemini", model: "gemini-3.8-flash" });
  assert.deepEqual(gemini.models, ["gemini-3.8-flash", "gemini-4-hydrogen"]);
  assert.equal(gemini.hiddenCount, 1);
  const openrouter = await provider.listModels({ provider: "openrouter", model: "openai/gpt-6-luna" });
  assert.equal(openrouter.source, "live_account");
  assert.deepEqual(openrouter.models, ["openai/gpt-6-luna"]);
  const ollama = await provider.listModels({ provider: "ollama", model: "qwen3:4b" });
  assert.ok(ollama.installedModels.includes("custom-local:latest"));
  assert.ok(ollama.pullableModels.includes("qwen3:4b"));
  assert.equal(ollama.entries.find((entry) => entry.id === "qwen3:4b").state, "needs_pull");
  const opencode = await provider.listModels({ provider: "opencode", model: "opencode/big-pickle" });
  assert.ok(opencode.installedModels.includes("lab/model-a"));
  assert.ok(opencode.pullableModels.includes("opencode/deepseek-v4.1-flash-free"));

  const noKey = new ModelProvider(
    {},
    {
      now: () => NOW,
      fetchImpl: async (url) => {
        assert.ok(String(url).includes("openrouter.ai"), "only OpenRouter public catalog is fetched without a key");
        return jsonResponse({ data: [{ id: "openai/gpt-6-luna", architecture: { output_modalities: ["text"] } }] });
      },
    },
  );
  for (const [providerId, model] of [
    ["openai", "gpt-6-luna"],
    ["anthropic", "claude-sonnet-5-5"],
    ["gemini", "gemini-3.8-flash"],
  ]) {
    const fallback = await noKey.listModels({ provider: providerId, model });
    assert.equal(fallback.status, "fallback_no_credentials");
    assert.equal(fallback.verifiedAt, "2026-12-17");
    assert.ok(fallback.models.length >= 10);
  }
  const publicCatalog = await noKey.listModels({ provider: "openrouter", model: "openai/gpt-6-luna" });
  assert.equal(publicCatalog.source, "live_public");
  const custom = await noKey.listModels({ provider: "custom", model: "my-model" });
  assert.equal(custom.status, "unavailable");
  assert.match(custom.label, /model kustom/);

  const offline = new ModelProvider(
    { providerApiKeys: { openai: KEY } },
    {
      now: () => NOW,
      fetchImpl: async () => {
        throw new Error("offline");
      },
    },
  );
  const offlineCatalog = await offline.listModels({ provider: "openai", model: "gpt-6-luna" });
  assert.equal(offlineCatalog.status, "fallback_error");
  assert.ok(offlineCatalog.models.includes("gpt-6-luna"));
  assert.match(offlineCatalog.label, /tidak diganti/);
  assert.ok(calls.every((call) => !call.url.includes(KEY)));
});

test("startup catalog check caches every provider and never replaces active model", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "crm-provider-catalog-"));
  let openaiModels = ["gpt-6-luna", "gpt-5"];
  const runtime = await CrmRuntime.load(dataDir, {
    now: () => NOW,
    secrets: { providerApiKeys: { openai: KEY } },
    autoCheckProviderCatalogs: true,
    localManager: {
      status: async () => ({ ollama: { running: false, models: [] }, opencode: { running: false, models: [] } }),
    },
    fetchImpl: async (url) => {
      const href = String(url);
      if (href.includes("api.openai.com")) return jsonResponse({ data: openaiModels.map((id) => ({ id })) });
      if (href.includes("openrouter.ai"))
        return jsonResponse({ data: [{ id: "openai/gpt-6-luna", architecture: { output_modalities: ["text"] } }] });
      throw new Error("offline");
    },
  });
  await runtime.setSetting("provider", { source: "manual", provider: "openai", model: "gpt-5" });
  const first = await runtime.refreshProviderCatalogs({ force: true, reason: "startup" });
  assert.equal(first.state, "done");
  assert.equal(first.results.length, 8);
  assert.equal(runtime.providerSettings().model, "gpt-5", "deprecated active model is kept");
  assert.equal(runtime.providerStatus().catalog.selectedDeprecated, true);
  assert.equal(
    runtime.providerStatus().providers.find((row) => row.id === "anthropic").catalog.status,
    "fallback_no_credentials",
  );
  assert.equal(runtime.providerStatus().providers.find((row) => row.id === "ollama").catalog.source, "pull_catalog");
  openaiModels = ["gpt-6-luna", "gpt-6.1-terra"];
  const second = await runtime.listProviderModels({ provider: "openai" });
  assert.deepEqual(second.newModels, ["gpt-6.1-terra"]);
  assert.deepEqual(second.missingModels, ["gpt-5"]);
  assert.equal(second.selectedMissing, true);
  assert.equal(runtime.providerSettings().model, "gpt-5", "missing active model is kept");
  assert.ok(!JSON.stringify(runtime.data.settings.providerCatalogs).includes(KEY));
});
