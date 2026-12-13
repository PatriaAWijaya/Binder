import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/host";

export const messages = {
  "error.host.iceServersMissing": "Remote Signal belum memberi server ICE.",
  "error.host.keyRotationUnavailable": "Server ini tidak dapat mengganti kuncinya tanpa layanan akun.",
  "error.host.keyRotationRefused": "Layanan akun tidak menerima kunci server baru. Kunci saat ini tetap dipakai.",
  "error.host.webRtcNotConfigured": "Layanan host WebRTC tidak dikonfigurasi.",
  "error.host.runtimeNotInstalled": "Runtime desktop jarak jauh tidak terpasang.",
  "error.host.setupUnavailable": "Penyiapan izin tidak tersedia.",
  "error.host.accountChangedDuringUpdate": "Akun yang masuk berubah saat server ini diperbarui.",
  "error.host.nameBeforePublish": "Beri nama BINDER ini sebelum menerbitkannya.",
  "error.host.memberNotFound": "Anggota jarak jauh tidak ada.",
  "error.host.publishBeforeInvite": "Buat BINDER ini publik sebelum membuat undangan.",
  "error.host.teamAccessUnavailable": "Akses tim Anda tidak tersedia.",
  "error.host.ownerIdentityUnavailable": "Identitas pemilik host tidak tersedia.",
  "error.host.reserveAddressFailed": "Tidak dapat memesan alamat publik.",
  "error.host.publishFailed": "BINDER ini tidak dapat diterbitkan.",
  "error.host.mobileConnectPublishFailed": "BINDER ini tidak dapat diterbitkan untuk Mobile Connect.",
  "error.host.mobileConnectHostChanged": "Host Mobile Connect berubah. Coba lagi.",
  "error.host.mobileConnectHostMismatch": "Akun Anda punya kunci berbeda untuk server ini. Coba lagi.",
  "error.host.noServer": "Komputer ini tidak punya server untuk diubah.",
  "error.host.identityLocalOnly": "Nama dan logo server hanya dapat diubah di komputer yang menjalankannya.",
  "error.host.timezoneInvalid": "Zona waktu ini tidak dikenal.",
  "error.host.turnLimitInvalid": "Batas thread ini tidak valid.",
  "error.host.maintenanceInterrupted":
    "Pemeliharaan host terputus. Verifikasi aplikasi lalu reset state host sebelum mencoba lagi.",
  "error.host.updateFailed":
    "Pembaruan host gagal saat {phase}. Verifikasi kepemilikan bundle, penandatanganan, status tenant, dan ruang disk kosong sebelum mereset state.",
  "error.host.tenantsNotIdle": "Tenant tidak tetap idle selama lima menit dalam dua jam.",
  "error.host.tenantShutdownTimeout": "Shutdown tenant kehabisan waktu. Tidak ada penggantian aplikasi yang dimulai.",
  "error.host.tenantHealthMissing":
    "Laporan kesehatan tenant hilang atau tidak sehat sesudah restart. Periksa sesi tenant sebelum pembaruan lain.",
  "error.host.sharedInstructionsInvalid": "Teks ini tidak valid atau terlalu panjang.",
  "error.host.personalityInvalid": "Gaya respons ini tidak dikenal.",
} as const satisfies PartialTranslation<typeof source>;
