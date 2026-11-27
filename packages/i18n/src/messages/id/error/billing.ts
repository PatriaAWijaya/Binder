import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/billing";

export const messages = {
  "error.billing.lifecycleFailed": "Paket company tidak dapat diubah. Segarkan Billing lalu coba lagi.",
  "error.billing.confirmMismatch": "Ketik nama company untuk menghapusnya.",
  "error.billing.restartBusy": "Company tidak dapat memulai ulang sekarang. Coba lagi dalam satu menit.",
  "error.billing.restartUnavailable": "Company ini tidak dapat memulai ulang dari sini. Hubungi dukungan.",
  "error.billing.planRequired": "Paket company ini berakhir. Perpanjang untuk memulai company.",
  "error.billing.planSoldOut": "Paket ini habis terjual. Pilih paket lain.",
  "error.billing.storageUnavailable": "Penyimpanan ini tidak tersedia untuk company ini.",
  "error.billing.storagePaymentFailed": "Pembayaran penyimpanan gagal. Perbarui metode pembayaran lalu coba lagi.",
  "error.billing.licenseExists": "Akun ini sudah punya lisensi. Ubah saja penggunanya.",
  "error.billing.licenseCurrency": "Lisensi harus memakai mata uang paket Anda yang lain.",
  "error.billing.planCurrency": "Paket baru harus memakai mata uang paket Anda yang lain.",
  "error.billing.licenseUsersInUse":
    "Lisensi tidak dapat punya pengguna lebih sedikit dari orang yang memakainya sekarang.",
  "error.billing.licensePaymentFailed":
    "Pembayaran untuk pengguna tambahan gagal. Perbarui metode pembayaran lalu coba lagi.",
  "error.billing.licenseUnavailable": "Lisensi tidak tersedia sekarang.",
  "error.billing.licenseOneUser": "Lisensi ini untuk 1 pengguna. Ubah ke Team untuk menambah pengguna.",
  "error.billing.licensePlanChange": "Lisensi ini tidak dapat berubah ke paket itu. Batalkan lalu beli paket baru.",
  "error.billing.noLicense": "Akun ini tidak punya lisensi.",
  "error.billing.countryRequired":
    "Beri negara penagihan Anda sebelum membayar. Perbarui BINDER untuk melakukan ini, lalu coba lagi.",
  "error.billing.detailsInvalid": "Periksa negara dan ID VAT. ID VAT harus salah satu dari negara yang dipilih.",
  "error.billing.vatIdInvalid":
    "Sistem VAT Uni Eropa tidak mengenal ID VAT ini. Periksa nomornya, atau lanjutkan tanpa ID VAT.",
  "error.billing.vatIdUnverified":
    "Sistem VAT Uni Eropa tidak dapat memeriksa ID VAT sekarang. Coba lagi nanti, atau lanjutkan tanpa ID VAT.",
  "error.billing.vatUnavailable": "Pembayaran tidak tersedia sekarang. Coba lagi nanti.",
  "error.billing.invalidRequest": "Permintaan penagihan tidak valid.",
  "error.billing.invalidResponse": "Respons penagihan tidak valid.",
  "error.billing.notStripePage": "Halaman penagihan bukan halaman Stripe.",
} as const satisfies PartialTranslation<typeof source>;
