// CRM Studio Connect decisions, kept pure so the exact click path can be
// proved without a live profile. BINDER never hosts CRM Studio: Connect
// opens the standalone app (or its download guide) and reports the plain
// daemon, licence and MCP state that comes back.

import type { CrmStudioStatus, McpServerConfig } from "@openbot/contracts/ipc";

export const CRM_STUDIO_DOWNLOAD_URL = "https://github.com/PatriaAWijaya/Binder/releases";

/**
 * The pre-standalone catalog row: a custom MCP server named `crm-studio`
 * running the old stdio launcher. That binary is gone, so the row can only
 * ever show a false Enabled. Match narrowly: name, stdio transport and the
 * exact launcher path (tilde or expanded home, either slash style). Any
 * other row is the user's and stays untouched.
 */
export function isLegacyCrmStudioMcpRow(row: McpServerConfig): boolean {
  if (row.name.trim().toLowerCase() !== "crm-studio" || row.transport !== "stdio") return false;
  const command = (row.command ?? "").trim().replaceAll("\\", "/");
  return command === "~/.crm-studio/bin/crm-studio-mcp" || command.endsWith("/.crm-studio/bin/crm-studio-mcp");
}

export type CrmConnectOutcome =
  | { kind: "absent"; messageKey: "plugin.crmStudio.installGuide"; connected: false }
  | { kind: "connected"; messageKey: "marketplace.notice.appConnected"; connected: true }
  | { kind: "setup"; messageKey: "plugin.crmStudio.entitlementNone"; connected: false }
  | { kind: "expired"; messageKey: "plugin.crmStudio.entitlementExpired"; connected: false }
  | { kind: "waiting"; messageKey: "plugin.crmStudio.mcpDisconnected"; connected: false }
  | { kind: "failed"; messageKey: "plugin.crmStudio.failedDescription"; connected: false };

/** What one Connect click must show for a status read. Never silence. */
export function crmConnectOutcome(status: CrmStudioStatus | null | undefined): CrmConnectOutcome {
  const connection = status?.connection;
  if (!connection) return { kind: "failed", messageKey: "plugin.crmStudio.failedDescription", connected: false };
  if (!connection.installed) return { kind: "absent", messageKey: "plugin.crmStudio.installGuide", connected: false };
  if (connection.mcpConnected)
    return { kind: "connected", messageKey: "marketplace.notice.appConnected", connected: true };
  if (connection.entitlement === "none")
    return { kind: "setup", messageKey: "plugin.crmStudio.entitlementNone", connected: false };
  if (connection.entitlement === "expired")
    return { kind: "expired", messageKey: "plugin.crmStudio.entitlementExpired", connected: false };
  return { kind: "waiting", messageKey: "plugin.crmStudio.mcpDisconnected", connected: false };
}

/** Marketplace list status for CRM Studio, from the daemon read, not a saved row. */
export function crmPluginStatus(status: CrmStudioStatus | null | undefined): "connected" | "attention" | "idle" {
  const connection = status?.connection;
  if (!connection?.installed) return "idle";
  if (connection.mcpConnected) return "connected";
  return "attention";
}
