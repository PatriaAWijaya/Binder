// CRM Studio BINDER provider sync proof: first CRM-enabled agent wins,
// provider and model map to the CRM catalogue, exportable keys travel only
// main to loopback daemon admin route, OAuth-only stays plain, expired
// entitlement sends no key, and an Agent toggle changes the sync at once.
// Synthetic agents, keys, and daemon only. No secret is printed.
// Run: `bun scripts/crm-provider-sync-e2e.ts`

import assert from "node:assert/strict";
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
  apiKey?: string;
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
});

await connection.snapshot();
check(
  "Non-owner active syncs selected agent",
  syncBodies.at(-1)?.agentId === "a1" && syncBodies.at(-1)?.provider === "anthropic",
);
const sentOnce = syncBodies.length;
await connection.snapshot();
check("Identical sync is deduped", syncBodies.length === sentOnce);

await connection.setAgentAccess({ agentId: "a1", enabled: false });
check(
  "Agent toggle syncs next enabled agent",
  syncBodies.at(-1)?.agentId === "a2" && syncBodies.at(-1)?.provider === "openrouter",
);

daemonEntitlement = "expired";
await connection.snapshot();
check(
  "Expired entitlement sends inactive without key",
  syncBodies.at(-1)?.state === "inactive" && !("apiKey" in (syncBodies.at(-1) ?? {})),
);

daemonEntitlement = "owner";
await connection.snapshot();
check("Owner entitlement syncs again", syncBodies.at(-1)?.state === "synced" && syncBodies.at(-1)?.agentId === "a2");

daemon.close();
await mkdir(".openbot-build", { recursive: true });
await writeFile(".openbot-build/crm-provider-sync-e2e.json", JSON.stringify({ passed }, null, 2));
process.stdout.write(`crm-provider-sync-e2e: ${passed}/${passed}\n`);
