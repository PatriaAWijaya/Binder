import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/sharedTable";

export const messages = {
  "sharedTable.title": "Tabel",
  "sharedTable.description": "Yang disimpan agen di antara tugas, beserta agen yang memulai tiap kumpulan catatan",
  "sharedTable.close": "Tutup tabel",
  "sharedTable.loading": "Memuat tabel…",
  "sharedTable.empty":
    "Belum ada tabel. Agen membuat tabel sendiri saat tugas butuh catatan di antara giliran, dan semua agen bisa memakainya.",
  "sharedTable.loadFailed": "Tabel tidak dapat dimuat.",
  "sharedTable.deleteFailed": "Tidak dapat menghapus ini.",
  "sharedTable.madeOutside": "Dibuat di luar BINDER · agen mana pun bisa menghapusnya",
  "sharedTable.keptBy": "Disimpan oleh {name}",
  "sharedTable.keptByDeleted": "Disimpan oleh agen yang sudah tidak ada",
  "sharedTable.deleteName": "Hapus {name}",
  "sharedTable.confirmDelete": "Hapus ini untuk semua agen? Catatan tidak dapat dipulihkan.",
  "sharedTable.notCounted": "tidak dihitung",
  "sharedTable.records": { one: "{count} catatan", other: "{count} catatan" },
} as const satisfies PartialTranslation<typeof source>;
