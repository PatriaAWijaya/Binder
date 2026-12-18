import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/plugin";

export const messages = {
  // The plugin page in the marketplace.
  "plugin.link.website": "Situs web",
  "plugin.link.privacyPolicy": "Kebijakan Privasi",
  "plugin.link.terms": "Ketentuan Layanan",
  "plugin.copyLink": "Salin tautan",
  "plugin.crmStudio.active": "CRM Studio berjalan",
  "plugin.crmStudio.inactive": "CRM Studio tidak berjalan",
  "plugin.crmStudio.failed": "CRM Studio tidak menjawab",
  "plugin.crmStudio.checking": "Memeriksa CRM Studio",
  "plugin.crmStudio.inactiveDescription":
    "CRM Studio tidak berjalan di komputer ini, jadi belum ada halaman Studio yang bisa dibuka. Nyalakan CRM Studio, lalu periksa lagi.",
  "plugin.crmStudio.failedDescription":
    "Ada aplikasi lain yang menjawab di port Studio, tetapi itu bukan CRM Studio. Tutup aplikasi itu atau nyalakan ulang CRM Studio, lalu periksa lagi.",
  "plugin.crmStudio.retry": "Periksa lagi",
  "plugin.crmStudio.connectionTitle": "Koneksi CRM Studio",
  "plugin.crmStudio.connectionBody":
    "CRM Studio punya aplikasi standalone sendiri. BINDER hanya terhubung: status daemon dan lisensi, serta enam MCP tools untuk agen. Dashboard, Database, Campaign, Chat, dan Setting ada di aplikasi standalone.",
  "plugin.crmStudio.daemonRunning": "Daemon: berjalan",
  "plugin.crmStudio.daemonStopped": "Daemon: belum berjalan. Buka aplikasi CRM Studio untuk menjalankannya.",
  "plugin.crmStudio.entitlementOwner": "Lisensi: akun owner, akses penuh",
  "plugin.crmStudio.entitlementActive": "Lisensi: aktif",
  "plugin.crmStudio.entitlementGrace": "Lisensi: masa tenggang",
  "plugin.crmStudio.entitlementExpired":
    "Lisensi: kedaluwarsa. Database tetap bisa dibaca dan diekspor di aplikasi standalone.",
  "plugin.crmStudio.entitlementNone": "Lisensi: belum aktif. Registrasi dan bayar di aplikasi standalone.",
  "plugin.crmStudio.mcpConnected": "MCP tools untuk agen: terhubung (6 plugin)",
  "plugin.crmStudio.mcpDisconnected": "MCP tools untuk agen: belum terhubung",
  "plugin.crmStudio.agentsTitle": "Agen",
  "plugin.crmStudio.agentWorking": "Bekerja",
  "plugin.crmStudio.agentIdle": "Siaga",
  "plugin.crmStudio.agentHidden": "Tersembunyi",
  "plugin.crmStudio.agentAccessLabel": "CRM Studio MCP untuk {name}",
  "plugin.crmStudio.agentAccessFailed": "Gagal menyimpan. Coba lagi.",
  "plugin.crmStudio.openStandalone": "Buka aplikasi CRM Studio",
  "plugin.crmStudio.downloadStandalone": "Unduh aplikasi CRM Studio",
  "plugin.crmStudio.openedStandalone":
    "Aplikasi CRM Studio dibuka. Selesaikan registrasi dan pembayaran di sana; enam MCP tools terhubung di sini sesudah lisensi aktif.",
  "plugin.crmStudio.installGuide":
    "Aplikasi CRM Studio belum terpasang di komputer ini. Pasang aplikasi standalone CRM Studio, lalu kembali ke sini. Registrasi dan pembayaran selesai di aplikasi itu sebelum menunya terbuka.",
  "plugin.crmStudio.verdictReady": "CRM Studio terhubung dan siap dipakai agenmu.",
  "plugin.crmStudio.verdictNotReady": "CRM Studio belum siap. Baris di bawah menyebut sebabnya dan tombol berikutnya.",
  "plugin.crmStudio.managerOwnerTitle": "CRM Studio Manager khusus akun owner",
  "plugin.crmStudio.managerOwnerBody":
    "Akunmu tidak bisa membuka Manager, jadi tidak ada yang perlu ditekan di sini. Minta owner membukanya, atau pakai CRM Studio di aplikasi standalone.",
  "plugin.askPrompt": "Tanya {name}: {prompt}",
  "plugin.section.skills": "Skill",
  "plugin.section.information": "Informasi",
  "plugin.info.developer": "Pengembang",
  "plugin.info.category": "Kategori",
  "plugin.info.version": "Versi",

  // The uninstall confirmation. {number} is a count that has no plural form here.
  "plugin.uninstallDialog.title": "Putuskan {name}?",
  "plugin.uninstallDialog.description":
    "Ini menghapus yang dipasang {name} di komputer ini. Tidak ada yang berubah pada host ini atau pada agen ini.",
  "plugin.uninstallDialog.confirm": "Putuskan",
  "plugin.uninstallDialog.appsLabel": "Aplikasi yang dihapus, {number}",
  "plugin.uninstallDialog.appsTitle": "Aplikasi yang dihapus dari host ini",
  "plugin.uninstallDialog.appsNote":
    "Alat mereka tidak lagi tersedia, dan semua data masuk yang disimpan BINDER untuk mereka dilupakan.",
  "plugin.uninstallDialog.skillsLabel": "Skill yang dihapus, {number}",
  "plugin.uninstallDialog.skillsTitle": "Skill yang dihapus dari {agentName}",
} as const satisfies PartialTranslation<typeof source>;
