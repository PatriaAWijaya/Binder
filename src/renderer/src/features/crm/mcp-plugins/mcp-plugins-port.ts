// The boundary between the MCP plugins panel and the host. The real port is
// built from IPC in CrmMcpPluginsSection. Tests and stories inject a fake.
// State and tool counts only. No token, path, or loopback address crosses.

import type {
  CrmMcpPluginId,
  CrmMcpPluginReason,
  CrmMcpPluginRow,
  CrmMcpPluginState,
  CrmMcpPluginsStatus,
} from "@openbot/contracts/ipc";

export type { CrmMcpPluginId, CrmMcpPluginReason, CrmMcpPluginRow, CrmMcpPluginState, CrmMcpPluginsStatus };

export interface McpPluginsPort {
  /** The six plugins with state, plain reason, and tool counts. */
  getPlugins(): Promise<CrmMcpPluginsStatus>;
}

export interface CrmMcpPluginsText {
  title: string;
  description: string;
  loading: string;
  refresh: string;
  column: { plugin: string; status: string; tools: string };
  stateLabel: Record<CrmMcpPluginState, string>;
  reasonLabel: Record<CrmMcpPluginReason, string>;
  pluginLabel: Record<CrmMcpPluginId, string>;
  totalTools: (count: number) => string;
}
