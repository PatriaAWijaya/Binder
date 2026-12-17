// CRM Studio BINDER provider sync proof: first CRM-enabled agent wins,
// provider and model map to the CRM catalogue, exportable keys travel only
// main to loopback daemon admin route, OAuth-only stays plain, expired
// entitlement sends no key, and an Agent toggle changes the sync at once.
// Synthetic agents, keys, and daemon only. No secret is printed.
// Run: `bun scripts/crm-provider-sync-e2e.ts`

import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Effect } from "effect";
import { CrmAgentAccessStore } from "../src/main/crm-agent-access-store";
import { binderProviderSyncPayload, mapBinderAgentProvider } from "../src/main/crm-provider-sync";
import { CrmStudioConnection } from "../src/main/crm-studio-connection";

let passed = 0;
const check = (name: string, condition: boolean) => {
  assert.ok(condition, name);
  passed += 1;
  process.stdout.write(`ok ${passed} - ${name}\n`);
};

const credentials = {
  get: (provider: string) =>
    ({ claude: "claude-key-synthetic", openrouter: "openrouter-key-synthetic" })[provider] ?? null,
  accountKey: () => null,
};

const claude = mapBinderAgentProvider(
  { id: "a1", name: "Satu", provider: "claude", model: "claude-sonnet-4-5" },
  credentials,
);
check("Claude maps to Anthropic with key", claude.provider === "anthropic" && claude.apiKey === "claude-key-synthetic");

const codexOauth = mapBinderAgentProvider({ id: "a2", name: "Dua", provider: "codex", model: "gpt-5" }, credentials);
check("Codex OAuth does not fake a key", codexOauth.state === "oauth_only" && !codexOauth.apiKey);

const openrouter = mapBinderAgentProvider(
  { id: "a3", name: "Tiga", provider: "openrouter", model: "anthropic/claude-sonnet-4.5" },
  credentials,
);
check(
  "OpenRouter pair stays provider/model",
  openrouter.provider === "openrouter" && Boolean(openrouter.model?.includes("/")),
);

const opencode = mapBinderAgentProvider(
  { id: "a4", name: "Empat", provider: "opencode", model: "opencode/beam-free" },
  credentials,
);
check(
  "OpenCode local needs no key",
  opencode.state === "synced" && opencode.provider === "opencode" && !opencode.apiKey,
);

const custom = mapBinderAgentProvider(
  { id: "a5", name: "Lima", provider: "opencode", model: "lab/model-a" },
  credentials,
  [
    {
      id: "lab",
      name: "Lab",
      baseUrl: "https://lab.example/v1",
      apiKey: "lab-key-synthetic",
      models: [{ id: "model-a", name: "Model A" }],
      headers: [],
    },
  ],
);
check(
  "Custom endpoint maps base URL model and key",
  custom.provider === "custom" && custom.model === "model-a" && custom.baseUrl === "https://lab.example/v1",
);

const rows = [
  {
    agentId: "hidden",
    name: "Hidden",
    provider: "claude",
    model: "claude-sonnet-4-5",
    status: "hidden" as const,
    enabled: true,
  },
  { agentId: "a2", name: "Dua", provider: "codex", model: "gpt-5", status: "idle" as const, enabled: true },
  {
    agentId: "a1",
    name: "Satu",
    provider: "claude",
    model: "claude-sonnet-4-5",
    status: "idle" as const,
    enabled: true,
  },
];
const agents = rows.map((row) => ({
  id: row.agentId,
  name: row.name,
  provider: row.provider,
  model: row.model,
}));
const selected = binderProviderSyncPayload(rows, agents, credentials);
check("First enabled visible agent is selected", selected.agentId === "a2" && selected.state === "oauth_only");
const inactive = binderProviderSyncPayload(
  rows.map((row) => ({ ...row, enabled: false })),
  agents,
  credentials,
);
check("No enabled agent is inactive", inactive.state === "inactive" && !inactive.apiKey);

// Connection to a fake daemon: sync on snapshot, dedupe, toggle, expiry.
const root = await mkdtemp(join(tmpdir(), "crm-provider-sync-"));
const dataDir = join(root, "core");
await mkdir(dataDir, { recursive: true });
let daemonEntitlement = "active";
interface SyncBody {
  state?: string;
  agentId?: string;
  provider?: string;
  model?: string;
  apiKey?: string;
  brokerUrl?: string;
  brokerToken?: string;
}
const syncBodies: SyncBody[] = [];
const daemon = createServer((request, response) => {
  if (request.url === "/health") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ entitlement: daemonEntitlement }));
    return;
  }
  if (request.url === "/v1/admin/provider-sync" && request.method === "POST") {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      syncBodies.push(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ ok: true }));
    });
    return;
  }
  response.writeHead(404);
  response.end();
});
await new Promise<void>((resolve) => daemon.listen(0, "127.0.0.1", resolve));
const address = daemon.address();
assert.ok(address && typeof address === "object");
await writeFile(
  join(dataDir, "daemon.json"),
  JSON.stringify({ port: address.port, token: "fake", mcpPort: address.port, mcpToken: "fake" }),
);
await writeFile(join(dataDir, "admin-token"), "admin-synthetic", { mode: 0o600 });

const liveAgents = [
  { agentId: "a1", name: "Satu", provider: "claude", model: "claude-sonnet-4-5", status: "idle" as const },
  { agentId: "a2", name: "Dua", provider: "openrouter", model: "anthropic/claude-sonnet-4.5", status: "idle" as const },
];
const store = new CrmAgentAccessStore(join(root, "access.json"));
await Effect.runPromise(store.load());
const connection = new CrmStudioConnection({
  dataDir,
  ownerAllowed: () => false,
  accountEmail: () => "paid@example.com",
  agents: () => liveAgents,
  agentAccess: store,
  providerSync: (agentRows) =>
    binderProviderSyncPayload(
      agentRows,
      liveAgents.map((agent) => ({
        id: agent.agentId,
        name: agent.name,
        provider: agent.provider,
        model: agent.model,
      })),
      credentials,
    ),
  generateCrmText: async (input) => {
    if (input.prompt === "diagnostic")
      throw Object.assign(new Error("raw provider detail must not surface"), {
        cause: Object.assign(new Error("nested raw detail"), { code: "usage_limit" }),
      });
    await new Promise((resolve) => setTimeout(resolve, 30));
    return {
      text: "OK dari agen BINDER",
      provider: "claude",
      model: "claude-sonnet-4-5",
      agentId: input.agentId,
      agentName: "Satu",
    };
  },
  crmAgentModels: (agentId) => ({
    provider: "claude",
    model: "claude-sonnet-4-5",
    agentId,
    agentName: "Satu",
    models: [
      { id: "claude-sonnet-4-5", label: "Claude Sonnet 4.5" },
      { id: "claude-haiku-4-5", label: "Claude Haiku 4.5" },
    ],
  }),
});

await connection.snapshot();
check(
  "Non-owner active syncs selected agent through broker without API key",
  syncBodies.at(-1)?.agentId === "a1" &&
    syncBodies.at(-1)?.provider === "binder" &&
    syncBodies.at(-1)?.model === "claude-sonnet-4-5" &&
    Boolean(syncBodies.at(-1)?.brokerUrl?.startsWith("http://127.0.0.1:")) &&
    Boolean(syncBodies.at(-1)?.brokerToken) &&
    !syncBodies.at(-1)?.apiKey,
);
const sentOnce = syncBodies.length;
await connection.snapshot();
check("Identical sync is deduped", syncBodies.length === sentOnce);

const brokerUrl = syncBodies.at(-1)?.brokerUrl ?? "";
const brokerToken = syncBodies.at(-1)?.brokerToken ?? "";
const challengeNonce = "challenge-nonce-e2e";
const challengeJson = await fetch(`${brokerUrl}/v1/challenge?nonce=${challengeNonce}`).then((response) =>
  response.json(),
);
const challenge: { proof?: string } = challengeJson && typeof challengeJson === "object" ? challengeJson : {};
check(
  "Broker challenge proves BINDER without sending token",
  challenge.proof === createHmac("sha256", brokerToken).update(`challenge:${challengeNonce}`).digest("hex"),
);
let brokerNonce = 0;
const brokerPost = async (
  body: { agentId: string; purpose: string; system?: string; prompt?: string; maxOutputTokens?: number },
  nonce = `nonce-e2e-${++brokerNonce}-abcdefghijklmnop`,
) => {
  const text = JSON.stringify(body);
  const timestamp = String(Date.now());
  const signature = createHmac("sha256", brokerToken)
    .update(`${timestamp}.${nonce}.${createHash("sha256").update(text).digest("hex")}`)
    .digest("hex");
  const response = await fetch(`${brokerUrl}/v1/generate`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-crm-timestamp": timestamp,
      "x-crm-nonce": nonce,
      "x-crm-signature": signature,
    },
    body: text,
  });
  const parsed = await response.json();
  const responseBody: { text?: string; models?: unknown[]; error?: string } =
    parsed && typeof parsed === "object" ? parsed : {};
  return { status: response.status, body: responseBody };
};
const brokerModels = await brokerPost({ agentId: "a1", purpose: "models" });
check(
  "Broker lists models available to selected BINDER agent",
  brokerModels.status === 200 && Array.isArray(brokerModels.body.models) && brokerModels.body.models.length === 2,
);
const wrongAgent = await brokerPost({ agentId: "a2", purpose: "models" });
check("Broker rejects a non-selected agent", wrongAgent.status === 409);
const replayNonce = "replay-nonce-e2e";
const firstGenerate = brokerPost(
  { agentId: "a1", purpose: "test", system: "Singkat", prompt: "OK", maxOutputTokens: 16 },
  replayNonce,
);
const busyGenerate = await brokerPost({
  agentId: "a1",
  purpose: "test",
  system: "Singkat",
  prompt: "OK",
  maxOutputTokens: 16,
});
const generated = await firstGenerate;
check(
  "Broker generate returns selected agent answer",
  generated.status === 200 && generated.body.text === "OK dari agen BINDER",
);
check("Broker rejects concurrent inference as busy", busyGenerate.status === 429);
const replay = await brokerPost({ agentId: "a1", purpose: "models" }, replayNonce);
check("Broker rejects replayed nonce", replay.status === 401);
const diagnostic = await brokerPost({
  agentId: "a1",
  purpose: "test",
  system: "Singkat",
  prompt: "diagnostic",
  maxOutputTokens: 16,
});
check(
  "Broker returns stable diagnostic code without raw provider detail",
  diagnostic.status === 429 &&
    diagnostic.body.error === "usage_limit" &&
    !JSON.stringify(diagnostic.body).includes("raw provider detail"),
);

await connection.setAgentAccess({ agentId: "a1", enabled: false });
check(
  "Agent toggle syncs next enabled agent through broker",
  syncBodies.at(-1)?.agentId === "a2" && syncBodies.at(-1)?.provider === "binder" && !syncBodies.at(-1)?.apiKey,
);

daemonEntitlement = "expired";
await connection.snapshot();
check(
  "Expired entitlement sends inactive without key",
  syncBodies.at(-1)?.state === "inactive" && !syncBodies.at(-1)?.apiKey && !syncBodies.at(-1)?.brokerToken,
);

daemonEntitlement = "owner";
await connection.snapshot();
check("Owner entitlement syncs again", syncBodies.at(-1)?.state === "synced" && syncBodies.at(-1)?.agentId === "a2");

await connection.stop();
daemon.close();
await mkdir(".openbot-build", { recursive: true });
await writeFile(".openbot-build/crm-provider-sync-e2e.json", JSON.stringify({ passed }, null, 2));
process.stdout.write(`crm-provider-sync-e2e: ${passed}/${passed}\n`);
