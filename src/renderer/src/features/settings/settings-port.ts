import type { BINDERDesktopApi } from "@openbot/contracts/ipc";

/**
 * What the settings context reaches in main: the app-wide preferences, the switches for updates,
 * notifications and the Dynamic Island, the local agents and their background processes of the
 * Agents tab, and the agents and the user's own notification levels of each server for the
 * Notifications tab.
 */
export interface SettingsPort {
  getAgentDefaults: BINDERDesktopApi["getAgentDefaults"];
  getAgentMemoryLimitPreference: BINDERDesktopApi["getAgentMemoryLimitPreference"];
  getAnalyticsPreference: BINDERDesktopApi["getAnalyticsPreference"];
  getAppBehaviorPreference: BINDERDesktopApi["getAppBehaviorPreference"];
  getApprovalAutomation: BINDERDesktopApi["getApprovalAutomation"];
  getBusyMessageModePreference: BINDERDesktopApi["getBusyMessageModePreference"];
  getExternalLinkPreference: BINDERDesktopApi["getExternalLinkPreference"];
  listExternalLinkBrowsers: BINDERDesktopApi["listExternalLinkBrowsers"];
  chooseExternalLinkApp: BINDERDesktopApi["chooseExternalLinkApp"];
  onExternalLinkFallback: BINDERDesktopApi["onExternalLinkFallback"];
  getRemoteNetworkRoute: BINDERDesktopApi["getRemoteNetworkRoute"];
  getRemoteSessionReusePreference: BINDERDesktopApi["getRemoteSessionReusePreference"];
  onAgentMemoryLimitPreference: BINDERDesktopApi["onAgentMemoryLimitPreference"];
  onAnalyticsPreference: BINDERDesktopApi["onAnalyticsPreference"];
  onApprovalAutomation: BINDERDesktopApi["onApprovalAutomation"];
  onOpenSettings: BINDERDesktopApi["onOpenSettings"];
  onOpenUpdateSettings: BINDERDesktopApi["onOpenUpdateSettings"];
  setAnalyticsPreference: BINDERDesktopApi["setAnalyticsPreference"];
  setAppBehaviorPreference: BINDERDesktopApi["setAppBehaviorPreference"];
  setExternalLinkPreference: BINDERDesktopApi["setExternalLinkPreference"];
  setRemoteNetworkRoute: BINDERDesktopApi["setRemoteNetworkRoute"];
  setRemoteSessionReusePreference: BINDERDesktopApi["setRemoteSessionReusePreference"];
  agent: Pick<
    BINDERDesktopApi["agent"],
    "listAgents" | "updateAgent" | "listAgentNotificationLevels" | "setAgentNotificationLevel" | "onScopedEvent"
  >;
  dynamicIsland: Pick<
    BINDERDesktopApi["dynamicIsland"],
    "getBuiltInDisplayGeometry" | "getPreference" | "onPreference" | "setPreference" | "setXWayland"
  >;
  notifications: Pick<BINDERDesktopApi["notifications"], "getPreference" | "openSettings" | "setPreference" | "test">;
  update: Pick<BINDERDesktopApi["update"], "getPreference" | "onPreference" | "setPreference">;
}

/** Read on each call: tests and stories replace `window.openbot` per case. */
export function settingsPort(): SettingsPort {
  return window.openbot;
}
