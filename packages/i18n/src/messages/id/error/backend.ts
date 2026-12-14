import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/backend";

export const messages = {
  "error.backend.eventsUnavailable": "Event tidak tersedia di host ini.",
  "error.backend.databaseIntegrity": "Database BINDER gagal dalam pemeriksaan integritas.",
  "error.backend.webhookRouteLimit": "Satu host dapat memiliki paling banyak {limit} rutinitas webhook.",
  "error.backend.webhookSettingsInvalid": "Periksa pengaturan webhook lalu coba lagi.",
  "error.backend.webhookSenderSecretInvalid":
    "Tempel secret penandatanganan lengkap dari pengirim. Panjangnya 16 sampai 1024 karakter dan tanpa spasi.",
  "error.backend.webhookRouteUnavailable": "Rute webhook publik belum siap. Periksa koneksi host lalu coba lagi.",
  "error.backend.webhookTestUnavailable":
    "Host tidak dapat menerima event pengujian sekarang. Pastikan host sudah masuk, lalu coba lagi.",
  "error.backend.webhookTestFailed": "Event pengujian tidak sampai ke rutinitas. Coba lagi.",
  "error.backend.browserViewRemoteOnly": "Tampilan browser live hanya untuk host jarak jauh.",
  "error.backend.browserViewUnsupported": "Host jarak jauh ini tidak mendukung tampilan browser live.",
  "error.backend.browserViewLimit": "Terlalu banyak tampilan browser yang terbuka di host ini.",
  "error.backend.browserViewEnded": "Tampilan live halaman ini berakhir.",
  "error.backend.browserViewFailed": "Tampilan live halaman ini gagal.",
  "error.backend.windowTemporarilyUnavailable": "Jendela BINDER sementara tidak tersedia.",
  "error.backend.windowUnavailable": "Jendela BINDER tidak tersedia.",
  "error.backend.sunshineApiHttp": "API Sunshine gagal dengan HTTP {status}.",
  "error.backend.sunshinePortsUnavailable":
    "Tidak dapat memesan keluarga port Sunshine yang kosong untuk Desktop Jarak Jauh.",
  "error.backend.moonlightPortsUnavailable":
    "Tidak dapat memesan rentang port Moonlight WebRTC yang kosong untuk Desktop Jarak Jauh.",
  "error.backend.iceServerNoPort": "Server ICE Desktop Jarak Jauh tidak mendapatkan port.",
  "error.backend.remoteDesktopStoppedWhileStarting": "Runtime desktop jarak jauh dihentikan saat mulai.",
  "error.backend.sunshineNotStarted": "Sunshine tidak berjalan pada keluarga port yang dipesan.",
  "error.backend.moonlightNoHost": "Moonlight tidak punya host lokal yang dipasangkan.",
  "error.backend.sunshineNoDesktop": "Sunshine tidak menerbitkan aplikasi Desktop.",
  "error.backend.sunshineAmbiguousPairing": "Sunshine mengembalikan permintaan pemasangan lokal yang ambigu.",
  "error.backend.sunshineNoPairingRequest": "Sunshine tidak menerima permintaan pemasangan lokal yang diharapkan.",
  "error.backend.moonlightPairingHttp": "Pemasangan Moonlight gagal dengan HTTP {status}.",
  "error.backend.moonlightRejectedPairing": "Moonlight menolak pemasangan Sunshine.",
  "error.backend.moonlightNoPin": "Moonlight tidak mengembalikan PIN pemasangan.",
  "error.backend.moonlightPairingIncomplete": "Pemasangan Moonlight tidak selesai.",
  "error.backend.moonlightWebNotEmbedded": "Moonlight Web bukan build yang disematkan BINDER.",
  "error.backend.moonlightEmptyResponse": "Moonlight mengembalikan respons kosong.",
  "error.backend.remoteDesktopTimeout": "Permintaan desktop jarak jauh kehabisan waktu.",
  "error.backend.moonlightApiHttp": "API Moonlight gagal dengan HTTP {status}.",
  "error.backend.sunshineExited": "Sunshine keluar sebelum API HTTPS di port {port} siap.",
  "error.backend.sunshineNoAnswer": "Sunshine tidak menjawab.",
  "error.backend.sunshineTlsUnexpected": "Sunshine mengembalikan sertifikat TLS yang tidak diharapkan.",
  "error.backend.moonlightWebExited": "Moonlight Web keluar sebelum {url} siap.",
  "error.backend.moonlightWebNotReady": "Moonlight Web tidak menjadi siap.",
  "error.backend.channelDeleteUnsupported": "Penghapusan kanal tidak didukung server ini.",
  "error.backend.browserNavigateUnsupported":
    "Host jarak jauh ini tidak mendukung navigasi bilah alamat di tab yang ada.",
  "error.backend.browserUserControlBusy": "Tab browser ini menunggu secret. Jawab dulu permintaan secret.",
  "error.backend.browserTeachBusy": "Orang lain mengendalikan tab browser ini. Coba lagi saat mereka selesai.",
  "error.backend.browserTeachUnavailable": "Tab browser ini tidak punya agen yang dapat mempelajari tugas.",
  "error.backend.browserTeachUnsupported": "Host jarak jauh ini tidak mendukung perekaman tugas.",
  "error.backend.browserUserControlUnsupported": "Host jarak jauh ini tidak mendukung pengambilalihan tab browser.",
  "error.backend.browserSignInUnsupported": "Host jarak jauh ini tidak dapat menerima masuk dari komputer ini.",
  "error.backend.browserSignInOpenFailed": "BINDER tidak dapat membuka jendela masuk.",
  "error.backend.browserSignInReadFailed": "BINDER tidak dapat membaca masuk dari jendela.",
  "error.backend.browserStopUnsupported": "Host jarak jauh ini tidak dapat menghentikan pemuatan halaman.",
  "error.backend.sharedDataLocalOnly": "Data bersama dikelola di komputer yang menjalankan agen ini.",
  "error.backend.browserUrlProtocol": "Hanya URL browser HTTP(S) yang diizinkan.",
  "error.backend.sunshineNotReady": "Sunshine tidak menjadi siap.",
  "error.backend.sunshineNotReadyReason": "Sunshine tidak menjadi siap. {reason}",
  "error.backend.channelLeadModelUnavailable": "Model ketua kanal tidak tersedia.",
  "error.backend.contextCompactionIneffective":
    "Pemadatan tidak membuat Chat ini lebih kecil: sesudah dua kali pemadatan, Chat masih memakai {percent}% jendela konteks model, jadi BINDER berhenti memadatkannya. Tool dan instruksi memakai sebagian besar jendela. Matikan server MCP atau Kendali Komputer yang tidak dibutuhkan agen ini, atau pilih model dengan jendela yang lebih besar. Lalu mulai Chat baru.",
  "error.backend.contextCompactionStopped":
    "Dua kali pemadatan Chat ini gagal berturut-turut, jadi BINDER berhenti memadatkannya otomatis. Setiap percobaan mengirim seluruh Chat ke model dan memakai batas paket Anda. Pilih Padatkan sekarang untuk mencoba lagi, atau mulai Chat baru.",
  "error.backend.providerModelAtCapacity":
    "Model sedang penuh. Penyedia mencoba lagi dalam beberapa menit. Untuk melanjutkan sekarang, hentikan giliran dan pilih model lain.",
  "error.backend.providerRetrying":
    "Penyedia gagal dalam permintaan ini {attempts} kali dan mencoba lagi. Jika agen tidak melanjutkan, hentikan giliran.",
  "error.backend.providerRetryingLargeContext":
    "Penyedia gagal dalam permintaan ini {attempts} kali dan mencoba lagi. Chat ini memakai {percent}% jendela konteks model. Jika agen tidak melanjutkan, hentikan giliran: BINDER lalu memadatkan Chat sebelum pesan berikutnya.",
  "error.backend.sharedDataUnavailable": "Data bersama tidak tersedia.",
  "error.backend.shuttingDown": "BINDER sedang dimatikan.",
  "error.backend.channelUnconfirmedStart":
    "Kanal ini punya awal penugasan yang belum dikonfirmasi. Periksa hasilnya sebelum menghapusnya.",
  "error.backend.channelNotFound": "Kanal tidak ditemukan.",
  "error.backend.channelMemberUnavailable": "Anggota kanal tidak tersedia.",
  "error.backend.channelInstructionsTooLong":
    "Persingkat instruksi sampai 2.000 karakter. Instruksi yang lebih panjang tidak disimpan.",
  "error.backend.channelWaitBeforeNewConversation":
    "Tunggu pekerjaan di kanal ini berhenti, lalu mulai percakapan baru.",
  "error.backend.channelWaitBeforeCompact": "Tunggu pekerjaan di kanal ini berhenti, lalu padatkan.",
  "error.backend.channelWaitBeforeDeleteHistory": "Tunggu pekerjaan di kanal ini berhenti, lalu hapus riwayatnya.",
  "error.backend.channelCompactUnavailable":
    "Tidak ada anggota kanal ini yang dapat memadatkan konteksnya sekarang. Anggota harus menjawab dulu di kanal, dan penyedianya harus mendukung pemadatan.",
  "error.backend.channelCompactNoSession":
    "Anggota kanal ini belum punya percakapan untuk dipadatkan. Padatkan sesudah anggota menjawab di kanal.",
  "error.backend.channelCompactNotSupported":
    "Tidak ada anggota kanal ini yang dapat memadatkan atas permintaan. Anggota yang mendukung memadatkan konteksnya otomatis saat hampir penuh.",
  "error.backend.channelArchived": "Pulihkan kanal ini sebelum mengirim pesan atau mengubah tugas.",
  "error.backend.channelArchiveRunning": "Hentikan pekerjaan yang berjalan di kanal ini, lalu hapus.",
  "error.backend.channelReferenceUnavailable": "Pesan kanal yang dirujuk tidak tersedia.",
  "error.backend.channelTaskNotFound": "Tugas kanal tidak ditemukan.",
  "error.backend.channelTaskComplete": "Tugas ini sudah selesai.",
  "error.backend.channelTaskNotStopped": "Hanya tugas yang berhenti atau gagal yang dapat dibatalkan.",
  "error.backend.channelSelectAgent": "Pilih agen.",
  "error.backend.channelLeadRequired": "Pilih ketua kanal yang tersedia atau tugaskan tugas ini ke anggota.",
  "error.backend.channelRoutingTooLong":
    "Permintaan ini melebihi batas konteks routing. Pilih anggota atau kirim permintaan yang lebih pendek.",
  "error.backend.channelTaskMemberRequired": "Pilih anggota untuk tugas ini.",
  "error.backend.channelTaskStopped": "Berhenti. Lanjutkan atau tugaskan lagi tugas ini.",
  "error.backend.channelRoutingUnreadable": "Ketua tidak dapat merutekan pesan ini. Tugaskan lagi ke anggota.",
  "error.backend.channelRoutingFailed": "Routing gagal. Pilih anggota atau coba lagi.",
  "error.backend.channelLeadTimedOut": "Ketua kanal tidak menjawab tepat waktu. Pilih anggota atau coba lagi.",
  "error.backend.channelLeadFailed": "Ketua kanal tidak dapat merutekan pesan ini. Pilih anggota atau coba lagi.",
  "error.backend.channelRequestMemberRequired": "Pilih anggota untuk permintaan ini.",
  "error.backend.channelDeliveryNotCreated": "Pengiriman kanal tidak dibuat.",
  "error.backend.channelAssignmentStopped": "Penugasan kanal ini sudah dihentikan atau diganti.",
  "error.backend.channelAssigneeUnavailable": "Agen yang ditugaskan tidak tersedia.",
  "error.backend.channelAssigneeRemoved": "Anggota yang ditugaskan sudah dihapus.",
  "error.backend.channelAssigneeReassign": "Anggota yang ditugaskan tidak tersedia. Tugaskan lagi tugas ini.",
  "error.backend.channelAssignmentChanged": "Penugasan kanal ini berubah.",
  "error.backend.channelMemberRequired": "Pilih anggota kanal yang tersedia.",
  "error.backend.memoryEssentialBudget":
    "Memori esensial melebihi batas prompt. Atur entri ke pencarian saat dibutuhkan, lalu coba lagi.",
  "error.backend.memorySelectionConflict": "Memori berubah. Muat ulang lalu coba lagi.",
  "error.backend.memorySelectionUserControlled":
    "Pengguna mengendalikan pilihan memori ini. Pertahankan pilihan pengguna.",
  "error.backend.memorySearchQuery": "Masukkan satu kata pencarian atau lebih, sampai 256 karakter.",
  "error.backend.memoryOperationFailed": "Operasi memori gagal. Coba lagi.",
  "error.backend.memoryGone": "Memori ini sudah tidak ada.",
  "error.backend.routineGone": "Rutinitas ini sudah tidak ada.",
  "error.backend.routineRunGone": "Jalan rutinitas ini sudah tidak ada.",
  "error.backend.routineRunFailedNoReason":
    "Jalan berhenti karena kesalahan, tetapi tidak ada alasan yang menyertainya. Buka jalan itu untuk melihat apa yang dilakukan agen.",
  "error.backend.turnNotStarted": "Penyedia tidak memulai giliran ini.",
  "error.backend.routineResultConnectionOff": "Koneksi pesan ini mati atau dihapus. Pilih tempat lain.",
  "error.backend.routineResultNoDelivery": "Jalan ini tidak punya jawaban untuk dikirim lagi.",
  "error.backend.channelMemoryLimit": "Satu kanal dapat memiliki sampai {limit} memori.",
  "error.backend.channelRoutineLimit": "Satu kanal dapat memiliki paling banyak {limit} rutinitas.",
  "error.backend.agentRoutineLimit": "Satu agen dapat memiliki paling banyak {limit} rutinitas.",
  "error.backend.agentMemoryLimit": "Satu agen dapat memiliki sampai {limit} memori.",
  "error.backend.agentMemoryLimitReached":
    "Anda punya {saved} dari {limit} memori. Untuk memberi ruang, perbarui satu memori lewat memoryId dengan teks gabungan dua memori terkait, lalu lupakan memori yang lain, atau lupakan memori yang sudah tidak benar. Lalu coba lagi.",
  "error.backend.agentMemoryLimitExceeded":
    "Anda punya {saved} memori, dan batasnya {limit}. Pengguna menetapkan batas di bawah jumlah memori tersimpan. Jangan lupakan memori untuk memberi ruang. Beri tahu pengguna bahwa memori ini tidak tersimpan.",
  "error.backend.channelHistoryArriving": "Pesan bersama masih tiba. Lanjutkan saat selesai.",
  "error.backend.channelHistoryLeadRequired": "Pilih ketua kanal untuk menyiapkan riwayat bersama.",
  "error.backend.channelHistoryInvalid": "Ringkasan riwayat tidak valid. Lanjutkan untuk mencoba lagi.",
  "error.backend.channelContextTooLong":
    "Penugasan ini melebihi batas konteks bersama. Kirim permintaan yang lebih pendek atau tugaskan lagi.",
  "error.backend.draftAttachmentLimit": "Simpan paling banyak {limit} lampiran draf.",
  "error.backend.recipientRequired": "Setidaknya satu penerima diperlukan.",
  "error.backend.recipientLimit": "Satu pesan dapat memiliki paling banyak {limit} penerima.",
  "error.backend.attachmentDraftGone": "Draf lampiran sudah tidak ada: {id}",
  "error.backend.attachmentInQueueEdit": "Lampiran milik pengeditan antrean.",
  "error.backend.messageEmpty": "Pesan tidak dapat kosong.",
  "error.backend.attachLimit": "Lampirkan paling banyak {limit} berkas.",
  "error.backend.queuedMessageNotFound": "Pesan antrean tidak ditemukan.",
  "error.backend.cancelQueuedOnly": "Hanya pesan antrean yang dapat dibatalkan.",
  "error.backend.messageBeingEdited": "Pesan ini sedang diedit. Simpan atau batalkan dulu pengeditan.",
  "error.backend.queuedMessageUnavailable": "Pesan antrean ini sudah tidak tersedia.",
  "error.backend.editedOnOtherDevice": "Pesan ini sedang diedit di perangkat lain.",
  "error.backend.editUnavailable": "Pengeditan ini sudah tidak tersedia.",
  "error.backend.attachmentInOtherEdit": "Lampiran milik pengeditan lain.",
  "error.backend.messageBeingSaved": "Pesan ini sedang disimpan. Coba lagi sesudah selesai.",
  "error.backend.editQueuedOnly": "Hanya pesan antrean yang dapat diedit.",
  "error.backend.attachmentNotInMessage": "Lampiran bukan milik pesan antrean.",
  "error.backend.queueOrderStale": "Urutan antrean sudah basi. Muat ulang antrean lalu coba lagi.",
  "error.backend.fileGone": "Berkas tidak ada atau sudah dihapus.",
  "error.backend.managedAttachmentChanged": "Lampiran terkelola hilang atau berubah: {name}",
  "error.backend.mailboxStateCorrupt":
    "Status mailbox rusak atau berasal dari BINDER versi lebih baru; menolak menimpanya.",
  "error.backend.recipientDeleting": "Penerima sedang dihapus. Coba lagi sesudah penghapusan selesai.",
  "error.backend.recipientHidden": "Agen ini tersembunyi. Pulihkan untuk mengirim pesan.",
  "error.backend.agentIdUnknown":
    "Tidak ada agen dengan id {id}. Dapatkan id dari openbot.list_agents, lalu coba lagi.",
  "error.backend.agentIdNear":
    "Tidak ada agen dengan id {id}. Agen {name} punya id {nearId}, yang hampir sama. Jika maksud Anda agen itu, coba lagi dengan id-nya.",
  "error.backend.replyReferenceUnknown":
    "replyToMessageId {id} tidak menyebut pesan apa pun. Gunakan ID Pesan dari pesan yang Anda jawab, atau kosongkan replyToMessageId.",
  "error.backend.replyReferenceRequests": "Pesan dari penerima ini pada giliran ini: {ids}.",
  "error.backend.attachBetween": "Lampirkan antara 1 dan {limit} berkas.",
  "error.backend.attachmentNotFile": "Lampiran bukan berkas: {path}",
  "error.backend.generatedImageTooLarge": "Gambar yang dibuat melebihi batas 100 MB.",
  "error.backend.generatedVideoTooLarge": "Video yang dibuat melebihi batas 100 MB.",
  "error.backend.videoGenerationFailed": "Pembuatan video gagal.",
  "error.backend.videoGenerationNoVideo": "Pembuatan video tidak mengembalikan video.",
  "error.backend.videoGenerationInterrupted": "Pembuatan video terputus.",
  "error.backend.attachmentNotRegularFile": "Hanya berkas biasa yang dapat dilampirkan: {name}",
  "error.backend.attachmentCopyFailed": "BINDER tidak dapat menyalin {name}.",
  "error.backend.routineNameRequired": "Nama rutinitas wajib diisi.",
  "error.backend.routineNameTooLong": "Nama rutinitas terlalu panjang.",
  "error.backend.routineInstructionRequired": "Instruksi rutinitas wajib diisi.",
  "error.backend.routineInstructionTooLong": "Instruksi rutinitas terlalu panjang.",
  "error.backend.routineScheduleInvalid": "Jadwal rutinitas tidak valid.",
  "error.backend.routineIntervalTooShort":
    "Interval rutinitas minimal {minutes} menit. Gunakan {minutes} menit atau lebih, atau jadwal harian, mingguan, atau cron.",
  "error.backend.routineIntervalTooShortFixed":
    "Interval rutinitas minimal {minutes} menit. Gunakan {minutes} menit atau lebih, atau waktu tetap.",
  "error.backend.routineCronTooOften": "Jadwal kustom harus berjalan paling sering tiap {minutes} menit.",
  "error.backend.routineAnchorInvalid": "Jangkar interval rutinitas tidak valid.",
  "error.backend.routineNoOccurrence": "Jadwal tidak punya kejadian dalam lima tahun ke depan.",
  "error.backend.routineOncePassed":
    "Waktu rutinitas sekali ini sudah lewat. Pilih tanggal atau waktu yang lebih lambat.",
  "error.backend.routineTimezoneInvalid": "Zona waktu rutinitas tidak valid.",
  "error.backend.routineCronFields": "Jadwal kustom harus memakai lima kolom cron.",
  "error.backend.routineCronValueInvalid": "Nilai cron {field} tidak valid.",
  "error.backend.routineCronFieldEmpty": "Kolom cron {field} kosong.",
  "error.backend.routineDeletionBusy": "Penghapusan rutinitas lain sudah berlangsung untuk agen ini.",
  "error.backend.routineWaitForAgent": "Tunggu operasi agen selesai sebelum menjalankan rutinitas.",
  "error.backend.routineRunStarting": "Jalan rutinitas ini masih dimulai. Coba lagi sesudah gilirannya dimulai.",
  "error.backend.routineRunNoSession":
    "BINDER tidak dapat menyela jalan rutinitas aktif karena sesi penyedianya tidak tersedia.",
  "error.backend.interruptSelf": "Agen tidak dapat menyela dirinya sendiri.",
  "error.backend.interruptOtherWork":
    "Agen ini mengerjakan tugas yang tidak dimulai pesan Anda. Hanya pengguna atau pengirim tugas itu yang dapat menghentikannya.",
  "error.backend.interruptSharedWork":
    "Giliran agen ini mengerjakan pesan Anda dan juga pesan dari pengguna atau agen lain. Hanya pengguna yang dapat menghentikannya, dengan Hentikan agen di Chat agen itu.",
  "error.backend.interruptStarting": "Agen ini masih memulai giliran. Coba lagi sesudah giliran dimulai.",
  "error.backend.interruptNoSession": "BINDER tidak dapat menyela agen ini karena sesi penyedianya tidak tersedia.",
  "error.backend.memoryTextRequired": "Teks memori wajib diisi.",
  "error.backend.memoryTextTooLong": "Teks memori terlalu panjang.",
  "error.backend.mcpServerGone": "Server MCP ini sudah tidak ada.",
  "error.backend.routineFlowLinkGone": "Koneksi ini sudah tidak ada.",
  "error.backend.routineFlowSameAgent": "Agen tidak dapat menyerahkan pekerjaan ke dirinya sendiri.",
  "error.backend.routineFlowIntoOwner":
    "Rutinitas dimulai dengan agennya sendiri, jadi agen itu tidak dapat menerima pekerjaan dari agen lain.",
  "error.backend.routineFlowNotOnPath": "Agen ini belum menjadi bagian rutinitas. Hubungkan dulu ke rutinitas.",
  "error.backend.routineFlowDuplicate": "Agen ini sudah terhubung dalam rutinitas ini.",
  "error.backend.routineFlowCycle": "Koneksi ini akan membuat loop.",
  "error.backend.routineFlowLinkLimit": "Satu rutinitas dapat memiliki paling banyak {limit} koneksi.",
  "error.backend.agentWaitLimit":
    "Agen ini sudah punya {count} wait terbuka. Tutup wait dengan openbot.close_wait sebelum membuka yang lain.",
  "error.backend.agentWaitGone": "Wait ini tidak terbuka. Agen menutupnya, atau seseorang membatalkannya.",
  "error.backend.agentWaitNoRequest": "Wait membutuhkan pesan untuk melanjutkan. Giliran ini tidak punya pesan.",
  "error.backend.agentWaitOwnChatOnly":
    "Buka wait hanya di Chat Anda sendiri. Tugas kanal atau pesan tidak dapat menunggu.",
  "error.backend.agentWaitNoteRequired": "Beri catatan singkat yang menjelaskan tujuan wait.",
  "error.backend.agentWaitRoutineGone": "Agen ini tidak punya rutinitas dengan id ini.",
  "error.backend.agentWaitNoRoutine":
    "Hanya jalan salah satu rutinitas Anda yang membangunkan wait, dan Anda tidak punya rutinitas. Buat satu dengan openbot.create_routine, lalu buka wait.",
  "error.backend.markUnreadRemoteUnsupported": "Menandai pesan belum dibaca hanya tersedia untuk agen di komputer ini.",
  "error.backend.messageDeleteUnsupported": "Penghapusan pesan tidak didukung server ini.",
  "error.backend.messageDeleteNotFound": "Pesan ini tidak ada di Chat.",
  "error.backend.messageDeleteBusy": "Pesan ini bagian dari giliran yang berjalan. Hapus saat giliran berakhir.",
  "error.backend.messageDeleteForbidden": "Anda hanya dapat menghapus pesan yang Anda kirim.",
  "error.backend.messagePinNotFound": "Pesan yang akan dipin tidak ada di Chat ini.",
  "error.backend.messagePinLimit": "Chat ini punya 50 pesan yang dipin. Lepas pin satu pesan sebelum memin yang lain.",
  "error.backend.routineFlowHandoffFailed": "Rutinitas tidak dapat menyerahkan pekerjaan ke agen ini.",
  "error.backend.mcpServerLimit": "BINDER menyimpan sampai {limit} server MCP.",
  "error.backend.mcpServerNameTaken": "Server MCP bernama {name} sudah ada.",
  "error.backend.mcpServerInvalid": "BINDER tidak dapat menyimpan konfigurasi server MCP ini.",
  "error.backend.mcpServerNoAnswer": "Server tidak menjawab dalam {seconds} detik.",
  "error.backend.mcpSignInNotAccepted": "Server tidak menerima masuk itu.",
  "error.backend.mcpSignInAccountRefused":
    "Server menolak akun yang Anda pakai untuk masuk. Periksa apakah akun ini dapat memakai layanan. Untuk memakai akun lain, keluar, lalu masuk lagi.",
  "error.backend.mcpSignInClientRefused":
    "Server masuk tidak menerima BINDER saat masuk selesai. Masuk lagi: BINDER mendaftar lagi ke server.",
  "error.backend.googleMcpDailyLimit":
    "{service} mencapai batas BINDER hari ini untuk akun Google ini. Layanan akan berfungsi lagi besok.",
  "error.backend.googleMcpLimited": "Google membatasi penggunaan {service} untuk sementara. Coba lagi nanti.",
  "error.backend.googleAppsLimitReached":
    "{service} berhenti: server ini sudah memakai batas kredit bulanan untuk aplikasi Google. Pemilik atau admin dapat mengubah batas di Pengaturan server > Aplikasi Google.",
  "error.backend.googleAppsNoCredits":
    "{service} berhenti: server ini tidak memiliki kredit yang cukup untuk panggilan aplikasi Google berikutnya. Pemilik atau admin dapat membeli kredit di Pengaturan server > Aplikasi Google.",
  "error.backend.googleAppsCreditsUnavailable":
    "BINDER tidak dapat memperoleh kredit untuk panggilan {service} sekarang. Coba lagi nanti.",
  "error.backend.googleAppsMonthlyLimit":
    "Server ini tidak memiliki sisa panggilan aplikasi Google berbayar bulan ini. Tambahkan kredit, lalu coba lagi.",
  "error.backend.mcpSignInAppRefused":
    "Server masuk tidak menerima aplikasi masuk server ini. Periksa client ID dan client secret aplikasi masuk, lalu masuk lagi.",
  "error.backend.mcpCommandNotFound": "Perintah tidak ditemukan: {command}",
  "error.backend.mcpProviderLimit":
    "Agen ini hanya dapat memakai server MCP dalam jumlah terbatas. Untuk memakai server ini, matikan server MCP yang tidak dibutuhkan agen.",
  "error.backend.mcpRegistrationRefused":
    "Server masuk belum menerima BINDER sebagai aplikasi. Akun Anda bukan penyebabnya. Gunakan cara lain untuk terhubung, misalnya server MCP lokal.",
  "error.backend.googleMcpNeedsClient":
    "Google tidak mendaftarkan BINDER sebagai aplikasi dengan sendirinya, jadi aplikasi ini terhubung dengan klien OAuth dari proyek Google Cloud Anda sendiri. Buka Connect untuk aplikasi ini di Marketplace, ikuti panduan di sana, dan tempel Client ID dan Client Secret Anda ke formulir. Akun Anda bukan penyebabnya.",
  "error.backend.metaMcpNeedsClient":
    "Meta tidak mendaftarkan BINDER sebagai aplikasi dengan sendirinya, jadi Meta Ads terhubung dengan aplikasi Meta dari akun developer Anda sendiri. Buka Connect untuk Meta Ads di Marketplace, ikuti panduan di sana, dan tempel App ID serta App Secret Anda ke formulir. Akun Anda bukan penyebabnya.",
  "error.backend.mcpSignInAbandonedGeneric": "Masuk ditinggalkan.",
  "error.backend.mcpSignInForgotten": "Masuk MCP terlupakan saat sedang berjalan.",
  "error.backend.mcpSignInAbandoned": "Masuk MCP ditinggalkan.",
  "error.backend.mcpSignInNoBrowser": "Masuk MCP ini tidak dapat membuka browser.",
  "error.backend.mcpSignInNotWebPage": "Alamat masuk bukan halaman web.",
  "error.backend.mcpSignInRequired": "Server ini meminta Anda masuk. Pilih Masuk untuk melanjutkan di browser Anda.",
  "error.backend.mcpSignInOnHost": "Server ini meminta masuk. Masuk ke server itu di BINDER pada komputer host.",
  "error.backend.mcpSignInNeedsHttps":
    "Server ini meminta masuk, dan BINDER masuk hanya lewat https. Ubah URL ke {url}.",
  "error.backend.mcpSignInCancelled": "Masuk dibatalkan.",
  "error.backend.mcpSignInTimedOut": "Masuk tidak selesai di browser.",
  "error.backend.mcpSignInRefused": "Halaman masuk menolak akses. Masuk lagi.",
  "error.backend.mcpSignInResponseTimedOut": "Respons masuk tidak tiba tepat waktu.",
  "error.backend.mcpSignInMetadataUnreadable":
    "BINDER tidak dapat membaca informasi masuk server ini. Periksa alamat server lalu coba lagi.",
  "error.backend.mcpSignInAnswerUnreadable":
    "Server masuk mengirim jawaban yang tidak dapat dibaca BINDER. Jika layanan memberi Anda API key atau token, tambahkan ke pengaturan server ini, lalu uji lagi koneksinya.",
  "error.backend.mcpServerExited":
    "Server berhenti sebelum menjawab. Jalankan perintah di terminal untuk melihat kesalahannya.",
  "error.backend.mcpServerExitedWithOutput": "Server berhenti sebelum menjawab. Server menulis: {detail}",
  "error.backend.mcpServerFailedToStart": "Server tidak berjalan: {reason}",
  "error.backend.mcpServerStartAbandoned":
    "{provider} berhenti menunggu sebelum server berjalan, jadi agennya tidak mendapatkan tool server ini.",
  "error.backend.mcpToolSchemaRefused":
    "Tool {tool} milik server ini punya format input yang tidak dapat dibaca penyedia ini. Agen di penyedia lain tetap mendapatkan server.",
  "error.backend.mcpServerSignInForProvider":
    "{provider} tidak dapat memakai server MCP {name}, karena server meminta masuk. Buka {name} di Marketplace, Apps, lalu pilih Masuk.",
  "error.backend.mcpServerFailedForProvider":
    "{provider} tidak dapat memulai server MCP {name}. Buka {name} di Marketplace, Apps, lalu pilih Uji koneksi untuk melihat penyebabnya.",
  "error.backend.mcpServerFailedInProvider":
    "{provider} tidak dapat memulai server MCP {name}. Toolnya tidak tersedia untuk {provider}. {provider} memulai server sendiri, jadi uji koneksi di BINDER dapat lolos. Mulai Chat baru untuk mencoba lagi.",
  "error.backend.mcpServerTimedOutInProvider":
    "{provider} tidak dapat memulai server MCP {name}, karena server tidak menjawab tepat waktu. Mulai Chat baru untuk mencoba lagi.",
  "error.backend.mcpAppReconnect":
    "{name} di ChatGPT meminta Anda masuk lagi. Hubungkan lagi {name} di ChatGPT, lalu tanyakan lagi ke agen.",
  "error.backend.mcpServerSignInPage":
    "Server MCP {name} meminta Anda masuk di halaman web. BINDER tidak membuka halaman ini untuk server, jadi BINDER menolak. Buka {name} di Marketplace, Apps, lalu masuk, kemudian tanyakan lagi ke agen.",
  "error.backend.mcpServerRequestDeclined":
    "Server MCP {name} meminta sesuatu yang tidak dapat ditampilkan BINDER, jadi BINDER menolaknya.",
  "error.backend.mcpRequestDeclined":
    "Server MCP meminta sesuatu yang tidak dapat ditampilkan BINDER, jadi BINDER menolaknya.",
  "error.backend.mcpOAuthProxyUnavailable":
    "BINDER tidak dapat memulai koneksi masuk lokal untuk server ini. Mulai ulang BINDER, lalu coba lagi.",
  "error.backend.mcpOAuthSignInNeeded":
    "Masuk ke server MCP ini sudah berakhir. Pengguna harus masuk lagi ke server itu di BINDER.",
  "error.backend.mcpOAuthRenewalFailed":
    "BINDER tidak dapat memperbarui masuk ke server MCP ini sekarang. Masuk dipertahankan, dan permintaan berikutnya mencoba lagi. Jika kesalahan ini berlanjut, pengguna dapat keluar dari server di BINDER lalu masuk lagi.",
  "error.backend.mcpOAuthRequestRefused":
    "Server MCP menolak permintaan ini, tetapi masuk ke server itu masih aktif. Mungkin akun tidak dapat memakai tool ini, atau masuk tidak memberikan semua akses yang diperlukan. Pengguna dapat memeriksa paket dan akses akun di layanan, atau masuk lagi ke server di BINDER dan mengizinkan semua akses yang diminta.",
  "error.backend.mcpServerUnreachable": "BINDER tidak dapat menjangkau server. Periksa URL dan jaringan Anda.",
  "error.backend.mcpServerCertificateUntrusted":
    "BINDER tidak memercayai sertifikat keamanan server ini. Pastikan komputer yang menjalankan BINDER memercayainya. Jika Anda memercayainya setelah BINDER dimulai, tutup BINDER di komputer tersebut lalu buka lagi.",
  "error.backend.mcpLocalServerOff":
    "Tidak ada server yang menjawab di {address} pada komputer ini. Jalankan server, atau nyalakan di aplikasi yang menjalankannya, lalu coba lagi.",
  "error.backend.mcpServerBlocked":
    "Komputer ini memblokir koneksi ke server. Periksa firewall atau perangkat lunak keamanan Anda, lalu coba lagi.",
  "error.backend.mcpServerIncompatible":
    "Ada yang menjawab di alamat ini, tetapi bukan sebagai server MCP lewat Streamable HTTP. Periksa URL, dan perbarui aplikasi yang menjalankan server.",
  "error.backend.mcpRemoteBridge":
    "{reason} Perintah ini menjalankan bridge mcp-remote. Pilih Streamable HTTP dengan URL {url}, dan BINDER akan memasukkan Anda.",
  "error.backend.oauthNotHttps": "Endpoint OAuth {origin} bukan https, jadi kredensial tidak dikirim.",
  "error.backend.oauthTooManyRedirects": "Endpoint OAuth dialihkan terlalu banyak kali.",
  "error.backend.oauthRedirectOrigin": "Endpoint OAuth dialihkan ke {origin}, jadi kredensial tidak diteruskan.",
  "error.backend.oauthTimedOut": "Tidak ada jawaban dari endpoint OAuth {origin} tepat waktu.",
  "error.backend.oauthResponseTooLarge": "Endpoint OAuth {origin} mengirim respons yang terlalu besar.",
  "error.backend.oauthResponseUnreadable": "Respons endpoint OAuth {origin} tidak dapat dibaca.",
  "error.backend.mcpOAuthPrivateEndpoint":
    "Endpoint OAuth {origin} ada di jaringan privat, tetapi server MCP bersifat publik, jadi kredensial tidak dikirim.",
  "error.backend.sidebarSectionLimit": "Satu server dapat memiliki sampai {limit} bagian sidebar.",
  "error.backend.sectionNameRequired": "Nama bagian wajib diisi.",
  "error.backend.sectionNameTooLong": "Nama bagian terlalu panjang.",
  "error.backend.sidebarFolderTooDeep": "Folder hanya dapat sedalam tiga tingkat.",
  "error.backend.sidebarFolderMoveInvalid": "Folder ini tidak dapat dipindah ke sana.",
  "error.backend.libraryFolderName": "Nama folder harus berisi 1 sampai {limit} karakter.",
  "error.backend.libraryFolderLimit": "Satu server dapat memiliki sampai {limit} folder Library.",
  "error.backend.libraryFolderFileLimit": "Terlalu banyak berkas di folder Library.",
  "error.backend.libraryFolderTooDeep": "Folder Library hanya dapat sedalam {limit} tingkat.",
  "error.backend.libraryFolderGone": "Folder tidak ada atau sudah dihapus.",
  "error.backend.libraryFolderOtherAgent": "Berkas hanya dapat masuk ke folder milik agennya.",
  "error.backend.libraryFolderMoveInvalid": "Folder ini tidak dapat dipindah ke sana.",
  "error.backend.sectionNameDuplicate": "Nama bagian harus unik.",
  "error.backend.directMessageRequired": "Tulis pesan dulu.",
  "error.backend.directMessageTooLong": "Pesan langsung dapat berisi sampai {limit} karakter.",
  "error.backend.directMessageSelf": "Anda tidak dapat mengirim pesan langsung ke diri sendiri.",
  "error.backend.readBoundaryUnavailable": "Batas baca sudah tidak tersedia.",
  "error.backend.sharedFileOutside": "Berkas bersama harus berada di dalam direktori bersama.",
  "error.backend.sharedPathIsFolder": "Path bersama adalah folder, bukan berkas.",
  "error.backend.pathIsFolder":
    "Tautan ini mengarah ke folder, bukan berkas. Minta agen untuk memberikan tautan ke berkas di dalam folder.",
  "error.backend.sharedPathNotFile": "Path bersama bukan berkas.",
  "error.backend.workspaceFileOutside": "Berkas ruang kerja harus berada di dalam ruang kerja agen.",
  "error.backend.workspacePathNotFile": "Path ruang kerja bukan berkas.",
  "error.backend.workspacePathNotDirectory": "Path ruang kerja bukan folder.",
  "error.backend.workspacePathMissing": "Tidak ada apa pun di {path} pada ruang kerja agen {root}.",
  "error.backend.workspacePathMissingForMember": "Tidak ada apa pun di {path} pada ruang kerja agen.",
  "error.backend.useChannelTaskControls": "Gunakan kontrol tugas kanal untuk penugasan ini.",
  "error.backend.editFinished": "Pengeditan ini sudah selesai.",
  "error.backend.editCancelled": "Pengeditan ini dibatalkan, jadi pesan tetap memakai teks aslinya.",
  "error.backend.editSaved": "Pengeditan ini sudah disimpan.",
  "error.backend.editSavedDifferent":
    "Pengeditan ini sudah disimpan dengan isi yang berbeda. Perubahan Anda tidak tersimpan.",
  "error.backend.useChannelTaskControlsWork": "Gunakan kontrol tugas kanal untuk pekerjaan kanal.",
  "error.backend.steerTurnChanged": "Giliran aktif berubah sebelum pesan ini dapat diarahkan.",
  "error.backend.steerUnsupported":
    "Penyedia ini tidak dapat mengarahkan giliran yang berjalan. Pesan Anda tetap di antrean.",
  "error.backend.steerRoutineRun":
    "Rutinitas sedang berjalan sekarang. Pesan Anda tetap di antrean dan mulai sesudah rutinitas.",
  "error.backend.steerQueuedOnly": "Hanya pesan antrean yang dapat diarahkan.",
  "error.backend.promptInactive": "Prompt ini sudah tidak aktif.",
  "error.backend.promptAnswerMismatch": "Jawaban prompt tidak cocok dengan pertanyaan aktif.",
  "error.backend.uiBlockAnswerInvalid": "Jawaban ini tidak cocok dengan blok agen.",
  "error.backend.uiBlockActionNotAllowed": "Hanya pemilik server atau admin yang dapat memilih tindakan ini.",
  "error.backend.approvalInactive": "Persetujuan ini sudah tidak aktif.",
  "error.backend.approvalOwnerOnly": "Hanya pemilik server yang dapat menyetujui tindakan ini.",
  "error.backend.feedbackNeedsPhone":
    "Hanya aplikasi ponsel BINDER yang dapat mengirim laporan ini, karena laporan menambahkan versi ponsel dan log dukungan. Buka Chat ini di ponsel. Jika Anda melihat pesan ini di sana, perbarui aplikasi ponsel.",
  "error.backend.takeoverInactive": "Pengambilalihan browser ini sudah tidak aktif.",
  "error.backend.authSubmitting": "Pengiriman autentikasi sudah berlangsung.",
  "error.backend.apiKeySaveFailed": "BINDER tidak dapat menyimpan API key. Coba lagi.",
  "error.backend.apiKeyNotAllowed": "Hanya pemilik server atau admin yang dapat memasukkan API key.",
  "error.backend.apiKeySaving": "API key sudah sedang disimpan.",
  "error.backend.vaultItemNotAllowed": "Hanya pemilik server atau admin yang dapat menambahkan item ke Brankas.",
  "error.backend.vaultItemSaving": "Item Brankas sudah sedang disimpan.",
  "error.backend.authRequestInactive": "Permintaan autentikasi aman ini sudah tidak aktif.",
  "error.backend.secureAuthUnavailable": "Autentikasi aman tidak tersedia.",
  "error.backend.browserUrlRequired": "URL browser wajib diisi.",
  "error.backend.browserUrlTooLong": "URL browser terlalu panjang.",
  "error.backend.browserTabLimit": "Browser dapat memiliki sampai {limit} tab terbuka.",
  "error.backend.browserProfileMissing":
    "Profil browser agen ini sudah tidak ada. Pilih profil lain di pengaturan agen.",
  "error.backend.browserProfileNotFound": "Profil browser ini sudah tidak ada.",
  "error.backend.browserProfileNameTaken": "Profil browser dengan nama ini sudah ada.",
  "error.backend.browserSessionInUse": "Tab masih memakai sesi browser ini. Coba lagi.",
  "error.backend.browserProfileLimit": "Anda dapat memiliki sampai {limit} profil browser.",
  "error.backend.browserProxyNotFound": "Proxy ini sudah tidak ada.",
  "error.backend.browserProxyAddressInvalid":
    "Ketik alamat proxy seperti socks5://host:1080 atau http://user:password@host:3128.",
  "error.backend.browserProxyLimit": "Anda dapat memiliki sampai {limit} proxy.",
  "error.backend.browserProxyTaken": "Proxy dengan alamat ini sudah ada.",
  "error.backend.browserProxyChanged": "Proxy ini berubah sesudah Anda membukanya. Lihat lagi, lalu coba lagi.",
  "error.backend.browserProxyUnreachable": "Proxy {name} tidak menjawab, jadi halaman tidak terbuka.",
  "error.backend.browserProxySignInRefused": "Proxy {name} menolak masuk, jadi halaman tidak terbuka.",
  "error.backend.browserSystemProxyFailed":
    "Proxy di pengaturan komputer yang menjalankan BINDER tidak menjawab atau menolak koneksi, jadi halaman tidak terbuka. Periksa pengaturan proxy komputer itu.",
  "error.backend.browserProxyComputerUnreachable":
    "Komputer yang dipakai profil ini tidak menjawab, jadi halaman tidak terbuka.",
  "error.backend.browserProxyComputerLocalAddress":
    "Komputer yang dipakai profil ini hanya membuka situs publik. Komputer itu tidak membuka alamat di jaringan lokal, jadi halaman tidak terbuka.",
  "error.backend.browserCertificateUntrusted":
    "Sertifikat keamanan situs ini tidak tepercaya, jadi halaman tidak terbuka.",
  "error.backend.browserLowMemory":
    "Server ini kehabisan memori, jadi browser tidak dapat membuka tab lain. Tutup tab, atau tunggu agen lain selesai.",
  "error.backend.browserOpenFailed": "Tidak dapat membuka {url}: {reason}",
  "error.backend.popupSecureInput":
    "Popup diblokir selama input aman. Selesaikan atau batalkan input aman, lalu coba lagi dari halaman.",
  "error.backend.popupUnsupportedType":
    "Jenis popup ini tidak didukung. Gunakan tautan biasa atau tombol masuk di halaman.",
  "error.backend.popupUnsupportedAddress":
    "Popup ini memakai alamat yang tidak didukung. Gunakan opsi masuk HTTP atau HTTPS di halaman.",
  "error.backend.popupTabLimit": "Batas tab browser tercapai. Tutup tab, lalu coba lagi dari halaman.",
  "error.backend.popupLoadFailed": "Popup tidak dapat dimuat. Coba lagi masuk dari halaman asal.",
  "error.backend.browserTabNotFound": "Tab browser tidak ditemukan.",
  "error.backend.authActive": "Autentikasi sudah aktif.",
  "error.backend.authHttpsRequired": "Autentikasi aman membutuhkan HTTPS.",
  "error.backend.authDigitsRange": "Kode autentikasi membutuhkan 4–12 digit.",
  "error.backend.authExpired": "Permintaan autentikasi kedaluwarsa.",
  "error.backend.authDigitsRequired": "Masukkan jumlah digit yang diminta.",
  "error.backend.browserViewProtected": "Tampilan browser dilindungi selama autentikasi.",
  "error.backend.browserPreviewPageChanged": "Halaman browser berubah selama pratinjau. Coba lagi.",
  "error.backend.browserInputProtected": "Input browser dilindungi selama autentikasi.",
  "error.backend.browserClickMoved":
    "Tidak ada yang diklik. Halaman memindahkan target saat pointer mendekat, dan tekanan jatuh ke {element}. Ambil snapshot baru.",
  "error.backend.browserTypingFocusMoved":
    "Halaman memindahkan fokus dari target sebelum mengetik. Tidak ada yang diketik. Ambil snapshot baru.",
  "error.backend.browserTypingFocusMovedWhileTyping":
    "Halaman memindahkan fokus sebelum semua teks diketik. Hanya bagian pertama teks yang ada di kolom. Ambil snapshot baru dan periksa kolom sebelum mengetik lagi.",
  "error.backend.browserTypingSubmitSkipped":
    "Teks sudah ada di kolom, tetapi halaman memindahkan fokus, jadi Enter tidak terkirim. Jangan ketik lagi teksnya. Ambil snapshot baru.",
  "error.backend.mcpServerHttpCredentials": "Server menjawab {status}. Periksa API key atau kredensial lain.",
  "error.backend.mcpServerHttpUrl":
    "Server menjawab {status}. Periksa URL. Tautan mungkin salah, kedaluwarsa, atau dihapus.",
  "error.backend.mcpServerBlocksNetwork":
    "{host} memblokir koneksi dari jaringan komputer yang menjalankan BINDER. Masuk lagi tidak akan membantu. Coba lagi nanti, atau gunakan jaringan lain.",
  "error.backend.mcpServerBearerKey":
    "Server ini menerima API key, bukan masuk. Di bawah Headers, atur kunci ke Authorization dan nilainya ke Bearer, spasi, dan API key Anda.",
  "error.backend.mcpSignInAppUrl": "Aplikasi masuk membutuhkan URL server yang valid.",
  "error.backend.mcpSignInAppClientId": "Masukkan client ID aplikasi masuk.",
  "error.backend.mcpSignInAppIssuerChanged":
    "Server masuk server MCP ini berubah, jadi BINDER tidak mengirim aplikasi masuk ke server itu. Jika perubahan benar, hapus aplikasi masuk lalu tambahkan lagi.",
  "error.backend.mcpSignInAppNoServer": "Simpan server MCP ini sebagai server URL sebelum menambahkan aplikasi masuk.",
  "error.backend.mcpSignInAppUnavailable": "Komputer ini tidak dapat menyimpan aplikasi masuk.",
  "error.backend.taskMoveRefused":
    "Hanya pesan yang Anda kirim ke agen ini sendirian yang dapat berjalan sebagai tugas.",
  "error.backend.taskNotFound": "Tugas ini tidak tersedia.",
  "error.backend.taskClosed": "Tugas ini ditutup. Buka lagi untuk mengirim pesan.",
  "error.backend.taskStillRunning": "Tugas ini masih berjalan. Tunggu sampai berhenti, lalu tutup.",
  "error.backend.threadNotFound": "Thread ini tidak tersedia.",
  "error.backend.threadStillRunning": "Thread ini masih berjalan. Hentikan, lalu coba lagi.",
  "error.backend.threadArchived": "Thread ini diarsipkan. Pulihkan untuk mengirim pesan.",
  "error.backend.threadTitleRequired": "Beri thread judul singkat.",
  "error.backend.threadOpenLimitReached":
    "Agen ini punya {count} thread terbuka. Arsipkan thread, lalu mulai atau pulihkan thread lain.",
  "error.backend.threadRemoteUnsupported": "Thread hanya tersedia untuk agen di komputer ini.",
  "error.backend.branchSourceBusy": "Hentikan giliran saat ini sebelum membuat cabang Chat ini.",
  "error.backend.branchMessageNotFound": "Anda hanya dapat membuat cabang dari jawaban agen yang sudah selesai.",
  "error.backend.branchRemoteUnsupported": "Cabang hanya tersedia untuk agen di komputer ini.",
  "error.backend.feedbackWithdrawRemoteUnsupported": "Untuk menghapus laporan ini, minta agen menghapusnya.",
  "error.backend.threadMoveRefused":
    "Hanya pesan yang Anda kirim ke agen ini sendirian yang dapat berjalan di thread baru.",
  "error.backend.taskTitleRequired": "Beri tugas judul singkat.",
  "error.backend.taskToolInvalid":
    "Beri tugas judul paling banyak 120 karakter dan brief yang menjelaskan apa yang harus dilakukan.",
  "error.backend.taskOwnChatOnly":
    "Mulai tugas hanya dari Chat Anda sendiri. Kanal, percakapan pesan, atau tugas lain tidak dapat memulai tugas.",
  "error.backend.taskUnfinishedLimit":
    "Agen ini sudah punya {count} tugas yang belum selesai. Mulai tugas lain saat salah satunya berakhir.",
  "error.backend.taskOpenLimitReached":
    "Agen ini punya {count} tugas terbuka. Tutup tugas, lalu mulai atau buka tugas lain.",
  "error.backend.taskRemoteUnsupported": "Tugas hanya tersedia untuk agen di komputer ini.",
  "error.backend.taskStartFailed": "BINDER tidak dapat memulai tugas. Kerjakan di giliran ini saja.",
  "error.backend.dashboardCardLimit": "Dasbor hanya dapat memuat {limit} kartu.",
  "error.backend.dashboardCardGone": "Kartu tidak ada atau sudah dihapus.",
  "error.backend.dashboardCardSize": "Kartu tidak dapat memiliki ukuran ini.",
  "error.backend.dashboardChart": "Bagan pada kartu tidak valid.",
  "error.backend.dashboardContent": "Judul atau isi kartu kosong atau terlalu panjang.",
  "error.backend.dashboardRefresh": "Pembaruan otomatis memerlukan perintah dan interval dari 10 detik sampai 1 hari.",
  "error.backend.googleSignInUnavailable": "BINDER tidak dapat menyelesaikan proses masuk Google. Coba lagi nanti.",
} as const satisfies PartialTranslation<typeof source>;
