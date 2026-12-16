import type { McpServerConfig } from "@openbot/contracts/ipc";

// The six MCP plugins served by the standalone CRM Studio daemon, in registration order.
const CRM_MCP_PLUGIN_IDS = [
  "crm-scrape",
  "crm-segment",
  "crm-followup",
  "crm-channels",
  "crm-memory",
  "crm-dashboard",
] as const;

type CrmMcpPluginId = (typeof CRM_MCP_PLUGIN_IDS)[number];

const CRM_MCP_PLUGINS: readonly { id: CrmMcpPluginId; toolCount: number }[] = [
  { id: "crm-scrape", toolCount: 23 },
  { id: "crm-segment", toolCount: 3 },
  { id: "crm-followup", toolCount: 3 },
  { id: "crm-channels", toolCount: 4 },
  { id: "crm-memory", toolCount: 2 },
  { id: "crm-dashboard", toolCount: 4 },
];

// Registration is derived: same ids and names on every activation.
// The token is only placed in the Authorization header of the config.
export function crmMcpServerConfigs(input: { port: number; controlToken: string }): McpServerConfig[] {
  const { port, controlToken } = input;
  if (!(port > 0) || controlToken.length === 0) return [];

  return CRM_MCP_PLUGINS.map(
    (plugin): McpServerConfig => ({
      id: `binder-${plugin.id}`,
      name: plugin.id,
      transport: "http",
      enabled: true,
      command: "",
      args: [],
      env: [],
      envPassthrough: [],
      workingDirectory: "",
      url: `http://127.0.0.1:${port}/mcp/${plugin.id}`,
      headers: [{ key: "Authorization", value: `Bearer ${controlToken}` }],
    }),
  );
}
