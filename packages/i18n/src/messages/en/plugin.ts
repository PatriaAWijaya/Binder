import { defineMessages } from "../../message";

export const messages = defineMessages("plugin", {
  // The plugin page in the marketplace.
  "plugin.link.website": "Website",
  "plugin.link.privacyPolicy": "Privacy Policy",
  "plugin.link.terms": "Terms of Service",
  "plugin.copyLink": "Copy link",
  "plugin.crmStudio.active": "CRM Studio is running",
  "plugin.crmStudio.inactive": "CRM Studio is not running",
  "plugin.crmStudio.failed": "CRM Studio did not answer",
  "plugin.crmStudio.checking": "Checking CRM Studio",
  "plugin.crmStudio.inactiveDescription":
    "CRM Studio is not running on this computer, so there is no Studio page to open. Start CRM Studio, then check again.",
  "plugin.crmStudio.failedDescription":
    "Something answered on the Studio port, but it was not CRM Studio. Close that app or restart CRM Studio, then check again.",
  "plugin.crmStudio.retry": "Check again",
  "plugin.crmStudio.connectionTitle": "CRM Studio connection",
  "plugin.crmStudio.connectionBody":
    "CRM Studio has its own standalone app. BINDER only connects to it: daemon and licence status, and the six MCP tools for your agents. Dashboard, Database, Campaign, Chat and Setting live in the standalone app.",
  "plugin.crmStudio.daemonRunning": "Daemon: running",
  "plugin.crmStudio.daemonStopped": "Daemon: not running. Open the CRM Studio app to start it.",
  "plugin.crmStudio.entitlementOwner": "Licence: owner account, full access",
  "plugin.crmStudio.entitlementActive": "Licence: active",
  "plugin.crmStudio.entitlementGrace": "Licence: grace period",
  "plugin.crmStudio.entitlementExpired":
    "Licence: expired. Database stays readable and exportable in the standalone app.",
  "plugin.crmStudio.entitlementNone": "Licence: not active yet. Register and pay in the standalone app.",
  "plugin.crmStudio.mcpConnected": "MCP tools for agents: connected (6 plugins)",
  "plugin.crmStudio.mcpDisconnected": "MCP tools for agents: not connected yet",
  "plugin.crmStudio.agentsTitle": "Agent",
  "plugin.crmStudio.agentWorking": "Working",
  "plugin.crmStudio.agentIdle": "Idle",
  "plugin.crmStudio.agentHidden": "Hidden",
  "plugin.crmStudio.agentAccessLabel": "CRM Studio MCP for {name}",
  "plugin.crmStudio.agentAccessFailed": "Could not save. Try again.",
  "plugin.crmStudio.openStandalone": "Open CRM Studio app",
  "plugin.crmStudio.downloadStandalone": "Download CRM Studio app",
  "plugin.crmStudio.openedStandalone":
    "CRM Studio app opened. Finish registration and payment there; the six MCP tools connect here once the licence is active.",
  "plugin.crmStudio.installGuide":
    "CRM Studio app is not installed on this computer yet. Install the standalone CRM Studio app, then come back here. Registration and payment finish inside that app before its menu opens.",
  "plugin.crmStudio.verdictReady": "CRM Studio is connected and ready for your agents.",
  "plugin.crmStudio.verdictNotReady": "CRM Studio is not ready yet. The line below says why and what to press next.",
  "plugin.crmStudio.managerOwnerTitle": "CRM Studio Manager is for the owner account",
  "plugin.crmStudio.managerOwnerBody":
    "Your account cannot open the Manager, so there is nothing to press here. Ask the owner to open it, or use CRM Studio in its standalone app.",
  "plugin.askPrompt": "Ask {name}: {prompt}",
  "plugin.section.skills": "Skills",
  "plugin.section.information": "Information",
  "plugin.info.developer": "Developer",
  "plugin.info.category": "Category",
  "plugin.info.version": "Version",

  // The uninstall confirmation. {number} is a count that has no plural form here.
  "plugin.uninstallDialog.title": "Disconnect {name}?",
  "plugin.uninstallDialog.description":
    "This removes what {name} installed on this computer. Nothing else on this host or on this agent changes.",
  "plugin.uninstallDialog.confirm": "Disconnect",
  "plugin.uninstallDialog.appsLabel": "Apps to remove, {number}",
  "plugin.uninstallDialog.appsTitle": "Apps removed from this host",
  "plugin.uninstallDialog.appsNote":
    "Their tools stop being available, and any sign-in BINDER kept for them is forgotten.",
  "plugin.uninstallDialog.skillsLabel": "Skills to remove, {number}",
  "plugin.uninstallDialog.skillsTitle": "Skills removed from {agentName}",
});
