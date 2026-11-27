import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/attachment";

export const messages = {
  "error.attachment.notFound": "Lampiran tidak ditemukan.",
  "error.attachment.fileTooLarge": "Berkas melebihi batas 100 MB.",
  "error.attachment.totalTooLarge": "Lampiran melebihi batas total 250 MB.",
  "error.attachment.unavailable": "Berkas ini tidak lagi tersedia.",
  "error.attachment.tooMany": "Pilih paling banyak {limit} berkas.",
  "error.attachment.mediaUnsupported":
    "Server ini tidak mendukung lampiran MP3 atau MOV. Perbarui BINDER di host lalu coba lagi.",
  "error.attachment.emlUnsupported": "Server ini tidak mendukung lampiran EML. Perbarui BINDER di host lalu coba lagi.",
  "error.attachment.zipUnsupported": "Server ini tidak mendukung lampiran ZIP. Perbarui BINDER di host lalu coba lagi.",
  "error.attachment.mp4Unsupported": "Server ini tidak mendukung lampiran MP4. Perbarui BINDER di host lalu coba lagi.",
  "error.attachment.svgUnsupported": "Server ini tidak mendukung lampiran SVG. Perbarui BINDER di host lalu coba lagi.",
  "error.attachment.previewTooLarge": "Berkas melebihi batas 100 MB.",
} as const satisfies PartialTranslation<typeof source>;
