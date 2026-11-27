import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/storage";

export const messages = {
  "error.storage.unsupported": "Penyimpanan tidak didukung oleh server ini.",
  "error.storage.agentMissing": "Agen tidak ada.",
  "error.storage.unreadableFile": "BINDER tidak dapat membaca {path}. Berkas rusak.",
} as const satisfies PartialTranslation<typeof source>;
