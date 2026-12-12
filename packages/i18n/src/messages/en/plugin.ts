import { defineMessages } from "../../message";

export const messages = defineMessages("plugin", {
  // The plugin page in the marketplace.
  "plugin.link.website": "Website",
  "plugin.link.privacyPolicy": "Privacy Policy",
  "plugin.link.terms": "Terms of Service",
  "plugin.copyLink": "Copy link",
  "plugin.launchCrmStudio": "Launch CRM Studio",
  "plugin.crmStudio.active": "CRM Studio is running",
  "plugin.crmStudio.inactive": "CRM Studio is not running",
  "plugin.crmStudio.failed": "CRM Studio did not answer",
  "plugin.crmStudio.checking": "Checking CRM Studio",
  "plugin.crmStudio.inactiveDescription":
    "CRM Studio is not running on this computer, so there is no Studio page to open. Start CRM Studio, then check again.",
  "plugin.crmStudio.failedDescription":
    "Something answered on the Studio port, but it was not CRM Studio. Close that app or restart CRM Studio, then check again.",
  "plugin.crmStudio.retry": "Check again",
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
