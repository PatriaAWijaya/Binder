import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/attachment";

export const messages = {
  "attachment.openFile": "Buka berkas",
  "attachment.preview": "Pratinjau {name}",
  "attachment.notFound": "Berkas tidak ditemukan",
  "attachment.download": "Unduh {name}",
  "attachment.downloadProgress": "{received} dari {total}",
  "attachment.stopDownload": "Hentikan unduhan {name}, {percent}%",
  "attachment.downloadFailed": "Unduhan gagal",
  "attachment.retryDownload": "Coba lagi unduh {name}",
  "attachment.open": "Buka {name}",
  "attachment.loadMedia": "Putar {name}",
  "attachment.previewUnavailable": "Pratinjau tidak tersedia.",
  "attachment.error.preview": "Tidak dapat melihat pratinjau {name}. Coba lagi.",
  "attachment.error.download": "Lampiran tidak dapat diunduh. Coba lagi.",
  "attachment.error.open": "Lampiran ini tidak dapat dibuka atau disimpan. Coba lagi.",
  "attachment.error.openFile": "Berkas ini tidak dapat dibuka. Coba lagi.",
  "attachment.error.fileFallback": "Berkas",
  "attachment.error.fileNotFound": "“{name}” tidak ditemukan di path ini. Berkas mungkin telah dipindah atau dihapus.",
  "attachment.error.previewFile": "Tidak dapat melihat pratinjau “{name}”. Coba lagi.",
} as const satisfies PartialTranslation<typeof source>;
