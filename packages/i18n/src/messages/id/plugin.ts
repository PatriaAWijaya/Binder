import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/plugin";

export const messages = {
  // The plugin page in the marketplace.
  "plugin.link.website": "Situs web",
  "plugin.link.privacyPolicy": "Kebijakan Privasi",
  "plugin.link.terms": "Ketentuan Layanan",
  "plugin.copyLink": "Salin tautan",
  "plugin.launchCrmStudio": "Luncurkan CRM Studio",
  "plugin.crmStudio.active": "CRM Studio berjalan",
  "plugin.crmStudio.inactive": "CRM Studio tidak berjalan",
  "plugin.crmStudio.failed": "CRM Studio tidak menjawab",
  "plugin.crmStudio.checking": "Memeriksa CRM Studio",
  "plugin.crmStudio.inactiveDescription":
    "CRM Studio tidak berjalan di komputer ini, jadi belum ada halaman Studio yang bisa dibuka. Nyalakan CRM Studio, lalu periksa lagi.",
  "plugin.crmStudio.failedDescription":
    "Ada aplikasi lain yang menjawab di port Studio, tetapi itu bukan CRM Studio. Tutup aplikasi itu atau nyalakan ulang CRM Studio, lalu periksa lagi.",
  "plugin.crmStudio.retry": "Periksa lagi",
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
