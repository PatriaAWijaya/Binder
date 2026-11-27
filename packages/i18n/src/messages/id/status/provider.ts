import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/provider";

export const messages = {
  "status.provider.downloadStopped": "Unduhan berhenti. Coba lagi.",
  "status.provider.downloadFailed": "Unduhan gagal. Coba lagi.",
  "status.provider.updateWaiting": "Pembaruan dimulai saat giliran saat ini berakhir.",
  "status.provider.confirmContinue": "Lanjutkan",
  "status.provider.confirmCancel": "Batal",
  "status.provider.retryUnreachable":
    "{provider} tidak dapat terhubung ke servernya. Coba lagi {attempt} dari {maxAttempts}.",
  "status.provider.retryServerError":
    "Server {provider} sibuk atau bermasalah. Coba lagi {attempt} dari {maxAttempts}.",
  "status.provider.modelRetryUnreachable":
    "{provider} tidak dapat terhubung ke penyedia model. Ia mencoba lagi: percobaan {attempt}.",
  "status.provider.modelRetryServerError":
    "Penyedia model sibuk atau bermasalah. {provider} mencoba lagi: percobaan {attempt}.",
  "status.provider.modelRetryRecovered": "Penyedia model menjawab lagi.",
  "status.provider.retryRecovered": "{provider} mendapat jawaban dari servernya lagi.",
  "status.provider.claudeFastModeNeedsUsageCredits":
    "Claude menjawab dengan kecepatan standar. Mode cepat dengan langganan Claude memakai kredit pemakaian. Nyalakan di akun Claude Anda.",
  "status.provider.claudeFastModeNotOnPlan":
    "Claude menjawab dengan kecepatan standar. Paket Claude Anda tidak termasuk mode cepat.",
  "status.provider.claudeFastModeNotFirstParty":
    "Claude menjawab dengan kecepatan standar. Mode cepat hanya berlaku dengan kunci API Anthropic atau langganan Claude, bukan dengan Bedrock, Vertex, Foundry, atau gateway.",
  "status.provider.claudeFastModeModelNotAllowed":
    "Claude menjawab dengan kecepatan standar. Model ini tidak dapat memakai mode cepat di akun Anda.",
  "status.provider.claudeFastModeTurnedOff":
    "Claude menjawab dengan kecepatan standar. Mode cepat dimatikan di pengaturan Claude Code atau oleh organisasi Anda.",
  "status.provider.claudeFastModeUnavailable":
    "Claude menjawab dengan kecepatan standar. Claude Code tidak dapat memakai mode cepat untuk giliran ini.",
  "status.provider.claudeOwnApiKey":
    "Claude Code disetel memakai kunci API Anthropic. Anthropic menagih tiap permintaan ke kredit API kunci itu, bukan ke paket Claude Anda. Untuk memakai paket Anda, hapus kunci dari pengaturan Claude Code atau variabel lingkungan, lalu mulai ulang BINDER.",
} as const satisfies PartialTranslation<typeof source>;
