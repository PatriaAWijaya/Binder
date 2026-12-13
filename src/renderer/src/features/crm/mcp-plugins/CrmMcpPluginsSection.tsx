// The six CRM MCP plugins on the local CRM Studio page, below the Studio
// surface. The plugins run on this computer, so joined servers and the web
// client never show this section. State and tool counts only.

import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { appPort } from "../../../app-port";
import { CrmMcpPluginsPanel } from "./CrmMcpPluginsPanel";
import type { CrmMcpPluginsText, McpPluginsPort } from "./mcp-plugins-port";

function createCrmMcpPluginsPort(): McpPluginsPort {
  const port = appPort();
  return { getPlugins: () => port.getCrmMcpPlugins() };
}

export function CrmMcpPluginsSection(): JSX.Element {
  const { t } = useText();
  const text: CrmMcpPluginsText = {
    title: t("crm.mcpPlugins.title"),
    description: t("crm.mcpPlugins.description"),
    loading: t("crm.mcpPlugins.loading"),
    refresh: t("crm.mcpPlugins.refresh"),
    column: {
      plugin: t("crm.mcpPlugins.column.plugin"),
      status: t("crm.mcpPlugins.column.status"),
      tools: t("crm.mcpPlugins.column.tools"),
    },
    stateLabel: {
      inactive: t("crm.mcpPlugins.state.inactive"),
      starting: t("crm.mcpPlugins.state.starting"),
      active: t("crm.mcpPlugins.state.active"),
      failed: t("crm.mcpPlugins.state.failed"),
    },
    reasonLabel: {
      "component-missing": t("crm.mcpPlugins.reason.componentMissing"),
      "gateway-disconnected": t("crm.mcpPlugins.reason.gatewayDisconnected"),
      "health-mismatch": t("crm.mcpPlugins.reason.healthMismatch"),
      "license-expired": t("crm.mcpPlugins.reason.licenseExpired"),
      unknown: t("crm.mcpPlugins.reason.unknown"),
    },
    pluginLabel: {
      "crm-scrape": t("crm.mcpPlugins.plugin.scrape"),
      "crm-segment": t("crm.mcpPlugins.plugin.segment"),
      "crm-followup": t("crm.mcpPlugins.plugin.followup"),
      "crm-channels": t("crm.mcpPlugins.plugin.channels"),
      "crm-memory": t("crm.mcpPlugins.plugin.memory"),
      "crm-dashboard": t("crm.mcpPlugins.plugin.dashboard"),
    },
    totalTools: (count) => t("crm.mcpPlugins.totalTools", { count }),
  };
  return <CrmMcpPluginsPanel port={createCrmMcpPluginsPort()} text={text} />;
}
