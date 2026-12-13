import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/voice";

export const messages = {
  "error.voice.downloadFailed": "Tidak dapat mengunduh model suara. Coba lagi.",
  "error.voice.downloadStopped": "Unduhan model suara dihentikan.",
  "error.voice.removeBusy": "Tunggu sampai transkripsi suara selesai, lalu hapus model.",
  "error.voice.removeFailed": "Tidak dapat menghapus model suara. Coba lagi.",
  "error.voice.runtimeUnavailable": "Transkripsi suara lokal tidak tersedia di platform ini.",
  "error.voice.modelUnavailable": "Model suara tidak tersedia.",
  "error.voice.transcriptionTimedOut": "Transkripsi suara kehabisan waktu.",
  "error.voice.prepareRequired":
    "Transkripsi suara lokal tidak tersedia. Jalankan `bun run voice:prepare` lalu mulai ulang BINDER.",
  "error.voice.transcriptionFailed": "BINDER tidak dapat mentranskripsi rekaman ini.",
  "error.voice.videoModelMissing": "Model pengenalan ucapan untuk rekaman belum diatur di Pengaturan → Suara.",
  "error.voice.cloud.keyRequired": "Tambah kunci API {provider} Anda di Pengaturan → Suara.",
  "error.voice.cloud.keyRejected": "{provider} tidak menerima kunci API. Periksa kunci di Pengaturan → Suara.",
  "error.voice.cloud.quotaExceeded": "Kuota {provider} Anda habis.",
  "error.voice.cloud.rateLimited": "{provider} sibuk. Coba lagi sebentar lagi.",
  "error.voice.cloud.termsRequired": "Terima ketentuan ElevenLabs di akun ElevenLabs Anda, lalu coba lagi.",
  "error.voice.cloud.streamEnded": "Aliran dikte berakhir. Rekam lagi.",
  "error.voice.cloud.tooLong": "Rekaman terlalu panjang.",
  "error.voice.cloud.keySaveFailed": "Tidak dapat menyimpan kunci API {provider}.",
  "error.voice.speech.runtimeUnavailable": "Suara lokal tidak tersedia di platform ini.",
  "error.voice.speech.modelRequired": "Unduh model suara di Pengaturan → Suara.",
  "error.voice.speech.timedOut": "Membaca balasan dengan suara kehabisan waktu.",
  "error.voice.speech.failed": "BINDER tidak dapat membaca balasan dengan suara.",
  "error.voice.speech.providerFailed": "{provider} tidak mengirim audio. Coba lagi.",
  "error.voice.speech.providerUnreachable": "Tidak dapat terhubung ke {provider}. Periksa koneksi.",
  "error.voice.recordingNotKept": "BINDER tidak dapat menyimpan rekaman suara.",
  "error.voice.live.timedOut": "Suara live Codex tidak mulai tepat waktu. Coba lagi.",
  "error.voice.live.failed": "Suara live berhenti: {reason}",
  "error.voice.live.disconnected": "Suara live terputus.",
  "error.voice.live.hostFailed":
    "Codex di server tidak dapat memulai suara live. Minta pemiliknya memperbarui Codex di komputer itu dan masuk dengan ChatGPT, lalu coba lagi.",
  "error.voice.live.signIn": "Masuk ke Codex dengan akun ChatGPT Anda untuk memakai suara live.",
  "error.voice.live.unavailable":
    "OpenAI tidak dapat memulai suara live. Masalahnya ada di pihak OpenAI. Coba lagi nanti.",
  "error.voice.live.refused":
    "OpenAI menolak memulai suara live. Coba lagi nanti, atau matikan suara live di Pengaturan untuk bicara dengan suara.",
  "error.voice.live.off": "Suara live Codex mati. Nyalakan di Pengaturan → Suara.",
  "error.voice.geminiLive.off": "Suara langsung Gemini nonaktif. Aktifkan di Pengaturan → Suara.",
  "error.voice.geminiLive.serverKeyRequired":
    "Server ini tidak memiliki kunci API Gemini. Pemilik atau admin dapat menambahkannya di Pengaturan server → Default agen.",
  "error.voice.geminiLive.serverKeyRejected":
    "Google tidak menerima kunci API Gemini milik server ini. Pemilik atau admin dapat mengubahnya di Pengaturan server → Default agen.",
  "error.voice.geminiLive.unavailable": "Kunci API Gemini ini tidak dapat memakai Gemini 4 Live.",
  "error.voice.geminiLive.failed": "Suara langsung Gemini tidak dapat dimulai: {reason}",
  "error.voice.geminiLive.badAnswer": "Google mengirim jawaban yang tidak dapat dibaca BINDER. Coba lagi.",
  "error.voice.geminiLive.connectionLost":
    "Suara langsung Gemini kehilangan koneksi. Aktifkan mikrofon untuk memulainya lagi.",
  "error.voice.server.routeOff": "Server suara tidak disiapkan untuk ini. Periksa Pengaturan → Suara.",
  "error.voice.server.keyRefused": "{host} menolak kunci API.",
  "error.voice.server.invalidAnswer": "{host} tidak mengirim jawaban yang kompatibel dengan OpenAI.",
  "error.voice.server.invalidAudio":
    "{host} mengirim audio yang tidak dapat diputar BINDER. Pakai server yang mengirim WAV.",
  "error.voice.server.tooLarge": "Jawaban dari {host} terlalu besar.",
  "error.voice.server.modelUnsupported":
    "{host} tidak dapat mentranskripsi dengan {model}. Di Pengaturan → Suara, pilih model dikte lain untuk server suara.",
} as const satisfies PartialTranslation<typeof source>;
