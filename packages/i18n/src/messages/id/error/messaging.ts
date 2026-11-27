import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/messaging";

export const messages = {
  "error.messaging.notConnected": "Ruang kerja Slack ini belum terhubung.",
  "error.messaging.unsupported": "Komputer ini tidak dapat terhubung ke Slack.",
  "error.messaging.relayUnavailable":
    "BINDER tidak dapat menerima event Slack di komputer ini. Masuk, beri nama komputer ini, lalu coba lagi.",
  "error.messaging.discordNotConnected": "Server Discord ini belum terhubung.",
  "error.messaging.discordUnsupported": "Komputer ini tidak dapat terhubung ke Discord.",
  "error.messaging.discordRelayUnavailable":
    "BINDER tidak dapat menerima event Discord di komputer ini. Masuk, beri nama komputer ini, lalu coba lagi.",
  "error.messaging.discordRolesUnsupported": "BINDER belum dapat mencantumkan peran Discord. Coba lagi nanti.",
  "error.messaging.telegramNotConnected": "Chat Telegram ini belum terhubung.",
  "error.messaging.telegramUnsupported": "Komputer ini tidak dapat terhubung ke Telegram.",
  "error.messaging.telegramRelayUnavailable":
    "BINDER tidak dapat menjangkau Telegram di komputer ini. Masuk, beri nama komputer ini, lalu coba lagi.",
  "error.messaging.telegramServiceUnavailable": "BINDER tidak dapat menghubungkan Telegram sekarang. Coba lagi nanti.",
  "error.messaging.whatsappNotConnected": "Nomor WhatsApp ini belum terhubung.",
  "error.messaging.whatsappUnsupported": "Komputer ini tidak dapat terhubung ke WhatsApp.",
  "error.messaging.whatsappTooManySenders": "Nomor WhatsApp dapat mengizinkan sampai 200 kontak dan grup.",
  "error.messaging.whatsappNumberNotFound":
    "Nomor ini tidak punya akun WhatsApp. Ketik dengan kode negaranya, seperti +44 7700 900123.",
  "error.messaging.whatsappRequestEnded": "Permintaan ini berakhir. Minta orang itu menulis lagi untuk kode baru.",
  "error.messaging.memoryLimit": "Ruang kerja yang terhubung dapat punya sampai {limit} memori. Hapus dulu satu.",
} as const satisfies PartialTranslation<typeof source>;
