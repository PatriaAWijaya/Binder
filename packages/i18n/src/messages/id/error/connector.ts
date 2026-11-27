import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/connector";

export const messages = {
  "error.connector.githubUnavailable": "Build BINDER ini tidak punya GitHub App.",
  "error.connector.githubDenied": "Masuk GitHub ditolak.",
  "error.connector.githubCodeExpired": "Kode GitHub kedaluwarsa. Hubungkan GitHub lagi.",
  "error.connector.githubDeviceFlowDisabled": "GitHub App tidak mengizinkan masuk perangkat.",
  "error.connector.githubClientUnknown": "GitHub tidak mengenal Client ID GitHub App ini.",
  "error.connector.githubUnexpected": "GitHub mengirim jawaban yang tidak terduga: {detail}",
  "error.connector.githubUnreachable": "BINDER tidak dapat menjangkau GitHub: {detail}",
  "error.connector.githubExpired": "Koneksi GitHub kedaluwarsa. Hubungkan GitHub lagi.",
  "error.connector.githubFileUnreadable": "Berkas koneksi GitHub tidak dapat dibaca.",
  "error.connector.githubFileTooLarge": "Berkas koneksi GitHub terlalu besar.",
  "error.connector.linkDenied": "Masuk Link ditolak.",
  "error.connector.linkCodeExpired": "Masuk Link kedaluwarsa. Hubungkan Link lagi.",
  "error.connector.linkUnexpected": "Link mengirim jawaban yang tidak terduga: {detail}",
  "error.connector.linkUnreachable": "BINDER tidak dapat menjangkau Link: {detail}",
  "error.connector.linkExpired": "Koneksi Link kedaluwarsa. Hubungkan Link lagi.",
  "error.connector.linkNotConnected": "Link belum terhubung. Hubungkan di Pengaturan Server > Vault > Cards.",
  "error.connector.linkNoCard": "Akun Link tidak punya kartu. Tambah kartu di Link.",
  "error.connector.linkFileUnreadable": "Berkas koneksi Link tidak dapat dibaca.",
  "error.connector.linkFileTooLarge": "Berkas koneksi Link terlalu besar.",
  "error.connector.onePasswordCliMissing":
    "BINDER tidak dapat menemukan CLI 1Password. Pasang lalu nyalakan integrasinya di aplikasi 1Password, atau pakai token akun layanan.",
  "error.connector.onePasswordCliInstallFailed":
    "BINDER tidak dapat memasang CLI 1Password. Periksa koneksi internet, lalu coba lagi.",
  "error.connector.onePasswordCliSignedOut":
    "CLI 1Password belum masuk. Nyalakan integrasinya di aplikasi 1Password, lalu hubungkan lagi.",
  "error.connector.onePasswordAppUnreachable":
    "BINDER tidak dapat menjangkau aplikasi 1Password. Buka 1Password lalu buka kuncinya. Di Settings > Developer, pastikan “Integrate with 1Password CLI” aktif. Lalu coba lagi.",
  "error.connector.onePasswordCliFailed": "CLI 1Password gagal: {detail}",
  "error.connector.onePasswordCliForbidden":
    "Akun 1Password Anda tidak mengizinkan Anda membuat brankas bersama atau akun layanan. Minta izin ini ke pemilik atau administrator akun, atau minta token akun layanan lalu klik “Use token”.",
  "error.connector.onePasswordUnexpected": "1Password mengirim jawaban yang tidak terduga: {detail}",
  "error.connector.onePasswordTokenRejected": "1Password tidak menerima token akun layanan.",
  "error.connector.onePasswordUnreachable":
    "BINDER tidak dapat menjangkau 1Password. Periksa koneksi internet, lalu coba lagi.",
  "error.connector.onePasswordRateLimited":
    "1Password menerima terlalu banyak permintaan. Tunggu beberapa menit, lalu coba lagi.",
  "error.connector.onePasswordNoVault":
    "Akun layanan tidak dapat membaca brankas. Beri akses ke brankas, lalu coba lagi.",
  "error.connector.onePasswordFileUnreadable": "Berkas koneksi 1Password tidak dapat dibaca.",
  "error.connector.onePasswordFileTooLarge": "Berkas koneksi 1Password terlalu besar.",
  "error.connector.bitwardenFailed":
    "Tidak dapat membaca Bitwarden. Pasang CLI bw, masuk, buka kuncinya, lalu buat satu folder bernama Shared with BINDER. Hubungkan dengan kunci sesi baru.",
  "error.connector.bitwardenCliMissing":
    "BINDER tidak dapat menemukan CLI Bitwarden. Pasang bw, pastikan berjalan di terminal baru, lalu hubungkan lagi.",
  "error.connector.bitwardenFolderMissing":
    "Bitwarden harus punya tepat satu folder bernama Shared with BINDER. Buat atau hapus yang berlebih, lalu hubungkan lagi.",
  "error.connector.bitwardenHostInput":
    "Masukkan alamat server HTTPS, client_id dan client_secret kunci API, dan kata sandi utama.",
  "error.connector.bitwardenHostFailed":
    "Tidak dapat membuka Bitwarden di company ini. Periksa alamat server, kunci API, dan kata sandi utama, dan pastikan satu folder bernama Shared with BINDER. Lalu hubungkan lagi.",
  "error.connector.bitwardenCliInstallFailed":
    "Tidak dapat memasang CLI Bitwarden di server ini. Periksa koneksi jaringannya, lalu hubungkan lagi.",
  "error.connector.bitwardenFileUnreadable": "Berkas koneksi Bitwarden tidak dapat dibaca.",
  "error.connector.passwordManagerUnknown": "BINDER tidak mengenal pengelola kata sandi ini.",
  "error.connector.passwordManagerMethod": "Pengelola kata sandi ini tidak dapat terhubung dengan cara ini.",
  "error.connector.passwordManagerNoSignIn": "Tidak ada halaman masuk yang terbuka. Hubungkan lagi.",
  "error.connector.protonPassFailed": "Tidak dapat menghubungkan Proton Pass. Hubungkan lagi.",
  "error.connector.protonPassCliInstallFailed":
    "Tidak dapat memasang CLI Proton Pass. Periksa koneksi jaringan, lalu hubungkan lagi.",
  "error.connector.protonPassPlan":
    "Paket Proton Anda tidak mengizinkan CLI Proton Pass. Ubah paket, lalu hubungkan lagi.",
  "error.connector.protonPassExpired": "Akses Proton Pass berakhir. Hubungkan lagi.",
  "error.connector.protonPassKeyInvalid": "Masukkan kunci akses Proton Pass yang diawali pst_.",
  "error.connector.protonPassExtraPassword": "Kata sandi tambahan tidak benar. Masukkan lagi.",
  "error.connector.protonPassExtraPasswordNotAsked": "Proton Pass tidak meminta kata sandi tambahan.",
  "error.connector.protonPassFileUnreadable": "Berkas koneksi Proton Pass tidak dapat dibaca.",
  "error.connector.protonPassSignInTimeout": "Masuk Proton terlalu lama. Hubungkan lagi.",
  "error.connector.protonPassSetupFailed":
    "Tidak dapat membuat brankas Shared with BINDER atau kunci aksesnya di Proton Pass. Hubungkan lagi.",
} as const satisfies PartialTranslation<typeof source>;
