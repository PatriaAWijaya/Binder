import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/computerUse";

export const messages = {
  "error.computerUse.noAppToDrag": "Build BINDER ini tidak punya aplikasi untuk diseret.",
  "error.computerUse.helpWindowChanged": "Jendela bantuan izin berubah sebelum seretan dimulai.",
  "error.computerUse.noAppToShow": "Build BINDER ini tidak punya aplikasi untuk ditampilkan.",
  "error.computerUse.noDriver": "Komputer ini tidak punya driver Kendali Komputer.",
  "error.computerUse.socketPathTooLong":
    "Path soket Kendali Komputer {length} karakter, dan sistem ini mengizinkan {limit}.",
  "error.computerUse.socketDirectoryNotDirectory": "Direktori soket Kendali Komputer {path} bukan direktori.",
  "error.computerUse.socketDirectoryOtherOwner": "Direktori soket Kendali Komputer {path} milik pengguna lain.",
  "error.computerUse.socketDirectoryShared": "Direktori soket Kendali Komputer {path} terbuka untuk pengguna lain.",
  "error.computerUse.socketNotReady": "Tidak menerima koneksi dalam {seconds} detik. {reason}",
} as const satisfies PartialTranslation<typeof source>;
