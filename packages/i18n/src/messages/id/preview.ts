import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/preview";

export const messages = {
  "preview.panel.label": "Pratinjau berkas",
  "preview.panel.resize": "Ubah ukuran pratinjau berkas",
  "preview.panel.copy": "Salin teks berkas",
  "preview.panel.openExternally": "Buka berkas di luar",
  "preview.panel.download": "Unduh berkas",
  "preview.panel.reveal": "Tampilkan berkas di Finder",
  "preview.panel.close": "Tutup pratinjau berkas",
  "preview.panel.back": "Kembali",
  "preview.panel.rawMarkdown": "Tampilkan sumber Markdown",
  "preview.panel.rawHtml": "Tampilkan sumber HTML",
  "preview.panel.wrapLines": "Bungkus baris panjang",
  "preview.folder.empty": "Folder ini kosong.",
  "preview.folder.truncated": "Hanya {limit} item pertama yang ditampilkan.",
  "preview.truncated": "Pratinjau dipotong sesudah {limit} karakter.",
  "preview.unavailable": "Pratinjau tidak tersedia.",
  "preview.unsupported.title": "Pratinjau tidak tersedia",
  "preview.unsupported.description": "Jenis berkas ini dapat dibuka di aplikasi bawaannya.",
  "preview.unsupported.openExternally": "Buka di luar",
  "preview.spreadsheet.readFailed": "Spreadsheet ini tidak dapat dibaca.",
  "preview.spreadsheet.truncated": "Pratinjau dibatasi ke {rows} baris dan {columns} kolom pertama.",
} as const satisfies PartialTranslation<typeof source>;
