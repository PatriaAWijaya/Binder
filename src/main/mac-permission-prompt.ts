// Asks macOS for a Computer Use permission from this process, before System Settings opens.

import type { MacPermissionId } from "@openbot/contracts/ipc";
import { desktopCapturer, systemPreferences } from "electron";

/**
 * Triggers the native macOS prompt for one Computer Use permission, from this process.
 *
 * macOS attributes the grant to the process that asks. Opening System Settings alone never
 * prompts, so without this BINDER never appears in the pane the user is sent to. The pane stays
 * as the way back: a user who closes the prompt, or whose "not granted" answer is already stored
 * for the life of this process, grants it there instead.
 *
 * Screen Recording has no ask call of its own: the first screen capture is what makes macOS ask,
 * so the sources this call returns are discarded. Accessibility asks through
 * `isTrustedAccessibilityClient` with prompting on.
 */
export async function promptMacPermission(permission: MacPermissionId): Promise<void> {
  if (process.platform !== "darwin") return;
  if (permission === "screen-recording") {
    await desktopCapturer.getSources({ types: ["screen"] });
    return;
  }
  systemPreferences.isTrustedAccessibilityClient(true);
}
