import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/app";

export const messages = {
  "error.app.externalLinkProtocol": "Hanya tautan HTTP(S) yang dapat dibuka di browser eksternal.",
  "error.app.notificationsUnsupported": "Sistem ini tidak mendukung notifikasi desktop.",
  "error.app.notificationSettingsMissing": "Sistem ini tidak punya halaman pengaturan notifikasi.",
  "error.app.notReady": "BINDER belum siap.",
  "error.app.macSecureStorageUnavailable": "Penyimpanan aman macOS tidak tersedia.",
  "error.app.secretStorageUnavailable": "Penyimpanan rahasia sistem tidak tersedia.",
  "error.app.remoteIdentityUnavailable": "Identitas host jarak jauh tidak tersedia.",
  "error.app.iceServersMissing": "Remote Signal belum memberi server ICE.",
  "error.app.finishLocalTest": "Selesaikan dulu uji lokal sebelum mengganti tampilan.",
} as const satisfies PartialTranslation<typeof source>;
