import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/agent";

export const messages = {
  "error.agent.historyUnavailable":
    "Riwayat tidak tersedia untuk permintaan ini. Baca lagi riwayat terbaru, atau gunakan channel_history untuk pekerjaan kanal.",
  "error.agent.historyArgumentsInvalid":
    "Argumen riwayat tidak benar: {detail} Perbaiki argumennya lalu coba lagi. openbot.tool_describe memberikan skemanya.",
  "error.agent.toolRequestInvalid":
    "Argumen penemuan tool tidak valid. Gunakan skema yang dinyatakan dan nama tool berkualifikasi yang asli.",
  "error.agent.toolCallArgumentsNotObject":
    "Tool tidak berjalan. Di tool_call, arguments harus berupa objek JSON, bukan teks. Kirim lagi panggilan dengan arguments sebagai objek.",
  "error.agent.toolCallDiscoveryTool":
    "Tool tidak berjalan. tool_call tidak dapat menjalankan openbot.tool_search atau openbot.tool_describe. Panggil langsung, dengan argumen yang sama.",
  "error.agent.toolCallEnvelopeKeys":
    "Tool tidak berjalan. tool_call hanya menerima name dan arguments. Masukkan argumen tool ke arguments, sebagai objek, lalu kirim lagi panggilan.",
  "error.agent.toolCallMissingName":
    "Tool tidak berjalan. tool_call tidak punya name. Masukkan nama berkualifikasi yang diberikan tool_search di name, misalnya openbot.history_read, lalu kirim lagi panggilan.",
  "error.agent.toolCallUnknownTool":
    "Tool tidak berjalan. tool_call tidak menemukan tool dengan nama ini. Gunakan nama berkualifikasi persis yang diberikan tool_search, misalnya openbot_browser.snapshot.",
  "error.agent.toolCallUnknownToolSuggest":
    "Tool tidak berjalan. tool_call tidak menemukan tool dengan nama ini. Nama berkualifikasi mungkin {name}. Jika benar, kirim lagi panggilan dengan nama itu.",
  "error.agent.toolDescribeUnknownNames":
    "tool_describe tidak menemukan tool BINDER bernama {names}. Ia hanya menjelaskan tool BINDER dan browser yang dicantumkan openbot.tool_search, bukan tool MCP.",
  "error.agent.toolDescribeDiscoveryNames": "Panggil {names} langsung. tool_describe tidak menjelaskan tool penemuan.",
  "error.agent.routineScheduleArgumentsInvalid":
    "Jadwal rutinitas tidak valid: {detail} Perbaiki jadwalnya lalu coba lagi. openbot.tool_describe memberikan skemanya.",
  "error.agent.approvalWhileDeleting": "Tidak dapat memberikan persetujuan saat agen sedang dihapus.",
  "error.agent.accessLocalOnly": "Akses agen hanya dapat diubah di komputer yang menjalankan agen.",
  "error.agent.duplicateCleanupFailed": "Penggandaan agen gagal dan salinan yang tidak lengkap tidak dapat dihapus.",
  "error.agent.commitEffectsFailed": "Transaksi sudah diterapkan, tetapi efek tersimpannya gagal.",
  "error.agent.settingsLocalOnly": "Pengaturan agen hanya dapat diubah di komputer yang menjalankan agen.",
  "error.agent.skillsLocalOnly": "Skill hanya dapat diubah di komputer yang menjalankan agen.",
  "error.agent.addLocalOnly": "Agen hanya dapat ditambahkan di komputer yang menjalankannya.",
  "error.agent.joinedServerUpdate": "Agen di server yang diikuti tidak dapat diperbarui dari sini.",
  "error.agent.searchQueryRequired": "Kueri pencarian wajib diisi.",
  "error.agent.messageTooLong": "Pesan terlalu panjang.",
  "error.agent.messageOrAttachmentRequired": "Pesan atau lampiran wajib diisi.",
  "error.agent.promptAnswersTooLong": "Jawaban prompt terlalu panjang.",
  "error.agent.gone": "Agen ini sudah tidak ada.",
  "error.agent.instructionsTooLarge": "Berkas instruksi terlalu besar untuk dibuka di sini. Persingkat di editor teks.",
  "error.agent.instructionsOutside":
    "Berkas instruksi menaut ke tempat di luar ruang kerja agen, jadi BINDER tidak membukanya.",
  "error.agent.instructionsReadFailed": "Berkas instruksi tidak dapat dibaca.",
  "error.agent.instructionsSaveFailed": "Berkas instruksi tidak dapat disimpan.",
  "error.agent.profileGenerationBusy": "Pembuatan profil sedang sibuk. Coba lagi sebentar lagi.",
  "error.agent.instructionsChanged":
    "Agen mengubah berkas instruksi. Perubahan terakhir Anda tidak tersimpan. Buat lagi.",
  "error.agent.initialMessageRequired": "Pesan awal wajib diisi.",
  "error.agent.initialMessageTooLong": "Pesan awal terlalu panjang.",
  "error.agent.setupCleanupFailed": "Penyiapan agen gagal dan agen yang tidak lengkap tidak dapat dihapus.",
  "error.agent.modelUnavailable": "Model agen yang dipilih tidak tersedia.",
  "error.agent.modelProviderNotConnected":
    'Model agen yang dipilih "{model}" tidak tersedia: {provider} belum terhubung.',
  "error.agent.modelListEmpty":
    'Model agen yang dipilih "{model}" tidak tersedia: {provider} tidak mencantumkan model. Kesalahan terakhir: {detail}',
  "error.agent.modelListEmptyNoError":
    'Model agen yang dipilih "{model}" tidak tersedia: {provider} tidak mencantumkan model.',
  "error.agent.modelNotInProviderList":
    'Model agen yang dipilih "{model}" tidak tersedia: {provider} tidak mencantumkannya.',
  "error.agent.modelVariantNotListed":
    'Model agen yang dipilih "{model}" tidak tersedia: {provider} tidak mencantumkannya. Gunakan salah satu nilai ini yang dicantumkan {provider} untuk model ini: {models}.',
  "error.agent.modelProviderMismatch": "Model yang dipilih bukan milik penyedia itu.",
  "error.agent.modelNotListed": 'Model "{model}" tidak tersedia. Model yang tersedia: {models}.',
  "error.agent.providerNotListed":
    "Tidak ada model {provider} yang tersedia sekarang. Panggil list_models untuk melihat model yang tersedia.",
  "error.agent.creatorModelNotListed":
    'Model Anda "{model}" tidak ada di daftar model sekarang, jadi agen baru tidak dapat berjalan di model itu. Coba lagi dalam beberapa detik, atau atur provider dan model ke model yang ditampilkan list_models.',
  "error.agent.reasoningEffortUnsupported":
    'Model "{model}" tidak mendukung upaya penalaran "{effort}". Upaya yang didukung: {efforts}.',
  "error.agent.reasoningEffortNotConfigurable":
    'Model "{model}" tidak punya pengaturan upaya penalaran, jadi Anda tidak dapat mengubah upayanya.',
  "error.agent.noStartingModelInSettings":
    "{provider} tidak punya model yang tersedia, dan tidak ada penyedia lain yang masuk yang punya model. Masuk ke penyedia, atau ubah penyedia default di Pengaturan Server → Penyedia.",
  "error.agent.noStartingModel":
    "{provider} tidak punya model yang tersedia, dan tidak ada penyedia lain yang masuk yang punya model. Masuk ke penyedia, atau ubah penyedia default di Penyedia dan izin.",
  "error.agent.waitBeforeProviderChange": "Tunggu giliran aktif dan antrean selesai sebelum mengubah penyedia.",
  "error.agent.waitForTasksBeforeProviderChange":
    "Tugas agen ini sedang berjalan. Tunggu sampai selesai, atau hentikan, sebelum mengubah penyedia.",
  "error.agent.waitBeforeClearContext": "Tunggu giliran aktif dan antrean selesai sebelum memulai Chat baru.",
  "error.agent.waitBeforeCompactContext": "Tunggu giliran aktif dan antrean selesai sebelum memadatkan konteks.",
  "error.agent.waitBeforeDeleteHistory": "Tunggu giliran aktif dan antrean selesai sebelum menghapus riwayat.",
  "error.agent.compactContextUnavailable": "Agen ini tidak dapat memadatkan konteksnya sekarang.",
  "error.agent.unknown": "Agen tidak dikenal: {id}",
  "error.agent.onlyUserWidensSettings":
    "Hanya pengguna yang dapat memberi agen Akses penuh atau mengaktifkan Kendali Komputer. Minta pengguna mengubahnya di pengaturan agen.",
  "error.agent.queuedMessageCreateFailed": "Pesan antrean tidak dapat dibuat.",
  "error.agent.messageUnavailable": "Pesan sudah tidak tersedia.",
  "error.agent.hostLimit": "Satu host dapat memiliki paling banyak {limit} agen.",
  "error.agent.changedWhileDuplicating": "Agen berubah saat sedang digandakan. Coba lagi.",
  "error.agent.duplicatedAgentGone": "Agen yang digandakan sudah tidak ada.",
  "error.agent.stateCorrupt": "Status agen rusak atau berasal dari BINDER versi lebih baru; menolak menimpanya.",
  "error.agent.oldRoleField": "Profil agen tersimpan memakai kolom peran lama; perbarui data sebelum memulai BINDER.",
  "error.agent.duplicateIds": "Status agen berisi id agen yang duplikat; menolak menimpanya.",
  "error.agent.copyNameFailed": "BINDER tidak dapat membuat nama salinan agen yang unik.",
  "error.agent.endpointRemoved": "Endpoint yang dipakai agen ini sudah dihapus. Pilih model lain untuk agen ini.",
  "error.agent.turnStalled":
    "{provider} berhenti merespons, jadi BINDER mengakhiri giliran ini. Kirim lagi pesannya, atau pilih model lain.",
  "error.agent.promptCancelled": "{provider} membatalkan pesan ini sebelum dimulai. Kirim lagi pesannya.",
  "error.agent.toolLoopStopped":
    "{provider} mengulang langkah yang gagal berkali-kali, jadi BINDER menghentikan giliran ini. Kirim lagi pesannya, atau pilih model lain.",
  "error.agent.answerCutOff":
    "Agen berhenti sebelum menyelesaikan jawabannya, jadi jawabannya tidak lengkap. Kirim lagi pesannya.",
  "error.agent.compactionConnectionLost":
    "Koneksi terputus saat agen memadatkan konteksnya, jadi tugas berhenti. Periksa koneksi internet Anda, lalu kirim pesan untuk melanjutkan.",
  "error.agent.compactionConnectionLostAddress":
    "Koneksi terputus saat agen memadatkan konteksnya, jadi tugas berhenti. Periksa koneksi internet Anda. Pastikan juga {variable} di bawah Variabel pada pengaturan {provider} adalah alamat API layanan model Anda, yang sering berakhiran /v1. Lalu kirim pesan.",
  "error.agent.compactionLoopStopped":
    "{provider} memadatkan konteks berulang kali, dan setiap kali konteks tetap terlalu penuh untuk dilanjutkan, jadi BINDER menghentikan giliran ini. Matikan server MCP atau Kendali Komputer yang tidak dibutuhkan agen ini, lalu kirim pesan. Jika Anda atau agen mengubah kapan {provider} memadatkan, batalkan perubahan itu.",
  "error.agent.selectedGone": "Agen yang dipilih sudah tidak ada.",
  "error.agent.profileEndpointsChanged": "Endpoint kustom berubah saat pembuatan ini berlangsung. Coba lagi.",
  "error.agent.profileInvalid": "Penyedia mengembalikan profil yang tidak valid. Coba perbaiki prompt Anda.",
  "error.agent.profileSectionUnavailable":
    "Bagian yang dibuat tidak tersedia. Coba lagi atau pilih bagian secara manual.",
  "error.agent.profileTimedOut": "Pembuatan profil kehabisan waktu. Coba lagi.",
  "error.agent.profileDisconnected": "Penyedia terputus saat membuat profil.",
  "error.agent.profileToolUse": "Penyedia mencoba memakai tool. Coba perbaiki prompt Anda.",
  "error.agent.profileFailed": "Penyedia tidak dapat membuat profil. Coba lagi.",
  "error.agent.profileTooLarge": "Profil yang dibuat terlalu besar. Coba prompt yang lebih pendek.",
  "error.agent.profileNotStarted": "Penyedia tidak dapat memulai pembuatan profil.",
  "error.agent.deletionBusy": "Penghapusan agen sudah berlangsung.",
  "error.agent.stopBeforeDelete": "Hentikan agen dan batalkan pesan antreannya sebelum menghapusnya.",
  "error.agent.deleteIncomplete": "Data agen tidak dapat dihapus sepenuhnya. Coba lagi menghapus agen.",
  "error.agent.deleteFolderInUse":
    "Pekerjaan agen lain masih memakai folder agen ini. Hapus lagi agen ini saat pekerjaan itu selesai, atau sesudah Anda memulai ulang BINDER.",
  "error.agent.duplicationBusy": "Agen ini sudah sedang digandakan.",
  "error.agent.waitBeforeDuplicate": "Tunggu agen selesai dan antreannya kosong sebelum menggandakannya.",
  "error.agent.saveOtherAgent": "Penyimpanan ini milik agen lain.",
  "error.agent.savedGone": "Agen yang tersimpan sudah tidak ada.",
  "error.agent.storedProfileUnreadable":
    'Profil agen tersimpan punya nilai "{field}" yang tidak dapat dibaca; perbarui data sebelum memulai BINDER.',
  "error.agent.storedProfileUnreadableId":
    'Profil agen tersimpan {id} punya nilai "{field}" yang tidak dapat dibaca; perbarui data sebelum memulai BINDER.',
  "error.agent.queueEditRejected": "Pengeditan antrean ditolak: {reason}",
  "error.agent.computerUseLocalOnly": "Kendali Komputer hanya dapat diubah di komputer yang menjalankan agen.",
  "error.agent.automationLocalOnly": "Skrip lokal hanya dapat diizinkan di komputer yang menjalankan agen.",
  "error.agent.newChatLocalOnly": "Hanya komputer yang menjalankan agen yang dapat membiarkannya memulai Chat baru.",
  "error.agent.quickAcknowledgementLocalOnly":
    "Hanya komputer yang menjalankan agen yang dapat mengubah pengaturan ini.",
  "error.agent.sideQuestionBusy": "Terlalu banyak pertanyaan sampingan yang berjalan. Coba lagi sebentar lagi.",
  "error.agent.sideQuestionFailed": "Agen tidak dapat menjawab pertanyaan sampingan. Coba lagi.",
  "error.agent.webSearchSignIn": "Pencarian web membutuhkan masuk Codex dengan akun ChatGPT.",
  "error.agent.webSearchBusy":
    "Terlalu banyak pencarian dan pertanyaan sampingan yang berjalan. Coba lagi sebentar lagi.",
  "error.agent.webSearchFailed": "Pencarian web tidak selesai. Coba lagi.",
  "error.agent.busyMessageModeLocalOnly":
    "Perlakuan pesan saat agen bekerja hanya dapat diatur di komputer yang menjalankan agen.",
  "error.agent.backupModelsLocalOnly": "Model cadangan hanya dapat diatur di komputer yang menjalankan agen.",
  "error.agent.taskLimitLocalOnly": "Batas tugas hanya dapat diatur di komputer yang menjalankan agen.",
  "error.agent.localScriptsOff": "Agen ini tidak mengizinkan skrip lokal.",
  "error.agent.localScriptsRateLimited":
    "Skrip lokal mengirim {limit} permintaan pesan atau rutinitas ke agen ini dalam satu jam terakhir. Coba lagi nanti.",
  "error.agent.automationOff": "Agen ini tidak mengizinkan skrip lokal menjalankan rutinitasnya.",
  "error.agent.automationPayloadTooLong": "Payload lebih panjang dari {limit} karakter.",
  "error.agent.automationRateLimited":
    "Skrip lokal menjalankan rutinitas agen ini {limit} kali dalam satu jam terakhir. Coba lagi nanti.",
  "error.agent.workspaceOnlyMacOnly":
    "Hanya ruang kerja hanya tersedia untuk penyedia ini di macOS. Pilih Akses penuh di pengaturan agen.",
  "error.agent.lowMemory":
    "Server ini kehabisan memori. Pesan Anda menunggu di antrean dan mulai saat memori tersedia. Paket yang lebih besar memberi server lebih banyak memori.",
  "error.agent.lowMemoryServer":
    "Server ini kehabisan memori. Pesan Anda menunggu di antrean dan mulai saat memori tersedia.",
  "error.agent.workspaceOnlyToolMissing":
    "Hanya ruang kerja membutuhkan {tool}, yang tidak ditemukan BINDER. Pasang tool itu, atau pilih Akses penuh di pengaturan agen.",
  "error.agent.codexSandboxUnavailable":
    "Hanya ruang kerja membutuhkan sandbox Codex, yang tidak dapat dijalankan Codex di komputer ini, jadi perintah agen gagal. Pilih Minta dulu atau Akses penuh di pengaturan agen.",
  "error.agent.claudeSandboxUnavailable":
    "Hanya ruang kerja membutuhkan sandbox Claude, yang tidak dapat dijalankan Claude di komputer ini: {reason}. Pilih Akses penuh atau penyedia lain di pengaturan agen.",
  "error.agent.claudeNoSandbox":
    "Claude tidak dapat memakai sandbox di komputer ini, jadi Hanya ruang kerja tidak berfungsi untuk Claude. Pilih Akses penuh atau penyedia lain di pengaturan agen.",
  "error.agent.claudeSandboxBlocked":
    "Hanya ruang kerja membutuhkan sandbox Claude, yang tidak dapat dijalankan Claude di komputer ini, jadi perintah agen gagal. Pilih Akses penuh atau penyedia lain di pengaturan agen.",
  "error.agent.screenCaptureOff":
    "Tangkapan layar mati untuk agen ini. Pengguna dapat mengaktifkan Kendali Komputer di pengaturan agen.",
  "error.agent.screenCaptureUnavailable": "Tangkapan layar tidak tersedia di komputer ini.",
  "error.agent.screenCaptureShared":
    "Tangkapan layar tidak berfungsi di percakapan Slack, Discord, atau Telegram, karena orang lain menerima berkasnya.",
  "error.agent.screenCaptureDeclined": "Pengguna tidak mengizinkan tangkapan layar ini. Tidak ada yang ditangkap.",
  "error.agent.mcpServerDeclined": "Pengguna tidak mengizinkan perubahan server MCP ini. Tidak ada yang berubah.",
  "error.agent.mcpToolDeclined": "Pengguna tidak mengizinkan panggilan tool MCP ini. Tool tidak berjalan.",
  "error.agent.mcpServerNotSaved": "Server MCP tidak menjawab, jadi tidak disimpan. {error}",
  "error.agent.mcpServerKeysMove":
    "Server MCP {name} menyimpan kunci untuk companynya saat ini. Minta pengguna mengubah alamat, perintah, argumen, atau transportnya di Marketplace, Apps, {name}.",
  "error.agent.mcpServerBuiltIn":
    "{name} adalah bagian dari BINDER, jadi tool MCP tidak dapat menguji, mengaktifkan atau menonaktifkan, atau menghapusnya. Pengguna mengendalikannya di komputer yang menjalankan BINDER: koneksi GitHub di Marketplace, Apps, GitHub, dan Kendali Komputer di Pengaturan, Kendali Komputer.",
  "error.agent.mcpServerUnknown": "Tidak ada server MCP bernama {name}. Panggil list_mcp_servers untuk nama-namanya.",
  "error.agent.screenCaptureWindowMissing":
    "Jendela itu tidak terbuka sekarang. Panggil list_capture_sources untuk mendapatkan id jendela saat ini.",
  "error.agent.screenCaptureDisplayMissing":
    "Layar itu tidak terhubung sekarang. Panggil list_capture_sources untuk mendapatkan id layar saat ini.",
  "error.agent.screenCaptureRegionOutside":
    "Wilayah itu tidak berada di dalam satu layar. Gunakan titik desktop di dalam batas satu layar dari list_capture_sources.",
  "error.agent.screenCapturePermissionMissing":
    "BINDER tidak punya izin Perekaman Layar. Minta pengguna membuka System Settings > Privacy & Security > Screen & System Audio Recording, mengaktifkan BINDER, lalu menutup dan membuka lagi BINDER.",
  "error.agent.screenCaptureEmptyWindows":
    "Windows memberikan gambar kosong. Minta pengguna membuka kunci komputer dan menutup konten yang dilindungi. Kebijakan organisasi juga dapat menghentikan tangkapan layar.",
  "error.agent.screenCaptureFailed": "Tangkapan layar gagal. Coba lagi.",
  "error.agent.searchTimedOut":
    "Pencarian memakan waktu terlalu lama. Gunakan kata yang lebih spesifik lalu coba lagi.",
  "error.agent.searchBusy": "Terlalu banyak pencarian yang berjalan sekarang. Coba lagi sebentar lagi.",
} as const satisfies PartialTranslation<typeof source>;
