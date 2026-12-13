import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/kind";

export const messages = {
  "error.kind.network": "Tidak dapat terhubung. Periksa koneksi Anda lalu coba lagi.",
  "error.kind.timeout": "Permintaan terlalu lama. Periksa apakah tindakan selesai sebelum mencoba lagi.",
  "error.kind.storage":
    "Ruang penyimpanan tidak cukup. Kosongkan ruang di komputer yang menjalankan BINDER, lalu coba lagi.",
  "error.kind.filePermission":
    "BINDER tidak punya izin untuk menyelesaikan tindakan ini. Periksa izin berkas atau folder, lalu coba lagi.",
  "error.kind.notFound":
    "Berkas atau folder yang diperlukan tidak dapat ditemukan. Pulihkan atau pilih yang lain, lalu coba lagi.",
  "error.kind.readOnly": "Folder ini hanya-baca. Pilih folder yang dapat Anda tulis, lalu coba lagi.",
  "error.kind.conflict": "Item dengan nama ini sudah ada. Pilih nama lain, lalu coba lagi.",
  "error.kind.auth": "Autentikasi gagal. Periksa akun atau koneksi server Anda, lalu coba lagi.",
  "error.kind.permission": "Anda tidak punya izin untuk menyelesaikan tindakan ini. Minta akses ke pemilik.",
  "error.kind.rateLimit": "Terlalu banyak permintaan. Tunggu sebentar, lalu coba lagi.",
  "error.kind.service": "Layanan tidak tersedia. Tunggu sebentar, lalu coba lagi.",
  "error.kind.clock":
    "Koneksi aman gagal karena tanggal atau waktu di komputer yang menjalankan BINDER kemungkinan salah. Perbaiki tanggal dan waktu, lalu coba lagi.",
  "error.kind.interrupted": "Koneksi tertutup sebelum jawaban selesai. Kirim pesan Anda lagi.",
} as const satisfies PartialTranslation<typeof source>;
