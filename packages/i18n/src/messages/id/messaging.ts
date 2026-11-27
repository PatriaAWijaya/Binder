import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/messaging";

export const messages = {
  // What the user can do about a Slack workspace connection that stopped.
  "messaging.help.invalid_token":
    "Slack tidak lagi menerima BINDER di ruang kerja ini. Mungkin sudah dicopot. Hubungkan lagi ruang kerjanya.",
  "messaging.help.secret_storage_unavailable":
    "BINDER tidak dapat membaca token tersimpan di komputer ini. Putuskan ruang kerja, lalu hubungkan lagi.",
  "messaging.help.relay_unavailable":
    "BINDER tidak dapat menerima event Slack di komputer ini. Masuk, beri nama komputer ini di Pengaturan company, dan biarkan BINDER tetap terbuka.",
  "messaging.help.not_linked":
    "Ruang kerja ini tidak tertaut ke company ini. Pilih Hubungkan ulang untuk menautkannya.",
  // The same help for a Discord server connection.
  "messaging.discordHelp.invalid_token":
    "Discord tidak lagi menerima BINDER di server Discord ini. Mungkin sudah dihapus. Hubungkan lagi server Discordnya.",
  "messaging.discordHelp.secret_storage_unavailable":
    "BINDER tidak dapat membaca token tersimpan di komputer ini. Putuskan server Discord, lalu hubungkan lagi.",
  "messaging.discordHelp.relay_unavailable":
    "BINDER tidak dapat menerima event Discord di komputer ini. Masuk, beri nama komputer ini di Pengaturan server, dan biarkan BINDER tetap terbuka.",
  "messaging.discordHelp.not_linked":
    "Server Discord ini tidak tertaut ke company BINDER ini. Pilih Hubungkan ulang untuk menautkannya.",
} as const satisfies PartialTranslation<typeof source>;
