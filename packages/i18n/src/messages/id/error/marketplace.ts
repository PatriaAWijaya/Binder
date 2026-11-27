import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/marketplace";

export const messages = {
  "error.marketplace.timezoneInvalid": "Zona waktu lokal tidak valid.",
  "error.marketplace.installedAgentMissing": "Agen yang terpasang tidak ada lagi.",
  "error.marketplace.differentListing": "Agen lokal ini dipasang dari agen marketplace yang berbeda.",
  "error.marketplace.marketplaceAvatarInvalid": "Avatar agen marketplace tidak valid.",
  "error.marketplace.shareCardInvalid": "Kartu berbagi tidak valid.",
  "error.marketplace.cannotPublish": "Agen ini tidak dapat diterbitkan.",
  "error.marketplace.templateName": {
    one: "Beri agen ini nama 1 sampai {count} karakter.",
    other: "Beri agen ini nama 1 sampai {count} karakter.",
  },
  "error.marketplace.templateRole": {
    one: "Peran lebih dari {count} karakter. Pendekkan.",
    other: "Peran lebih dari {count} karakter. Pendekkan.",
  },
  "error.marketplace.templateNoInstructions": "Tambah instruksi ke agen ini sebelum menerbitkannya.",
  "error.marketplace.templateInstructions": {
    one: "Instruksi lebih dari {count} karakter. Pendekkan.",
    other: "Instruksi lebih dari {count} karakter. Pendekkan.",
  },
  "error.marketplace.templateAvatar": "Avatar agen ini tidak valid. Pilih lagi di pengaturan agen.",
  "error.marketplace.templateSkills": {
    one: "Agen dapat menerbitkan sampai {count} skill. Hapus sebagian.",
    other: "Agen dapat menerbitkan sampai {count} skill. Hapus sebagian.",
  },
  "error.marketplace.templateLocalSkills": {
    one: "Agen dapat menerbitkan sampai {count} skill lokal. Hapus sebagian.",
    other: "Agen dapat menerbitkan sampai {count} skill lokal. Hapus sebagian.",
  },
  "error.marketplace.templateSkill": 'Skill "{name}" tidak dapat diterbitkan. Periksa nama dan SKILL.md-nya.',
  "error.marketplace.templateRoutines": {
    one: "Agen dapat menerbitkan sampai {count} rutinitas. Hapus sebagian.",
    other: "Agen dapat menerbitkan sampai {count} rutinitas. Hapus sebagian.",
  },
  "error.marketplace.templateRoutine": {
    one: 'Rutinitas "{name}" butuh nama sampai {count} karakter dan instruksi.',
    other: 'Rutinitas "{name}" butuh nama sampai {count} karakter dan instruksi.',
  },
  "error.marketplace.templateRoutineNoName": "tanpa nama",
  "error.marketplace.templateTooLarge":
    "Agen ini terlalu besar untuk diterbitkan. Pendekkan instruksi, skill, atau rutinitasnya.",
  "error.marketplace.linkInvalid": "Tautan agen tidak valid.",
  "error.marketplace.changedSinceOpened":
    "Agen ini berubah sesudah Anda membukanya. Buka lagi tautannya untuk meninjau versi baru.",
  "error.marketplace.avatarInvalid": "Avatar agen tidak valid.",
  "error.marketplace.secretInName": "Hapus rahasia atau alamat email dari nama sebelum menerbitkan.",
  "error.marketplace.secretInTitle": "Hapus rahasia atau alamat email dari judul sebelum menerbitkan.",
  "error.marketplace.secretInInstructions": "Hapus rahasia atau alamat email dari instruksi sebelum menerbitkan.",
  "error.marketplace.secretInRoutine": 'Hapus rahasia atau alamat email dari rutinitas "{name}" sebelum menerbitkan.',
  "error.marketplace.secretInSkill": 'Hapus rahasia atau alamat email dari skill "{name}" sebelum menerbitkan.',
  "error.marketplace.catalogLoadFailed": "Marketplace tidak dapat dimuat. Coba lagi.",
  "error.marketplace.templateUnreadable": "Agen bersama ini tidak dapat dibaca. Pemiliknya mungkin sudah menghapusnya.",
} as const satisfies PartialTranslation<typeof source>;
