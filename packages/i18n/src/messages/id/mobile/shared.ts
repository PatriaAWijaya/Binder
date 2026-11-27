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
} as const satisfies PartialTranslation<typeof source>;
