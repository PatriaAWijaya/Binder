import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/share";

export const messages = {
  "mobile.share.signInTitle": "Masuk untuk berbagi",
  "mobile.share.signInDescription":
    "Pindai kode QR di BINDER pada komputer Anda. Lalu Anda dapat memilih agen yang menerima yang Anda bagikan.",
  "mobile.share.reading": "Membaca yang Anda bagikan…",
  "mobile.share.readFailedTitle": "Tidak dapat membaca yang dibagikan",
  "mobile.share.readFailed": "BINDER tidak dapat membaca yang Anda bagikan. Bagikan lagi.",
  "mobile.share.content": "Untuk dibagikan",
  "mobile.share.footer": "Chat terbuka dengan ini di kolom pesan. Tidak ada yang terkirim sampai Anda mengirimnya.",
  "mobile.share.sendFooter": "BINDER mengirim ini ke agen, lalu membuka chat.",
  "mobile.share.lastUsed": "Terakhir dipakai",
  "mobile.share.noAgents": "Tidak ada agen",
  "mobile.share.chooseAgent": "Pilih agen",
  "mobile.share.action": "Bagikan dengan {name}",
  "mobile.share.extension.send": "Kirim",
  "mobile.share.extension.footer": "BINDER mengirim ini ke agen sekarang. Aplikasi tidak terbuka.",
  "mobile.share.extension.message": "Tambah pesan",
  "mobile.share.extension.sending": "Mengirim ke {name}…",
  "mobile.share.extension.sent": "Terkirim ke {name}",
  "mobile.share.extension.failed": "BINDER tidak dapat mengirim ini. Buka aplikasi untuk mengirim dari sana.",
  "mobile.share.extension.unconfirmed": "Server tidak mengonfirmasi pesan. Lihat di chat sebelum Anda mengirim lagi.",
  "mobile.share.extension.openApp": "Buka BINDER",
} as const satisfies PartialTranslation<typeof source>;
