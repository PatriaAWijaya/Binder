import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/workflow";

export const messages = {
  "error.workflow.missing": "Alur kerja ini tidak ada lagi.",
  "error.workflow.versionMissing": "Versi alur kerja ini tidak ada lagi.",
  "error.workflow.annotation": "Teks, catatan, dan bentuk tidak dapat punya koneksi.",
  "error.workflow.port": "Langkah tidak dapat menerima jenis masukan ini.",
  "error.workflow.branch": "Hanya kondisi yang dapat punya koneksi ya dan tidak.",
  "error.workflow.conditionBranch": "Tiap koneksi dari kondisi harus ya atau tidak.",
  "error.workflow.duplicateEdge": "Dua langkah ini sudah punya koneksi ini.",
  "error.workflow.serverTooOld":
    "Server ini tidak mendukung alur kerja. Perbarui BINDER di komputer yang menjalankannya.",
  "error.workflow.nodeUnsupported": "BINDER versi ini belum dapat menjalankan langkah gambar, berkas, dan pesan.",
  "error.workflow.interrupted": "BINDER berhenti saat langkah ini berjalan. Jalankan lagi.",
  "error.workflow.agentMissing": "Pilih agen untuk langkah ini.",
  "error.workflow.taskMissing": "Tugas ini tidak ada lagi.",
  "error.workflow.taskUnsupported":
    "Server ini tidak dapat menjalankan langkah tugas. Perbarui BINDER di komputer yang menjalankannya.",
  "error.workflow.handoffFailed": "BINDER tidak dapat mengirim langkah ini ke agennya.",
  "error.workflow.agentStepEnded": "Pesan agen untuk langkah ini dihapus sebelum ia menjawab.",
  "error.workflow.conditionUnclear": "Model tidak menjawab ya atau tidak.",
  "error.workflow.modelFailed": "Model tidak dapat menjawab. Jalankan langkah lagi.",
  "error.workflow.modelTimedOut":
    "Model tidak menjawab tepat waktu. Pilih usaha yang lebih rendah atau model yang lebih cepat untuk langkah ini, lalu jalankan lagi.",
  "error.workflow.modelToolUse":
    "Model mencoba memakai alat, tetapi langkah ini hanya dapat menjawab dengan teks. Jalankan langkah lagi, atau pilih model lain untuk langkah ini.",
  "error.workflow.modelUnavailable": "Model langkah ini tidak tersedia. Pilih model lain untuk langkah ini.",
  "error.workflow.providerBusy": "Penyedia sibuk. Tunggu beberapa menit, lalu jalankan langkah lagi.",
  "error.workflow.providerOffline":
    "BINDER tidak dapat menjangkau penyedia. Periksa koneksi internet, lalu jalankan langkah lagi.",
  "error.workflow.modelBusy": "Permintaan model lain sedang berjalan. Jalankan langkah lagi sebentar lagi.",
  "error.workflow.mediaFailed": "Model tidak dapat membuat gambar atau video. Jalankan langkah lagi.",
  "error.workflow.pictureMissing": "Gambar tidak lagi ada di server. Kirim lagi.",
  "error.workflow.pictureType": "Pakai gambar PNG, JPEG, atau WebP.",
  "error.workflow.mediaInputMissing": "Gambar dari langkah sebelumnya tidak tersedia. Jalankan langkah itu lagi.",
  "error.workflow.mediaEmptyRequest": "Tulis deskripsi, atau jalankan langkah sebelumnya agar teks atau gambar masuk.",
  "error.workflow.mediaInputNotImage": "Langkah ini hanya menerima gambar, bukan video. Hapus koneksi dari video.",
  "error.workflow.stepMissing": "Langkah ini tidak ada lagi.",
  "error.workflow.nodeMissing": "Langkah ini tidak ada di alur kerja.",
  "error.workflow.runMissing": "Run ini tidak ada lagi.",
  "error.workflow.notRetryable": "Hanya langkah yang gagal atau berhenti yang dapat berjalan lagi.",
  "error.workflow.noDecision": "Langkah ini tidak menunggu keputusan.",
  "error.workflow.outputPlaceMissing": "Pilih tempat pengiriman pesan untuk output ini.",
  "error.workflow.outputChannelMissing": "Pilih kanal untuk output ini.",
  "error.workflow.outputChannelFailed": "BINDER tidak dapat memposting hasil di kanal. Jalankan langkah lagi.",
  "error.workflow.discordNoMessage":
    "Output ini bekerja pada pesan Discord yang memulai run. Mulai run dari mention Discord, atau pilih Post in channel.",
  "error.workflow.slackNoMessage":
    "Output ini bekerja pada pesan Slack yang memulai run. Mulai run dari mention Slack, atau pilih Post in channel.",
  "error.workflow.telegramNoMessage":
    "Output ini bekerja pada pesan Telegram yang memulai run. Mulai run dari mention Telegram, atau pilih Post in chat.",
  "error.workflow.outputConnectionOff": "Koneksi pengiriman pesan output ini mati atau dihapus. Pilih tempat lagi.",
  "error.workflow.outputNotRunning": "Koneksi pengiriman pesan tidak berjalan sekarang. Coba lagi saat berjalan.",
  "error.workflow.outputRefused": "Tempat menolak postingan. Pastikan BINDER dapat memposting di sana.",
  "error.workflow.outputUncertain":
    "Postingan berhenti di tengah jalan. Sebagiannya bisa ada di tempat itu. Lihat di sana sebelum mencoba lagi.",
  "error.workflow.tooLarge":
    "Alur kerja ini terlalu besar untuk disimpan. Hapus sebagian gambar atau teks panjang, lalu coba lagi.",
  "error.workflow.tooLargeToSend":
    "Alur kerja ini terlalu besar untuk dikirim ke komputer lain. Buka di komputer yang menjalankan server.",
  "error.workflow.webhookMissing": "Langkah ini bukan pemicu webhook. Simpan alur kerja, lalu coba lagi.",
  "error.workflow.githubActionMissing": "Pilih apa yang dilakukan output ini di GitHub.",
  "error.workflow.githubRepositoryMissing": "Pilih repositori untuk output ini.",
  "error.workflow.githubItemMissing":
    "Output ini tidak punya issue atau pull request. Mulai run dari event GitHub, atau isi nomornya di masukan.",
  "error.workflow.githubPullRequestOnly": "Aksi ini hanya berlaku untuk pull request.",
  "error.workflow.githubTextMissing": "Output ini tidak punya teks untuk dikirim. Hubungkan langkah yang menulisnya.",
  "error.workflow.githubEventText":
    "Output ini tidak dapat mengirim event mentah pemicu. Letakkan agen di antara pemicu dan output ini.",
  "error.workflow.githubChoiceMissing": "Pilih label atau orang untuk output ini.",
  "error.workflow.githubChoseNothing": "Model tidak memilih label atau orang dari repositori ini.",
  "error.workflow.githubNotConnected": "Hubungkan GitHub di komputer yang menjalankan alur kerja ini.",
  "error.workflow.githubNoAccess":
    "Aplikasi GitHub BINDER tidak dapat melihat repositori atau item ini. Buka GitHub lalu beri akses.",
  "error.workflow.githubNoWrite":
    "Aplikasi GitHub BINDER tidak dapat mengubah repositori ini. Buka GitHub lalu beri akses.",
  "error.workflow.githubLocked": "Percakapan ini terkunci di GitHub.",
  "error.workflow.githubRefused": "GitHub menolak perubahan: {detail}",
  "error.workflow.githubUnreachable": "BINDER tidak dapat menjangkau GitHub. Jalankan langkah lagi.",
  "error.workflow.githubUncertain":
    "Perubahan berhenti di tengah jalan. Perubahan bisa ada di GitHub. Lihat di sana sebelum menjalankan langkah lagi.",
  "error.workflow.githubNoEvent": "GitHub tidak punya issue atau pull request yang dimulai pemicu ini.",
  "error.workflow.sunraSignIn": "Masuk ke Sunra di Apps untuk memakai model Sunra.",
  "error.workflow.sunraNoCredits":
    "Akun Sunra Anda tidak punya cukup kredit. Tambah kredit di sunra.ai/pricing, lalu jalankan langkah lagi.",
  "error.workflow.sunraNeedsPlan":
    "Model Sunra ini butuh paket Sunra. Dapatkan paket di sunra.ai/pricing, atau pilih model lain.",
  "error.workflow.sunraTeamInputs":
    "Sunra hanya memakai gambar masukan dengan akun Personal. Pilih akun Personal Anda di Sunra, atau hapus koneksi gambar.",
  "error.workflow.sunraFailed": "Sunra tidak dapat membuat berkas: {reason}",
  "error.workflow.sunraTimeout":
    "Sunra tidak menyelesaikan berkas tepat waktu. Lihat proyek BINDER di sunra.ai sebelum menjalankan langkah lagi.",
  "error.workflow.higgsfieldSignIn": "Masuk ke Higgsfield di Apps untuk memakai model Higgsfield.",
  "error.workflow.higgsfieldNoCredits":
    "Akun Higgsfield Anda tidak punya cukup kredit. Tambah kredit di higgsfield.ai/pricing, lalu jalankan langkah lagi.",
  "error.workflow.higgsfieldNeedsPlan":
    "Model Higgsfield ini butuh paket Higgsfield. Dapatkan paket di higgsfield.ai/pricing, atau pilih model lain.",
  "error.workflow.higgsfieldBlocked":
    "Higgsfield tidak membuat berkas karena pemeriksaan kontennya menghentikannya. Ubah prompt atau gambar masukan, lalu jalankan langkah lagi.",
  "error.workflow.higgsfieldFailed": "Higgsfield tidak dapat membuat berkas: {reason}",
  "error.workflow.higgsfieldTimeout":
    "Higgsfield tidak menyelesaikan berkas tepat waktu. Lihat riwayat Anda di higgsfield.ai sebelum menjalankan langkah lagi.",
} as const satisfies PartialTranslation<typeof source>;
