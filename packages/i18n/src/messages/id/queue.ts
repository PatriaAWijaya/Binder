import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/queue";

export const messages = {
  "queue.label": "Antrean pesan",
  "queue.moved": "Pesan antrean dipindah ke posisi {position} dari {total}.",
  "queue.attachment": "Lampiran",
  "queue.hold.named": "Menunggu, {name} sedang bekerja di {channel}",
  "queue.hold.unnamed": "Menunggu, agen ini sedang bekerja di {channel}",
  "queue.item.label": "Pesan antrean {position}: {preview}",
  "queue.item.labelEditing": "Pesan antrean {position}, sedang diubah: {preview}",
  "queue.item.editing": "Mengubah",
  "queue.item.steerLabel": "Arahkan pesan antrean {position}",
  "queue.item.steerTooltip": "Arahkan pesan",
  "queue.item.steering": "Mengarahkan",
  "queue.item.steer": "Arahkan",
  "queue.item.sendNowLabel": "Hentikan agen dan kirim pesan antrean {position} sekarang",
  "queue.item.sendNowTooltip": "Hentikan agen dan kirim pesan ini sekarang",
  "queue.item.sendNow": "Kirim sekarang",
  "queue.item.notSteered": "Tidak diarahkan",
  "queue.item.steerFallback.providerUnsupported":
    "Penyedia ini tidak dapat mengarahkan giliran yang sedang berjalan, jadi pesan menunggu di antrean.",
  "queue.item.steerFallback.steerFailed": "Pengarahan tidak berhasil, jadi pesan menunggu di antrean.",
  "queue.item.steerFallback.routineRun": "Rutinitas sedang berjalan, jadi pesan menunggu di antrean.",
  "queue.item.runAsTask": "Jalankan di utas baru",
  "queue.item.runAsTaskLabel": "Jalankan pesan antrean {position} di utas baru",
  "queue.item.deleteLabel": "Hapus pesan antrean {position}",
  "queue.item.deleteTooltip": "Hapus pesan",
  "queue.item.editLabel": "Ubah pesan antrean {position}",
  "queue.item.editTooltip": "Ubah pesan",
  "queue.deleteHeld.title": "Hapus pesan antrean?",
  "queue.deleteHeld.body": "Perangkat lain sedang mengubah pesan ini. Agen tidak akan menerimanya.",
  "queue.deleteHeld.keep": "Pertahankan",
} as const satisfies PartialTranslation<typeof source>;
