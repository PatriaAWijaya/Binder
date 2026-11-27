import type { BINDERDesktopApi } from "@openbot/contracts/ipc";

/**
 * What provider state reaches in main: connecting, signing in and refreshing providers, and the
 * runtimes BINDER installs for them, on this computer or on a host the account administers.
 */
export interface ProvidersPort {
  cancelProviderCodeLogin: BINDERDesktopApi["cancelProviderCodeLogin"];
  connectProvider: BINDERDesktopApi["connectProvider"];
  connectProviderInMainlandChina: BINDERDesktopApi["connectProviderInMainlandChina"];
  cancelProviderSignIn: BINDERDesktopApi["cancelProviderSignIn"];
  refreshAgentProviders: BINDERDesktopApi["refreshAgentProviders"];
  setProviderOn: BINDERDesktopApi["setProviderOn"];
  restartProvider: BINDERDesktopApi["restartProvider"];
  cancelProviderRestart: BINDERDesktopApi["cancelProviderRestart"];
  chooseInstalledCli: BINDERDesktopApi["chooseInstalledCli"];
  startProviderCodeLogin: BINDERDesktopApi["startProviderCodeLogin"];
  providerRuntimes: BINDERDesktopApi["providerRuntimes"];
  connectProviderAccount: BINDERDesktopApi["connectProviderAccount"];
  connectProviderAccountKey: BINDERDesktopApi["connectProviderAccountKey"];
  cancelProviderAccountSignIn: BINDERDesktopApi["cancelProviderAccountSignIn"];
  renameProviderAccount: BINDERDesktopApi["renameProviderAccount"];
  removeProviderAccount: BINDERDesktopApi["removeProviderAccount"];
  setProviderAccountPool: BINDERDesktopApi["setProviderAccountPool"];
  signOutProvider: BINDERDesktopApi["signOutProvider"];
  providerUsageResets: BINDERDesktopApi["providerUsageResets"];
  resetProviderUsage: BINDERDesktopApi["resetProviderUsage"];
  /** The same, for the host of a joined server the account administers. */
  providerAdmin: BINDERDesktopApi["providerAdmin"];
}

/** Read on each call: tests and stories replace `window.openbot` per case. */
export function providersPort(): ProvidersPort {
  return window.openbot;
}
