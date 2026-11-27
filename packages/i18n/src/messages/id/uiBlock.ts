import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/uiBlock";

export const messages = {
  "uiBlock.status.answered": "Terjawab",
  "uiBlock.status.waiting": "Menunggu Anda",
  "uiBlock.outcome.expired": "Tidak ada jawaban tepat waktu",
  "uiBlock.outcome.closed": "Ditutup tanpa jawaban",
  "uiBlock.outcome.autoAnswered": "{outcome} (tidak ada yang menjawab tepat waktu)",
  "uiBlock.confirm.holdHint": "Tahan tombol untuk mengonfirmasi, atau tekan untuk mengonfirmasi di langkah kedua",
  "uiBlock.confirm.prompt": "Konfirmasi: {action}?",
  "uiBlock.confirm.accept": "Konfirmasi",
  "uiBlock.confirm.autoActionLabel": "{action} · {seconds} dtk",
  "uiBlock.confirm.autoActionClock": "{action} · {time}",
  "uiBlock.confirm.previewLabel": "Pratinjau",
  "uiBlock.confirm.showFullPreview": "Tampilkan semua",
  "uiBlock.confirm.hideFullPreview": "Tampilkan lebih sedikit",
  "uiBlock.choice.submit": "Kirim",
  "uiBlock.choice.shortcutHint": "Tekan {first} sampai {last} untuk memilih",
  "uiBlock.quick.label": "Balasan cepat",
  "uiBlock.form.submit": "Kirim",
  "uiBlock.form.required": "Kolom ini wajib diisi",
  "uiBlock.form.choose": "Pilih opsi",
  "uiBlock.form.notSet": "Belum diatur",
  "uiBlock.form.invalid": "Ada jawaban yang tidak benar. Periksa dan coba lagi.",
  "uiBlock.form.hiddenValue": "Tersembunyi",
  "uiBlock.skip": "Lewati",
  "uiBlock.error.answerFailed": "Jawaban Anda tidak dapat dikirim. Coba lagi.",
} as const satisfies PartialTranslation<typeof source>;
