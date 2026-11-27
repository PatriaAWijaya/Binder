import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/host";

export const messages = {
  "status.host.registered": "Mendaftarkan BINDER ini untuk akses WebRTC.",
  "status.host.keyRotated": "Kunci server berubah. Perangkat yang dipasangkan tetap terpasang.",
  "status.host.identityUpdated": "Identitas server diperbarui.",
  "status.host.starting": "Memulai host WebRTC…",
  "status.host.ready": "BINDER ini siap untuk koneksi WebRTC.",
  "status.host.signalLost": "Perangkat lain tidak dapat menjangkau BINDER ini sekarang. Ia terhubung lagi.",
  "status.host.stopping": "Membuat BINDER ini privat…",
  "status.host.private": "BINDER ini privat.",
  "status.host.removed": "BINDER ini dihapus dari akun Anda. Terbitkan lagi untuk membagikannya.",
} as const satisfies PartialTranslation<typeof source>;
