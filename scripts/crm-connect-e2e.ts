// CRM Studio Connect proof: every Marketplace Connect click lands in a
// visible plain state, and the pre-standalone dead MCP row migrates away
// without touching other rows. Synthetic statuses only.
// Run: `bun scripts/crm-connect-e2e.ts` (loop it 3x before bundling).

import assert from "node:assert/strict";
import type { CrmStudioStatus, McpServerConfig } from "@openbot/contracts/ipc";
import {
  crmConnectOutcome,
  crmPluginStatus,
  isLegacyCrmStudioMcpRow,
} from "../src/renderer/src/features/settings/marketplace-crm-connect";

let passed = 0;
const check = (name: string, condition: boolean) => {
  assert.ok(condition, name);
  passed += 1;
  process.stdout.write(`ok ${passed} - ${name}\n`);
};

const status = (connection: Partial<NonNullable<CrmStudioStatus["connection"]>>): CrmStudioStatus => ({
  state: connection.daemonRunning ? "active" : "inactive",
  reason: connection.daemonRunning ? null : "unreachable",
  connection: {
    installed: true,
    daemonRunning: true,
    entitlement: "none",
    mcpConnected: false,
    mcpPluginIds: ["crm-scrape", "crm-segment", "crm-followup", "crm-channels", "crm-memory", "crm-dashboard"],
    ...connection,
  },
});

// Absent: download guide, list idle.
check("absent outcome is install guide", crmConnectOutcome(status({ installed: false })).kind === "absent");
check("absent list status idle", crmPluginStatus(status({ installed: false })) === "idle");
// Installed, unregistered non-owner: setup in standalone, attention.
check("unregistered outcome is setup", crmConnectOutcome(status({ entitlement: "none" })).kind === "setup");
check("unregistered list status attention", crmPluginStatus(status({ entitlement: "none" })) === "attention");
// Expired: renew in standalone.
check("expired outcome is expired", crmConnectOutcome(status({ entitlement: "expired" })).kind === "expired");
// Owner and paid active with six MCP: connected.
check("owner connected outcome", crmConnectOutcome(status({ entitlement: "owner", mcpConnected: true })).connected);
check(
  "owner list status connected",
  crmPluginStatus(status({ entitlement: "owner", mcpConnected: true })) === "connected",
);
check(
  "paid active connected outcome",
  crmConnectOutcome(status({ entitlement: "active", mcpConnected: true })).connected,
);
check("grace connected outcome", crmConnectOutcome(status({ entitlement: "grace", mcpConnected: true })).connected);
// Entitled but daemon or MCP not up yet: waiting, never silence.
check(
  "entitled waiting outcome",
  crmConnectOutcome(status({ entitlement: "owner", daemonRunning: false })).kind === "waiting",
);
// No status read at all: plain failure, never silence.
check("missing status outcome is failed", crmConnectOutcome(null).kind === "failed");
check(
  "missing connection outcome is failed",
  crmConnectOutcome({ state: "failed", reason: "unknown" }).kind === "failed",
);

// Legacy row migration predicate: exact dead launcher only.
const row = (partial: Partial<McpServerConfig>): McpServerConfig => ({
  id: "row-1",
  name: "crm-studio",
  transport: "stdio",
  command: "~/.crm-studio/bin/crm-studio-mcp",
  args: [],
  env: [],
  envPassthrough: [],
  workingDirectory: "",
  url: "",
  headers: [],
  enabled: true,
  ...partial,
});
check("legacy tilde row matches", isLegacyCrmStudioMcpRow(row({})));
check(
  "legacy expanded row matches",
  isLegacyCrmStudioMcpRow(row({ command: "/Users/mac/.crm-studio/bin/crm-studio-mcp" })),
);
check(
  "legacy windows slash row matches",
  isLegacyCrmStudioMcpRow(row({ command: "C:\\Users\\mac\\.crm-studio\\bin\\crm-studio-mcp" })),
);
check("other name untouched", !isLegacyCrmStudioMcpRow(row({ name: "my-crm" })));
check("http row untouched", !isLegacyCrmStudioMcpRow(row({ transport: "http", command: "" })));
check("other command untouched", !isLegacyCrmStudioMcpRow(row({ command: "/usr/local/bin/other-mcp" })));
check("similar path untouched", !isLegacyCrmStudioMcpRow(row({ command: "~/.crm-studio/bin/crm-studio-mcp-backup" })));

process.stdout.write(`crm-connect-e2e: ${passed}/${passed}\n`);
