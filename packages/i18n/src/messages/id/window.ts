import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/window";

export const messages = {
  // Native window titles.
  "window.localHostTitle": "Host Lokal BINDER",
  "window.localClientTitle": "Klien Lokal BINDER",
  "window.computerUsePermissionTitle": "Nyalakan Kendali Komputer",
} as const satisfies PartialTranslation<typeof source>;
