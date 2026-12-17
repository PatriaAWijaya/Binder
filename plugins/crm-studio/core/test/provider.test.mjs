// Provider proof: sealed key, model list, test, budget, draft, segment.
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { ModelProvider, providerStatus } from "../src/provider.mjs";
import { CrmRuntime } from "../src/runtime.mjs";

const NOW = Date.UTC(2027, 0, 15, 3, 0, 0);
const KEY = "provider-secret-synthetic";

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

test("OpenAI-compatible list and generate keep key in header only", async () => {
  const calls = [];
  const provider = new ModelProvider(
    { providerApiKey: KEY },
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
  assert.ok(!JSON.stringify(providerStatus(settings, { providerApiKey: KEY }, NOW)).includes(KEY));
});

test("Anthropic and Gemini request and response shapes", async () => {
  const seen = [];
  const provider = new ModelProvider(
    { providerApiKey: KEY },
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
    { providerApiKey: KEY },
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
      { providerApiKey: KEY },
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
  assert.equal(secrets.providerApiKey, KEY);
  assert.equal(runtime.providerStatus().keySet, true);
  assert.ok(!JSON.stringify(runtime.getSettings()).includes(KEY));
  assert.ok(!(await readFile(join(dataDir, "runtime-state.json"), "utf8")).includes(KEY));

  await runtime.setSetting("provider", { apiKey: "" });
  assert.equal(secrets.providerApiKey, KEY, "blank key keeps sealed key");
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
  assert.equal(secrets.providerApiKey, undefined);
  assert.equal(runtime.providerStatus().keySet, false);
});
