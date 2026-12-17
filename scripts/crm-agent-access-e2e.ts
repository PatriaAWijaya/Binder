// CRM Studio per-agent MCP access proof: the Agent list choice persists,
// entitlement gates it in main (owner, active, grace; expired and none
// refused), a change refreshes agent runtimes at once, and MCP filtering
// drops the six CRM plugins for an off agent while saved MCP access and
// other built-in servers keep their meaning. Synthetic agents and a fake
// loopback daemon only; no secret is printed.
// Run: `bun scripts/crm-agent-access-e2e.ts`

import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  CRM_MCP_PLUGIN_NAMES,
  crmMcpServerId,
  isCrmMcpServerId,
  mcpConfigAllowedForAgent,
} from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { CrmAgentAccessStore } from "../src/main/crm-agent-access-store";
import { crmMcpServerConfigs } from "../src/main/crm-mcp";
import { CrmStudioConnection } from "../src/main/crm-studio-connection";

let passed = 0;
const check = (name: string, condition: boolean) => {
  assert.ok(condition, name);
  passed += 1;
  process.stdout.write(`ok ${passed} - ${name}\n`);
};

const root = await mkdtemp(join(tmpdir(), "crm-agent-access-"));
const dataDir = join(root, "core");
await mkdir(dataDir, { recursive: true });

let daemonEntitlement = "active";
const daemon = createServer((request, response) => {
  if (request.url === "/health") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ entitlement: daemonEntitlement }));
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

const agents = [
  { agentId: "agent-1", name: "Satu", provider: "codex", model: "model-a", status: "working" as const },
  { agentId: "agent-2", name: "Dua", provider: "claude", model: "model-b", status: "idle" as const },
  { agentId: "agent-3", name: "Tiga", provider: "codex", model: "model-c", status: "hidden" as const },
];
const storePath = join(root, "access.json");
const store = new CrmAgentAccessStore(storePath);
check("missing file loads", await Effect.runPromise(store.load()));
check(
  "default is each agent on",
  agents.every((agent) => store.allows(agent.agentId)),
);
check("no known agent gets no CRM MCP", !store.allows(null));

let refreshes = 0;
const connection = new CrmStudioConnection({
  dataDir,
  ownerAllowed: () => false,
  accountEmail: () => "paid@example.com",
  agents: () => agents,
  agentAccess: store,
  onAgentAccessChanged: async () => {
    refreshes += 1;
  },
});

const snapshot = await connection.snapshot();
check("snapshot lists real agents with provider, model, status", snapshot.connection?.agents?.length === 3);
check("snapshot rows carry the choice", snapshot.connection?.agents?.every((agent) => agent.enabled) === true);
check(
  "non-owner active may set",
  (await connection.setAgentAccess({ agentId: "agent-2", enabled: false })).connection?.agents?.find(
    (agent) => agent.agentId === "agent-2",
  )?.enabled === false,
);
check("change refreshes runtimes at once", refreshes === 1);
check(
  "off agent refused by store, others kept",
  !store.allows("agent-2") && store.allows("agent-1") && store.allows("agent-3"),
);

const reloaded = new CrmAgentAccessStore(storePath);
await Effect.runPromise(reloaded.load());
check("choice persists across load", !reloaded.allows("agent-2") && reloaded.allows("agent-1"));
check("agent added after an explicit list starts off", !reloaded.allows("agent-new"));

// Filtering, with the same combined callback application-services wires:
// saved access AND the CRM choice for CRM ids.
const savedAccess = new Map<string, string[] | null>([
  ["saved-other", ["agent-1"]],
  ["legacy-crm", ["agent-2"]],
]);
const allows = (mcpServerId: string, agentId: string | null) => {
  const saved = savedAccess.get(mcpServerId) ?? null;
  const savedAllows = saved === null || (agentId !== null && saved.includes(agentId));
  return savedAllows && (!isCrmMcpServerId(mcpServerId) || store.allows(agentId));
};
const configs = [
  ...crmMcpServerConfigs({ port: 1234, controlToken: "fake" }),
  { id: "saved-other", name: "other", transport: "http" as const },
  { id: "legacy-crm", name: "crm-scrape", transport: "http" as const },
  { id: "binder-computer-use", name: "computer-use", transport: "stdio" as const },
];
const savedIds = new Set(["saved-other", "legacy-crm"]);
const forAgent = (agentId: string | null) =>
  configs.filter((config) => mcpConfigAllowedForAgent(config, savedIds, allows, agentId)).map((config) => config.id);
const on = forAgent("agent-1");
check(
  "on agent gets the six CRM plugins",
  CRM_MCP_PLUGIN_NAMES.every((name) => on.includes(crmMcpServerId(name))),
);
check("on agent keeps saved access meaning", on.includes("saved-other") && !on.includes("legacy-crm"));
const off = forAgent("agent-2");
check(
  "off agent gets no CRM plugin",
  CRM_MCP_PLUGIN_NAMES.every((name) => !off.includes(crmMcpServerId(name))),
);
check("off agent gets no legacy CRM row either", !off.includes("legacy-crm"));
check("off agent keeps other servers", off.includes("binder-computer-use") && !off.includes("saved-other"));
check(
  "unknown session gets no CRM plugin",
  forAgent(null).every((id) => !isCrmMcpServerId(id)),
);

daemonEntitlement = "grace";
await connection.setAgentAccess({ agentId: "agent-2", enabled: true });
check("grace may set, all on again", store.allows("agent-2") && refreshes === 2);
check("all current on restores new agents on", store.allows("agent-new"));

for (const entitlement of ["expired", "none"]) {
  daemonEntitlement = entitlement;
  await assert.rejects(connection.setAgentAccess({ agentId: "agent-1", enabled: false }), /licence is not active/);
  check(`${entitlement} refused and nothing saved`, store.allows("agent-1") && refreshes === 2);
}

daemonEntitlement = "active";
await assert.rejects(connection.setAgentAccess({ agentId: "agent-ghost", enabled: true }), /no longer exists/);
check("unknown agent refused", refreshes === 2);

// Owner with the daemon stopped: the choice still saves.
const ownerStore = new CrmAgentAccessStore(join(root, "owner-access.json"));
await Effect.runPromise(ownerStore.load());
const ownerConnection = new CrmStudioConnection({
  dataDir: join(root, "no-daemon"),
  ownerAllowed: () => true,
  agents: () => agents,
  agentAccess: ownerStore,
});
const ownerSnapshot = await ownerConnection.setAgentAccess({ agentId: "agent-3", enabled: false });
check(
  "owner may set with daemon stopped",
  ownerSnapshot.connection?.entitlement === "owner" && !ownerStore.allows("agent-3"),
);

// Damaged file closes CRM MCP until a choice is set again.
const damagedPath = join(root, "damaged.json");
await writeFile(damagedPath, "{not json");
const damaged = new CrmAgentAccessStore(damagedPath);
check("damaged file reports not loaded", !(await Effect.runPromise(damaged.load())));
check(
  "damaged file closes each agent",
  agents.every((agent) => !damaged.allows(agent.agentId)),
);
const damagedConnection = new CrmStudioConnection({
  dataDir,
  ownerAllowed: () => false,
  accountEmail: () => "paid@example.com",
  agents: () => agents,
  agentAccess: damaged,
});
await damagedConnection.setAgentAccess({ agentId: "agent-1", enabled: true });
check("setting again opens only the chosen agent", damaged.allows("agent-1") && !damaged.allows("agent-2"));

daemon.close();
await mkdir(".openbot-build", { recursive: true });
await writeFile(".openbot-build/crm-agent-access-e2e.json", JSON.stringify({ passed, refreshes }, null, 2));
process.stdout.write(`crm-agent-access-e2e: ${passed}/${passed}\n`);
