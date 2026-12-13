import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/status/messaging";

export const messages = {
  "status.messaging.working": "Mengerjakan…",
  "status.messaging.queued": "Menunggu permintaan sebelumnya selesai. Jawaban datang di sini.",
  "status.messaging.busy": "Terlalu banyak permintaan yang menunggu. Coba lagi nanti.",
  "status.messaging.requestRefused":
    "Pesan dari {name} tidak sampai ke agen karena terlalu banyak permintaan yang menunggu. Kirim lagi saat agen sudah bebas.",
  "status.messaging.failed": "BINDER tidak dapat menyelesaikan permintaan ini. Host BINDER punya detailnya.",
  "status.messaging.noAnswer": "BINDER selesai tanpa jawaban tertulis.",
  "status.messaging.noAgent": "Belum ada agen yang dapat menjawab di sini. Tambah Orkestrator Slack di BINDER.",
  "status.messaging.delegated": "Rekan tim sedang mengerjakannya. Jawaban datang di sini.",
  "status.messaging.stopped": "Berhenti.",
  "status.messaging.stop": "Berhenti",
  "status.messaging.approvalTitle": "BINDER meminta persetujuan untuk melanjutkan.",
  "status.messaging.approvalCommand": "Jalankan perintah",
  "status.messaging.approvalFileChange": "Ubah berkas",
  "status.messaging.approvalPermissions": "Dapatkan lebih banyak izin",
  "status.messaging.approve": "Setujui",
  "status.messaging.deny": "Tolak",
  "status.messaging.approvedBy": "Disetujui oleh {user}.",
  "status.messaging.deniedBy": "Ditolak oleh {user}.",
  "status.messaging.answeredOnHost": "Dijawab di host BINDER.",
  "status.messaging.requestInactive": "Permintaan ini tidak lagi aktif.",
  "status.messaging.onlyRequester": "Hanya {user} yang dapat melakukan ini. Host BINDER juga dapat menjawab.",
  "status.messaging.hostOnly": "Hanya host BINDER yang dapat menjawab permintaan ini.",
  "status.messaging.filesSkipped": "Sebagian berkas tidak dikirim: {names}.",
  "status.messaging.orchestratorName": "Orkestrator Slack",
  "status.messaging.orchestratorTitle": "Menjawab di Slack dan bertanya ke tim",
  "status.messaging.discordNoAgent":
    "Belum ada agen yang dapat menjawab di sini. Tambah Orkestrator Discord di BINDER.",
  "status.messaging.discordOrchestratorName": "Orkestrator Discord",
  "status.messaging.discordOrchestratorTitle": "Menjawab di Discord dan bertanya ke tim",
  "status.messaging.integrationsSection": "Integrasi",
  "status.messaging.signInReceived": "BINDER menerima pemasangan Slack. Anda dapat menutup tab ini.",
  "status.messaging.signInUnknown": "BINDER tidak memulai pemasangan Slack ini. Mulai lagi di BINDER.",
  "status.messaging.telegramNoAgent":
    "Belum ada agen yang dapat menjawab di sini. Tambah Orkestrator Telegram di BINDER.",
  "status.messaging.telegramLinked":
    "BINDER terhubung ke chat ini. Sebut {bot} atau balas pesan BINDER untuk bertanya ke agen.",
  "status.messaging.telegramOrchestratorName": "Orkestrator Telegram",
  "status.messaging.telegramOrchestratorTitle": "Menjawab di Telegram dan bertanya ke tim",
  "status.messaging.whatsappNoAgent":
    "Belum ada agen yang dapat menjawab di sini. Tambah Orkestrator WhatsApp di BINDER.",
  "status.messaging.whatsappApprovalMenu": "Balas 1 untuk menyetujui atau 2 untuk menolak.",
  "status.messaging.whatsappStopMenu": "Balas stop untuk berhenti.",
  "status.messaging.whatsappPairingCode":
    "Nomor ini hanya menjawab orang yang diizinkan pemiliknya. Beri pemilik kode ini: {code}",
  "status.messaging.whatsappPairingApproved": "Anda kini dapat mengirim permintaan ke nomor ini.",
  "status.messaging.whatsappOwnChat": "Pesan ke diri sendiri",
  "status.messaging.whatsappWelcomeOwn":
    "👋 *BINDER terhubung*\n\nTulis di sini untuk bertanya ke agen Anda. Orkestrator WhatsApp menjawab, atau memberikan pekerjaan ke agen yang tepat.\n\nKirim *stop* untuk menghentikan permintaan.",
  "status.messaging.whatsappWelcomeDedicated":
    "👋 *BINDER terhubung*\n\nOrang yang Anda izinkan di BINDER kini dapat menulis ke nomor ini. Orang baru mendapat kode: setujui di BINDER pada Requests.\n\nKirim *stop* untuk menghentikan permintaan.",
  "status.messaging.whatsappOtherOpenBot":
    "BINDER lain tertaut ke nomor WhatsApp ini, jadi Anda bisa mendapat dua jawaban. Untuk memperbaikinya, buka Perangkat tertaut di WhatsApp di ponsel Anda lalu keluar dari BINDER yang tidak Anda pakai.",
  "status.messaging.whatsappPaused":
    "BINDER berhenti menjawab di sini selama 10 menit: terlalu banyak pesan masuk dalam waktu singkat. Bila BINDER lain tertaut ke nomor ini, buka Perangkat tertaut di WhatsApp di ponsel Anda lalu keluar dari BINDER yang tidak Anda pakai.",
  "status.messaging.whatsappOrchestratorName": "Orkestrator WhatsApp",
  "status.messaging.whatsappOrchestratorTitle": "Menjawab di WhatsApp dan bertanya ke tim",
} as const satisfies PartialTranslation<typeof source>;
