import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/computerUse";

export const messages = {
  "status.computerUse.driverNotStarted": "Driver Kendali Komputer tidak dimulai. {reason}",
  "status.computerUse.driverStoppedBeforeAnswer": "Driver Kendali Komputer berhenti sebelum dapat menjawab.",
  "status.computerUse.driverNoAnswer": "Driver Kendali Komputer tidak menjawab. {reason}",
  "status.computerUse.driverStopped": "Driver Kendali Komputer berhenti.",
  "status.computerUse.unsupported": "Kendali Komputer tersedia di macOS, Windows, dan Linux.",
  "status.computerUse.driverMissing": "Build BINDER ini tidak membawa driver Kendali Komputer.",
  "status.computerUse.progressActing": "Memakai aplikasi di komputer ini…",
  "status.computerUse.progressDeciding": "Memutuskan langkah berikutnya di aplikasi…",
} as const satisfies PartialTranslation<typeof source>;
