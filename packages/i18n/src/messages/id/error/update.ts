import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/update";

export const messages = {
  "error.update.unsupported": "Pembaruan tersedia di build desktop yang terpasang.",
  "error.update.notReady": "Pembaruan belum siap dipasang.",
  "error.update.restartFailed": "BINDER tidak dapat memulai ulang untuk memasang pembaruan.",
  "error.update.downloadStalled": "Unduhan pembaruan berhenti merespons. Coba lagi.",
  "error.update.installFailed": "Tidak dapat memasang pembaruan. Keluar lalu buka lagi BINDER, lalu coba lagi.",
  "error.update.downloadFailed": "Tidak dapat mengunduh pembaruan. Coba lagi.",
  "error.update.checkFailed": "Tidak dapat memeriksa pembaruan. Coba lagi.",
  "error.update.checkStalled": "Pemeriksaan pembaruan berhenti merespons. Coba lagi.",
  "error.update.checkOffline":
    "Tidak dapat menjangkau layanan pembaruan. Periksa koneksi internet Anda, lalu coba lagi.",
  "error.update.checkUnavailable":
    "Layanan pembaruan tidak menjawab. BINDER mencoba lagi sendiri dalam beberapa menit.",
  "error.update.checkNoRelease":
    "Tidak ada pembaruan terbitan yang ditemukan untuk platform ini. BINDER mencoba lagi sendiri dalam beberapa menit.",
  "error.update.managedByNix": "Nix memasang pembaruan untuk salinan BINDER ini. Perbarui dengan Nix.",
  "error.update.managedByHost":
    "Pembaruan di Mac ini dipasang oleh host. Pembaruan tetap siap sampai pemeliharaan host berjalan.",
  "error.update.siblingSession":
    "Sesi BINDER lain masih berjalan dari aplikasi ini. Hentikan dulu BINDER di tiap akun pengguna macOS lain, lalu pasang lagi pembaruannya.",
  "error.update.siblingSessionSameAccount":
    "Proses BINDER lain masih berjalan di akun pengguna ini. Keluar, lalu pasang lagi pembaruannya.",
  "error.update.siblingCheckFailed": "Tidak dapat memverifikasi sesi BINDER lain. Coba lagi sebelum memasang.",
  "error.update.readOnlyLocation":
    "BINDER tidak dapat memasang pembaruan dari lokasi ini. Keluar dari BINDER. Di Finder, seret BINDER ke folder Applications (bila sudah ada di sana, seret keluar lalu kembali). Lalu buka BINDER dan pasang lagi pembaruannya.",
  "error.update.appImageMissing":
    "BINDER tidak dapat memasang pembaruan karena berkas AppImage-nya dipindah, diganti nama, atau diganti. Keluar dari BINDER, lalu buka lagi berkas AppImage.",
  "error.update.appImageReadOnly":
    "BINDER tidak dapat memasang pembaruan di folder berkas AppImage-nya. Keluar dari BINDER, pindah berkas AppImage ke folder di folder home Anda, lalu buka dan pasang lagi pembaruannya.",
  "error.update.remoteDisabled": "Pembaruan dari admin server dimatikan di komputer ini.",
  "error.update.restartStarted": "BINDER sudah memulai ulang untuk memasang pembaruan.",
  "error.update.alreadyRestarting": "BINDER sudah memulai ulang.",
} as const satisfies PartialTranslation<typeof source>;
