// CRM Studio Manager rail proof: owner visibility never depends on the
// Experimental switch or on which userData folder holds its file, the
// local-server child owner gate passes through the parent account relay,
// non-owners stay hidden and refused, and plugin tool counts match the
// daemon. Synthetic data only.
// Run: `bun scripts/crm-manager-rail-e2e.ts` (loop it 3x before bundling).

import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ServerSummary } from "@openbot/contracts/ipc";
import { CRM_CAPABILITY } from "@openbot/contracts/team-protocol/crm-v1";
import { Effect } from "effect";
import { createCrm } from "../src/backend/crm/crm";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import {
  crmManagementAllowed,
  crmManagementAllowedFresh,
  crmManagementMemberAllowed,
} from "../src/main/crm-management";
import { CrmStudioConnection } from "../src/main/crm-studio-connection";
import { LocalServerAccount } from "../src/main/local-server-child";
import { serverCanAdminister } from "../src/renderer/src/features/servers/server-capabilities";

let passed = 0;
const check = (name: string, condition: boolean) => {
  assert.ok(condition, name);
  passed += 1;
  process.stdout.write(`ok ${passed} - ${name}\n`);
};
const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(effect);
const refused = async <A, E>(effect: Effect.Effect<A, E>) => (await Effect.runPromiseExit(effect))._tag === "Failure";

const OWNER = "wijaya.patria@gmail.com";
const root = await mkdtemp(join(tmpdir(), "crm-manager-rail-"));
try {
  // Backend: preference file absent/off (root userData on the Mac) while the
  // owner is signed in. Visibility must still be on.
  let preference = false;
  let owner = true;
  const database = new OpenBotDatabase(join(root, "user-data"));
  await Effect.runPromise(database.initialize());
  const crm = await run(
    createCrm({
      database,
      changed: () => undefined,
      settings: {
        get: () => ({ enabled: preference }),
        set: (settings) =>
          Effect.sync(() => {
            preference = settings.enabled;
            return { enabled: preference };
          }),
      },
      managementAllowed: async () => owner,
      managementVisible: () => owner,
    }),
  );
  const ownerSettings = await run(crm.settings());
  check("owner visible with switch off", ownerSettings.enabled === true);
  check("agents switch still off", ownerSettings.agentsEnabled === false);
  check("owner reads customers with switch off", (await run(crm.customers({}))).customers.length === 0);
  check("owner reads payments with switch off", (await run(crm.payments({ state: "open" }))).payments.length === 0);
  const agentOff = await run(Effect.flip(crm.agentFind("agent-1", { query: "x" })));
  check("agent refused while switch off", agentOff.message.includes("Experimental"));
  const turnedOn = await run(crm.setSettings({ enabled: true, agentsEnabled: true }));
  check("switch on keeps owner visible", turnedOn.enabled === true && turnedOn.agentsEnabled === true);
  // Switch on: the agent gate opens; this agent then refuses only for its
  // own access list, never with the switch-off sentence.
  const agentOn = await Effect.runPromiseExit(crm.agentFind("agent-1", { query: "x" }));
  check(
    "agent gate open while switch on",
    agentOn._tag === "Success" || !JSON.stringify(agentOn.cause).includes("Experimental"),
  );
  // A client from before the split sends only `enabled`: the switch.
  const oldStyle = await run(crm.setSettings({ enabled: false }));
  check("old-style setSettings sets switch only", oldStyle.enabled === true && oldStyle.agentsEnabled === false);

  // Non-owner: hidden, and every operation refuses without data.
  owner = false;
  const otherSettings = await run(crm.settings());
  check("non-owner settings off", otherSettings.enabled === false);
  check("non-owner overview refused", await refused(crm.overview()));
  check("non-owner customers refused", await refused(crm.customers({})));
  check("non-owner payments refused", await refused(crm.payments({ state: "open" })));
  check("non-owner setSettings refused", await refused(crm.setSettings({ enabled: true, agentsEnabled: true })));
  await run(crm.close());
  database.close();

  // Rail decision: serverCanAdminister(active, CRM_CAPABILITY) && settings.
  const compatibility = (capabilities: string[]) => ({
    localAppVersion: "0.0.0",
    hostAppVersion: "0.0.0",
    localProtocol: { minimum: 9, maximum: 9 },
    hostProtocol: { minimum: 9, maximum: 9 },
    negotiatedProtocol: 9,
    capabilities,
  });
  const server = (partial: Partial<ServerSummary>): ServerSummary => ({
    notificationsMuted: false,
    notificationsMutedUntil: null,
    notificationLevel: "all",
    id: "s1",
    name: "S",
    kind: "local",
    state: "online",
    apiUrl: null,
    remoteDesktopAvailable: false,
    logoUrl: null,
    role: "owner",
    active: true,
    ...partial,
  });
  const shown = (summary: ServerSummary | undefined, settingsEnabled: boolean | undefined) =>
    serverCanAdminister(summary, CRM_CAPABILITY) && settingsEnabled === true;
  check("rail owner local shown", shown(server({}), ownerSettings.enabled));
  check(
    "rail owner child shown",
    shown(
      server({ kind: "remote", thisComputer: true, compatibility: compatibility([CRM_CAPABILITY]) }),
      ownerSettings.enabled,
    ),
  );
  check(
    "rail non-owner admin hidden by settings refusal",
    !shown(server({ kind: "remote", role: "admin", compatibility: compatibility([CRM_CAPABILITY]) }), undefined),
  );
  check("rail member hidden", !shown(server({ kind: "remote", role: "member" }), true));
  check("rail older host hidden", !shown(server({ kind: "remote", compatibility: compatibility([]) }), true));
  check("rail non-owner local hidden", !shown(server({}), otherSettings.enabled));

  // Local-server child relay: no facts, then owner facts, fresh proof,
  // sign-out clears, non-owner facts refuse.
  let requests = 0;
  const relay = new LocalServerAccount(() => {
    requests += 1;
  });
  const relayAccount = {
    email: () => relay.email(),
    emailVerified: () => relay.emailVerified(),
    verifyFresh: () => relay.verifyFresh(),
  };
  check("child without relay hidden", !crmManagementAllowed(relayAccount));
  relay.answer({ email: OWNER, emailVerified: true });
  check("child owner facts visible", crmManagementAllowed(relayAccount));
  const fresh = crmManagementAllowedFresh(relayAccount);
  check("child fresh proof requested", requests === 1);
  // A pushed sign-in change updates the cache only; it must not settle the
  // waiting fresh proof.
  relay.answer({ email: OWNER, emailVerified: true });
  relay.answer({ email: OWNER, emailVerified: true }, true);
  check("child fresh owner allowed", await fresh);
  relay.answer(null);
  check("child sign-out hidden", !crmManagementAllowed(relayAccount));
  const freshOut = crmManagementAllowedFresh(relayAccount);
  relay.answer(null, true);
  check("child fresh sign-out refused", !(await freshOut));
  relay.answer({ email: "other@example.com", emailVerified: true });
  check("child non-owner hidden", !crmManagementAllowed(relayAccount));

  // Team member gate, including the email-less password owner of a child.
  const hostOwner = {
    email: () => OWNER,
    emailVerified: () => true,
    verifyFresh: async () => ({ email: OWNER, emailVerified: true }),
  };
  check("member owner email allowed", await crmManagementMemberAllowed(OWNER, hostOwner, "owner"));
  check("member password owner allowed", await crmManagementMemberAllowed(null, hostOwner, "owner"));
  check("member admin without email refused", !(await crmManagementMemberAllowed(null, hostOwner, "admin")));
  check("member non-owner admin refused", !(await crmManagementMemberAllowed("a@example.com", hostOwner, "admin")));
  check("member owner without host proof refused", !(await crmManagementMemberAllowed(OWNER, undefined, "owner")));
  check(
    "member password owner with non-owner host refused",
    !(await crmManagementMemberAllowed(
      null,
      { ...hostOwner, verifyFresh: async () => ({ email: "other@example.com", emailVerified: true }) },
      "owner",
    )),
  );

  // Tool counts: fallback table, then daemon health wins per plugin.
  const dataDir = join(root, "crm-studio-data");
  await import("node:fs/promises").then((fs) => fs.mkdir(dataDir, { recursive: true }));
  const stopped = new CrmStudioConnection({ dataDir, ownerAllowed: () => true });
  const stoppedPlugins = await stopped.mcpPluginsStatus();
  check(
    "fallback tool counts 10/4/4/6/4/7",
    stoppedPlugins.plugins.map((plugin) => plugin.toolCount).join("/") === "10/4/4/6/4/7",
  );
  check("stopped daemon total tools 0", stoppedPlugins.totalTools === 0);

  const daemon = createServer((_request, response) => {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ entitlement: "owner", toolCounts: { "crm-scrape": 11, "crm-channels": 6 } }));
  });
  await new Promise<void>((resolve) => daemon.listen(0, "127.0.0.1", resolve));
  const address = daemon.address();
  assert.ok(address && typeof address === "object");
  await writeFile(
    join(dataDir, "daemon.json"),
    JSON.stringify({ port: address.port, mcpPort: address.port, mcpToken: "e2e-token" }),
  );
  try {
    const live = new CrmStudioConnection({ dataDir, ownerAllowed: () => true });
    const livePlugins = await live.mcpPluginsStatus();
    check("health tool count wins", livePlugins.plugins[0]?.toolCount === 11);
    check("health total tools 36", livePlugins.totalTools === 36);
  } finally {
    daemon.close();
  }

  process.stdout.write(`crm-manager-rail-e2e: ${passed}/${passed}\n`);
} finally {
  await rm(root, { recursive: true, force: true });
}
