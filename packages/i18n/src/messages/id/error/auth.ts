import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/auth";

export const messages = {
  "error.auth.serviceUnavailable":
    "BINDER tidak dapat menjangkau layanan akun. Periksa apakah API berjalan, lalu coba lagi.",
  "error.auth.networkBlocked":
    "Firewall atau proxy di jaringan ini memblokir BINDER menjangkau {host}. Minta administrator jaringan Anda mengizinkan {host}, lalu coba lagi.",
  "error.auth.signInFirst": "Masuk dulu ke BINDER.",
  "error.auth.signInRequired": "Masuk diperlukan.",
  "error.auth.chatColorUnavailable": "Layanan akun belum mendukung warna chat. Coba lagi nanti.",
  "error.auth.accountChangedDuringRegister": "Akun yang masuk berubah saat server ini didaftarkan.",
  "error.auth.hostCredentialUnavailable": "Kredensial host jarak jauh tidak tersedia. Daftarkan lagi hostnya.",
  "error.auth.codeNotVerified": "Kode masuk tidak dapat diverifikasi.",
  "error.auth.serviceError": "Layanan akun mengembalikan kesalahan.",
  "error.auth.serviceUnreachable": "BINDER tidak dapat menjangkau layanan akun. Periksa koneksi Anda, lalu coba lagi.",
  "error.auth.serviceTimeout": "Layanan akun tidak menjawab tepat waktu. Coba lagi.",
  "error.auth.serviceStatus": "Layanan akun mengembalikan kesalahan ({status}). Coba lagi nanti.",
  "error.auth.invalidHostedServer": "Layanan akun mengembalikan server yang dihosting tidak valid.",
  "error.auth.invalidServerClaim": "Layanan akun mengembalikan klaim server yang tidak valid.",
  "error.auth.invalidAccountDeletion": "Layanan akun mengembalikan status penghapusan akun yang tidak valid.",
  "error.auth.codeNotSent": "BINDER tidak dapat mengirim kode masuk.",
  "error.auth.emailUndeliverable": "Email ke alamat ini ditolak. Periksa alamatnya atau gunakan email lain.",
  "error.auth.deliveryTimeout":
    "BINDER tidak dapat mengonfirmasi pengiriman tepat waktu. Kode mungkin masih sampai; periksa pengiriman sebelum mengirim lagi.",
  "error.auth.deliveryInterrupted":
    "Koneksi berakhir sebelum BINDER mengonfirmasi pengiriman. Periksa pengiriman agar tidak mengirim kode lain.",
  "error.auth.deliveryUnknown":
    "BINDER tidak dapat mengonfirmasi apakah kode masuk terkirim. Periksa pengiriman sebelum mengirim lagi.",
  "error.auth.companySignInFailed": "Masuk perusahaan tidak selesai. Coba lagi.",
  "error.auth.companySignInCancelled": "Masuk perusahaan dibatalkan.",
  "error.auth.companySignInTimeout": "Masuk perusahaan terlalu lama. Buka lagi halaman masuknya.",
  "error.auth.companySignInRefused": "Masuk di perusahaan Anda dibatalkan atau ditolak.",
  "error.auth.companySignInDomainMismatch": "Akun perusahaan punya email di domain yang tidak ada di penyiapan.",
  "error.auth.companySignInAccountDisabled": "Perusahaan Anda mematikan akun ini. Tanya administrator Anda.",
  "error.auth.companySignInOff": "Masuk perusahaan mati untuk email ini.",
  "error.auth.companySignInEmailMissing": "Akun perusahaan Anda tidak memberi alamat email terverifikasi.",
  "error.auth.companySignInUnavailable": "BINDER ini tidak dapat membuka browser untuk masuk perusahaan.",
  "error.auth.companySignInProviderRejected": "Penyedia tidak menerima client ID atau secret.",
  "error.auth.companySignInTokenInvalid": "Penyedia memberi masuk yang tidak dapat diperiksa BINDER.",
  "error.auth.companySignInProviderUnreachable": "Penyedia masuk perusahaan tidak menjawab.",
  "error.auth.companySignInDomainTaken": "Salah satu domain ini sudah masuk lewat company lain.",
  "error.auth.companySignInNoServer": "Mulai company ini sebelum menyiapkan masuk perusahaan.",
} as const satisfies PartialTranslation<typeof source>;
