import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/plugin";

export const messages = {
  // The plugin page in the marketplace.
  "plugin.link.website": "Situs web",
  "plugin.link.privacyPolicy": "Kebijakan Privasi",
  "plugin.link.terms": "Ketentuan Layanan",
  "plugin.copyLink": "Salin tautan",
  "plugin.launchCrmStudio": "Luncurkan CRM Studio",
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
