import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/team";

export const messages = {
  "team.create": "Tim baru",
  "team.createTitle": "Buat tim",
  "team.editTitle": "Ubah tim",
  "team.deleteTitle": "Hapus tim",
  "team.deleteConfirm": "Arsipkan {name}? Anggotanya tetap ada; tim tidak lagi tampil di penempatan baru.",
  "team.fieldName": "Nama",
  "team.fieldDescription": "Deskripsi",
  "team.fieldDivision": "Divisi",
  "team.noDivision": "Tanpa divisi",
  "team.noTeams": "Belum ada tim",
  "team.members": "Anggota",
  "team.edit": "Ubah",
  "team.delete": "Hapus",
  "team.archived": "Diarsipkan",
  "team.nameRequired": "Masukkan nama tim",
} as const satisfies PartialTranslation<typeof source>;
