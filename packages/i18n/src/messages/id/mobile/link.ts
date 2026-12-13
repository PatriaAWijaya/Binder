import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/link";

export const messages = {
  "mobile.link.connectFailed": "BINDER tidak dapat terhubung. Coba lagi.",
  "mobile.link.invite.signInTitle": "Masuk untuk gabung ke server ini",
  "mobile.link.invite.signInDescription":
    "Pindai kode QR di BINDER pada komputer Anda. Lalu Anda dapat meninjau undangan.",
  "mobile.link.invite.cancel": "Batalkan undangan",
  "mobile.link.pairing.title": "Hubungkan ponsel ini",
  "mobile.link.pairing.alreadySignedIn": "Anda sudah masuk. Keluar di Pengaturan sebelum menghubungkan akun lain.",
  "mobile.link.pairing.description": "Lanjutkan hanya bila Anda meminta tautan Mobile Connect ini dari desktop Anda.",
  "mobile.link.pairing.accountService":
    "Tautan ini terhubung ke layanan akun di {origin}, bukan ke layanan akun BINDER.",
  "mobile.link.pairing.connect": "Hubungkan",
  "mobile.link.plugin.title": "Buka halaman plugin",
  "mobile.link.plugin.description": "Lihat plugin ini di situs web BINDER.",
  "mobile.link.plugin.openFailed": "Halaman plugin tidak dapat dibuka.",
  "mobile.link.plugin.view": "Lihat plugin",
  "mobile.link.unavailable.title": "Tautan tidak tersedia",
  "mobile.link.unavailable.description": "Tautan ini tidak valid, sudah tidak tersedia, atau tidak didukung di ponsel.",
  "mobile.link.unavailable.home": "Ke beranda",
  "mobile.link.template.signInTitle": "Masuk untuk menambah agen ini",
  "mobile.link.template.signInDescription":
    "Pindai kode QR di BINDER pada komputer Anda. Lalu Anda dapat meninjau agen sebelum menambahkannya.",
  "mobile.link.template.loading": "Memuat agen…",
  "mobile.link.template.creator": "Oleh {name}",
  "mobile.link.template.section.instructions": "Instruksi",
  "mobile.link.template.section.skills": "Skill",
  "mobile.link.template.section.noSkills": "Tidak ada skill.",
  "mobile.link.template.section.routines": "Rutinitas",
  "mobile.link.template.section.noRoutines": "Tidak ada rutinitas.",
  "mobile.link.template.skill.local": "Skill lokal (hanya SKILL.md)",
  "mobile.link.template.skill.marketplace": "Skill Marketplace, versi {version}",
  "mobile.link.template.server.title": "Tambah ke server",
  "mobile.link.template.server.footer": "Hanya server tempat Anda menjadi pemilik atau admin yang tercantum.",
  "mobile.link.template.server.updateRequired": "Perbarui BINDER di server ini untuk menambah agen bersama.",
  "mobile.link.template.server.none": "Anda harus menjadi pemilik atau admin server untuk menambah agen bersama.",
  "mobile.link.template.install.action": "Tambah agen",
  "mobile.link.template.install.pending": "Menambahkan…",
  "mobile.link.template.install.failed": "Agen tidak dapat ditambahkan.",
  "mobile.link.template.notFound.title": "Agen tidak ditemukan",
  "mobile.link.template.notFound.description": "Agen bersama ini tidak ada, atau pembuatnya membatalkan publikasinya.",
  "mobile.link.template.error.title": "Agen tidak dapat dimuat",
  "mobile.link.template.error.loadFailed": "Agen bersama tidak dapat dibaca. Coba lagi.",
  "mobile.link.template.error.unsupported":
    "Server ini tidak dapat menambah agen bersama. Perbarui BINDER di komputer yang menjalankan server.",
} as const satisfies PartialTranslation<typeof source>;
