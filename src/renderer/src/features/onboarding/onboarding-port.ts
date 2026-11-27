import type { BINDERDesktopApi } from "@openbot/contracts/ipc";

/**
 * What onboarding reaches in main: the saved setup, the preview of an invite before the user
 * joins, the browser for the Terms of Service and the Privacy Policy, and the first value of the
 * analytics box.
 */
export interface OnboardingPort {
  getSetupState: BINDERDesktopApi["getSetupState"];
  saveSetup: BINDERDesktopApi["saveSetup"];
  onSetupState: BINDERDesktopApi["onSetupState"];
  servers: Pick<BINDERDesktopApi["servers"], "previewInvite">;
  openUrl: BINDERDesktopApi["openUrl"];
  getAnalyticsDefault: BINDERDesktopApi["getAnalyticsDefault"];
}

/** Read on each call: tests and stories replace `window.openbot` per case. */
export function onboardingPort(): OnboardingPort {
  return window.openbot;
}
