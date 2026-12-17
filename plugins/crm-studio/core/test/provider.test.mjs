// Provider proof: sealed key, model list, test, budget, draft, segment.
import assert from "node:assert/strict";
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
  const secrets = {};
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
      const text = prompt.includes("Tujuan:")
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
  assert.equal(healed.model, "claude-sonnet-4-5");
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
    ["anthropic", "claude-sonnet-4-5"],
    ["gemini", "gemini-2.5-flash"],
    ["openrouter", "openai/gpt-4.1-mini"],
    ["ollama", "llama3.1"],
    ["opencode", "opencode/beam-free"],
  ]) {
    await runtime.setSetting("provider", { source: "manual", provider, model: "gpt-4.1-mini" });
    assert.equal(runtime.providerSettings().provider, provider);
    assert.equal(runtime.providerSettings().model, model, `${provider} default replaces stale OpenAI model`);
  }
  await runtime.setSetting("provider", {
    source: "manual",
    provider: "anthropic",
    model: "claude-haiku-4-5",
    apiKey: "anthropic-key",
  });
  await runtime.setSetting("provider", {
    source: "manual",
    provider: "openai",
    model: "gpt-4.1",
    apiKey: "openai-key",
  });
  assert.equal(secrets.providerApiKeys.anthropic, "anthropic-key");
  assert.equal(secrets.providerApiKeys.openai, "openai-key");
  await runtime.setSetting("provider", { source: "manual", provider: "anthropic" });
  assert.equal(runtime.providerSettings().model, "claude-haiku-4-5", "saved profile returns");
  assert.equal(runtime.providerStatus().keySet, true);
  await runtime.setSetting("provider", { source: "manual", provider: "anthropic", deleteApiKey: true });
  assert.equal(secrets.providerApiKeys.anthropic, undefined);
  assert.equal(secrets.providerApiKeys.openai, "openai-key", "delete only selected provider key");
});

test("legacy single key migrates only to saved provider", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "crm-provider-legacy-"));
  const secrets = { providerApiKey: "legacy-key" };
  const runtime = await CrmRuntime.load(dataDir, { now: () => NOW, secrets });
  await runtime.setSetting("provider", { source: "manual", provider: "anthropic", model: "claude-sonnet-4-5" });
  // Load happened while saved provider was OpenAI, so the legacy key is
  // OpenAI's and is never lent to Anthropic.
  assert.equal(secrets.providerApiKey, undefined);
  assert.equal(secrets.providerApiKeys.openai, "legacy-key");
  assert.equal(runtime.providerStatus().keySet, false);
});

test("BINDER sync sets pair and sealed key, manual save can take over", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "crm-provider-binder-"));
  const secrets = { providerApiKeys: { openai: "manual-openai" }, providerKeySources: { openai: "manual" } };
  const runtime = await CrmRuntime.load(dataDir, { now: () => NOW, secrets });
  const synced = await runtime.syncBinderProvider({
    state: "synced",
    agentId: "agent-1",
    agentName: "Agen Satu",
    binderProvider: "claude",
    binderModel: "claude-sonnet-4-5",
    provider: "anthropic",
    model: "claude-sonnet-4-5",
    apiKey: "binder-anthropic",
  });
  assert.equal(synced.ok, true);
  assert.equal(runtime.providerSettings().source, "binder");
  assert.equal(runtime.providerSettings().provider, "anthropic");
  assert.equal(runtime.providerSettings().model, "claude-sonnet-4-5");
  assert.equal(secrets.providerApiKeys.anthropic, "binder-anthropic");
  assert.equal(secrets.providerKeySources.anthropic, "binder");
  assert.equal(secrets.providerApiKeys.openai, "manual-openai");
  assert.ok(!JSON.stringify(runtime.providerStatus()).includes("binder-anthropic"));
  assert.ok(!JSON.stringify(runtime.data.audit).includes("binder-anthropic"));

  // A save without manual source cannot silently override BINDER sync.
  await runtime.setSetting("provider", { provider: "openai", model: "gpt-4.1-mini", monthlyBudgetUsd: 12 });
  assert.equal(runtime.providerSettings().provider, "anthropic");
  assert.equal(runtime.providerSettings().monthlyBudgetUsd, 12);

  const oauth = await runtime.syncBinderProvider({
    state: "oauth_only",
    agentId: "agent-2",
    agentName: "Agen Dua",
    binderProvider: "codex",
    binderModel: "gpt-5",
    provider: "openai",
    model: "gpt-5",
    label: "Provider BINDER memakai login akun.",
  });
  assert.equal(oauth.ok, false);
  assert.equal(runtime.providerStatus().configured, false);
  assert.equal(secrets.providerApiKeys.openai, "manual-openai", "manual key survives oauth sync");

  await runtime.setSetting("provider", { source: "manual", provider: "openai", model: "gpt-4.1-mini" });
  assert.equal(runtime.providerSettings().source, "manual");
  assert.equal(runtime.providerStatus().configured, true);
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
