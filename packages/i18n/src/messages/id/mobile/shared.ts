import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/shared";

export const messages = {
  "mobile.shared.crop.choose": "Pilih",
  "mobile.shared.crop.label": "Potong foto",
  "mobile.shared.crop.hint": "Seret untuk memindah foto. Cubit untuk mengubah skalanya.",
  "mobile.shared.splash.loading": "Memuat akun",
  "mobile.shared.photo.openFailed": "Foto ini tidak dapat dibuka. Coba lagi.",
  "mobile.shared.photo.tooLarge": "BINDER tidak dapat membuat foto ini cukup kecil. Pilih foto yang lebih sederhana.",
  "mobile.shared.save.changes": "Simpan perubahan",
  "mobile.shared.permission.openSettings": "Buka Pengaturan",
  "mobile.shared.permission.notNow": "Nanti saja",
  "mobile.shared.permission.camera.title": "Akses kamera nonaktif",
  "mobile.shared.permission.camera.body":
    "Aktifkan kamera untuk BINDER di Pengaturan untuk memindai kode dan mengambil foto.",
  "mobile.shared.permission.microphone.title": "Mikrofon nonaktif",
  "mobile.shared.permission.microphone.body":
    "Aktifkan mikrofon untuk BINDER di Pengaturan untuk mendikte dan berbicara.",
  "mobile.shared.permission.photos.title": "Akses foto nonaktif",
  "mobile.shared.permission.photos.body":
    "Aktifkan akses foto untuk BINDER di Pengaturan untuk menyimpan dan melampirkan foto.",
  "mobile.shared.permission.notifications.title": "Notifikasi nonaktif",
  "mobile.shared.permission.notifications.body":
    "Aktifkan notifikasi untuk BINDER di Pengaturan untuk menerima balasan dan permintaan.",
  "mobile.shared.permission.location.title": "Akses lokasi nonaktif",
  "mobile.shared.permission.location.body":
    "Aktifkan akses lokasi untuk BINDER di Pengaturan untuk membagikan lokasi Anda.",
  "mobile.shared.unavailable.permissionTitle": "Tidak tersedia untuk peran Anda",
  "mobile.shared.unavailable.permissionBody": "Tanyakan kepada pemilik atau admin server ini.",
  "mobile.shared.unavailable.updateTitle": "Server ini perlu diperbarui",
  "mobile.shared.unavailable.updateBody": "Perbarui BINDER di server ini untuk menggunakannya di ponsel Anda.",
  "mobile.shared.unavailable.offlineTitle": "Server ini offline",
  "mobile.shared.unavailable.offlineBody": "Ini akan tampil saat server terhubung.",
} as const satisfies PartialTranslation<typeof source>;
