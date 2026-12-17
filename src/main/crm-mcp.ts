import { CRM_MCP_PLUGIN_NAMES, crmMcpServerId, type McpServerConfig } from "@openbot/contracts/ipc";

// The six MCP plugins served by the standalone CRM Studio daemon, in registration order.
const CRM_MCP_PLUGINS = CRM_MCP_PLUGIN_NAMES.map((name) => ({ id: name }));

// Registration is derived: same ids and names on every activation.
// The token is only placed in the Authorization header of the config.
export function crmMcpServerConfigs(input: { port: number; controlToken: string }): McpServerConfig[] {
  const { port, controlToken } = input;
  if (!(port > 0) || controlToken.length === 0) return [];

  return CRM_MCP_PLUGINS.map(
    (plugin): McpServerConfig => ({
      id: crmMcpServerId(plugin.id),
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
