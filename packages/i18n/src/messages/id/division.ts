import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/division";

export const messages = {
  "division.structureTitle": "Divisi dan tim",
  "division.structureDescription": "Buat divisi dan tim, dan lihat siapa saja anggotanya.",
  "division.create": "Divisi baru",
  "division.createTitle": "Buat divisi",
  "division.editTitle": "Ubah divisi",
  "division.deleteTitle": "Hapus divisi",
  "division.deleteConfirm":
    "Arsipkan {name}? Tim dan anggotanya tetap ada; divisi tidak lagi tampil di penempatan baru.",
  "division.fieldName": "Nama",
  "division.fieldDescription": "Deskripsi",
  "division.fieldModel": "Model",
  "division.noModel": "Tanpa model",
  "division.headCreateAgentFirst": "Buat agen dulu dengan model lain.",
  "division.headLabel": "Head divisi",
  "division.headNeedAnotherModel": "Hubungkan model lain dulu.",
  "division.headNone": "Tanpa Head",
  "division.headUsedByCeo": "Dipakai CEO",
  "division.noDivisions": "Belum ada divisi",
  "division.members": "Anggota",
  "division.teams": "Tim",
  "division.edit": "Ubah",
  "division.delete": "Hapus",
  "division.archived": "Diarsipkan",
  "division.nameRequired": "Masukkan nama divisi",
} as const satisfies PartialTranslation<typeof source>;
