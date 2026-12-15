import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/provider";

export const messages = {
  "error.provider.mcpConfig":
    "BINDER tidak dapat mendaftarkan server MCP di konfigurasi Codex. Periksa apakah config.toml Codex Anda valid dan dapat ditulis, lalu mulai ulang BINDER.",
  "error.provider.computerUseConfig":
    "BINDER tidak dapat mendaftarkan Kendali Komputer di konfigurasi Codex. Periksa apakah config.toml Codex Anda valid dan dapat ditulis, lalu mulai ulang BINDER. Anda dapat mematikan Kendali Komputer di pengaturan rekan tim untuk melanjutkan tanpanya.",
  "error.provider.codexUnresponsive": "Codex berhenti menjawab, jadi BINDER mengakhiri prosesnya.",
  "error.provider.acpUnresponsive": "{provider} tidak menjawab tepat waktu, jadi BINDER mengakhiri prosesnya.",
  "error.provider.acpSignInLost":
    "{provider} kehilangan masuknya, jadi BINDER mengakhiri prosesnya. Kirim lagi pesan Anda.",
  "error.provider.acpRefusedUntilRestart":
    "{provider} menolak pesan, jadi BINDER mengakhiri prosesnya. Kirim lagi pesan Anda.",
  "error.provider.acpServerLost": "{provider} kehilangan koneksinya. Kirim lagi pesan Anda.",
  "error.provider.acpServerLostEnded": "{provider} kehilangan koneksinya, jadi BINDER mengakhiri prosesnya.",
  "error.provider.acpSettingsTimedOut": "{provider} tidak menjawab tepat waktu. Coba lagi sebentar lagi.",
  "error.provider.acpPlanUsedUp":
    "{provider} mengatakan paket Anda sudah habis. Pilih model lain, atau tingkatkan paket {provider} Anda.",
  "error.provider.acpMcpNotLoaded":
    "{provider} tidak memuat tool BINDER, jadi agen ini tidak dapat memakainya atau menjangkau rekan timnya. Kebijakan tim {provider} dapat memblokir server MCP lokal. Minta admin tim Anda mengizinkannya, lalu coba lagi.",
  "error.provider.acpOwnMcpServerFailed":
    "{provider} tidak dapat memulai server MCP {name}, jadi balasan berhenti. Server ini ada di pengaturan {provider} Anda sendiri, bukan di BINDER. Hapus server di sana atau perbaiki, lalu mulai Chat baru.",
  "error.provider.endpointsReadOnly":
    "Endpoint tersimpan ditulis BINDER versi lebih baru, atau berkas tidak dapat dibaca. Perbarui BINDER untuk mengubahnya.",
  "error.provider.endpointNoSecureStorage":
    "Komputer ini tidak punya penyimpanan aman, jadi API key atau header tidak dapat disimpan. Hapus, atau gunakan endpoint yang tidak butuh kredensial.",
  "error.provider.endpointDuplicate":
    "Endpoint dengan ID penyedia ini sudah tersimpan. Hapus dulu, atau gunakan ID lain.",
  "error.provider.endpointNotSaved": "Endpoint ini belum tersimpan. Muat ulang daftar lalu coba lagi.",
  "error.provider.endpointKeyForNewAddress":
    "Alamat punya host atau port baru. Masukkan lagi API key dan header, supaya yang tersimpan tidak terkirim ke alamat itu.",
  "error.provider.endpointSecretUnreadable":
    "Komputer ini tidak dapat membaca API key dan header tersimpan. Masukkan lagi API key dan header, supaya tidak ada yang hilang.",
  "error.provider.discoveryTimeout": "{host} tidak menjawab tepat waktu.",
  "error.provider.discoveryUnreachable": "BINDER tidak dapat terhubung ke {host}.",
  "error.provider.discoveryRedirect": "{host} mengirim redirect. Masukkan alamat akhir server.",
  "error.provider.discoveryRefused": "{host} menolak permintaan. Periksa API key dan header.",
  "error.provider.discoveryHttp": "{host} menjawab dengan HTTP {status}.",
  "error.provider.discoveryTooLarge": "Daftar model dari {host} terlalu besar.",
  "error.provider.discoveryInvalid": "{host} tidak mengirim daftar model yang kompatibel dengan OpenAI.",
  "error.provider.detectionSettingsReadOnly":
    "Pengaturan deteksi ditulis BINDER versi lebih baru, atau berkas tidak dapat dibaca. Perbarui BINDER untuk mengubahnya.",
  "error.provider.detectionEntryInvalid":
    "Alamat harus berupa URL http:// atau https:// tanpa kata sandi, dan folder harus berupa path absolut.",
  "error.provider.detectionEntriesTooMany": "Terlalu banyak alamat atau folder.",
  "error.provider.credentialFileUnreadable": "Berkas kredensial penyedia tidak dapat dibaca.",
  "error.provider.credentialFileTooLarge": "Berkas kredensial penyedia terlalu besar.",
  "error.provider.environmentNameInvalid":
    "{name} bukan nama variabel yang valid. Gunakan huruf, angka, dan _, dan jangan mulai dengan angka.",
  "error.provider.environmentNameReserved": "BINDER menetapkan {name} untuk penyedia ini. Hapus variabel ini.",
  "error.provider.environmentNameDuplicate": "{name} ada di daftar lebih dari satu kali.",
  "error.provider.environmentValueTooLong": "Nilai {name} terlalu panjang.",
  "error.provider.environmentTooMany": "Satu penyedia dapat memiliki paling banyak {limit} variabel.",
  "error.provider.environmentSecretsTooLarge":
    "Nilai sensitif terlalu panjang bila digabung. Simpan nilai yang lebih pendek atau lebih sedikit.",
  "error.provider.archiveSpecialFile": "Arsip runtime berisi tautan atau berkas khusus.",
  "error.provider.archiveUnsafePath": "Arsip runtime berisi path yang tidak aman.",
  "error.provider.runtimeSpecialFile": "Runtime berisi tautan atau berkas khusus.",
  "error.provider.codexArchivePath": "Arsip Codex punya path yang tidak diharapkan.",
  "error.provider.codexVersionUnexpected": "Versi runtime Codex tidak diharapkan.",
  "error.provider.claudeArchivePath": "Arsip Claude punya path yang tidak diharapkan.",
  "error.provider.claudePackageMismatch": "Paket Claude tidak cocok dengan katalog runtime.",
  "error.provider.claudeChecksum": "Checksum runtime Claude tidak cocok.",
  "error.provider.claudeLicenseChecksum": "Checksum lisensi Claude tidak cocok.",
  "error.provider.opencodeArchivePath": "Arsip OpenCode punya path yang tidak diharapkan.",
  "error.provider.opencodePackageMismatch": "Paket OpenCode tidak cocok dengan katalog runtime.",
  "error.provider.opencodeChecksum": "Checksum runtime OpenCode tidak cocok.",
  "error.provider.opencodeLicenseChecksum": "Checksum lisensi OpenCode tidak cocok.",
  "error.provider.grokChecksum": "Checksum runtime Grok tidak cocok.",
  "error.provider.grokLicenseChecksum": "Checksum lisensi Grok tidak cocok.",
  "error.provider.grokNoticesChecksum": "Checksum pemberitahuan Grok tidak cocok.",
  "error.provider.bunArchivePath": "Arsip Bun punya path yang tidak diharapkan.",
  "error.provider.bunPackageMismatch": "Paket Bun tidak cocok dengan katalog runtime.",
  "error.provider.bunChecksum": "Checksum runtime Bun tidak cocok.",
  "error.provider.bunLicenseChecksum": "Checksum lisensi Bun tidak cocok.",
  "error.provider.bunxDamaged": "Runner pengelola paket Bun hilang atau rusak.",
  "error.provider.releaseSourcesUnreachable":
    "BINDER tidak dapat menjangkau sumber rilis penyedia. Periksa koneksi lalu coba lagi.",
  "error.provider.runtimesUnsupported": "Runtime penyedia tidak tersedia di platform ini.",
  "error.provider.closing": "BINDER sedang ditutup.",
  "error.provider.removeWhileOn": "Matikan penyedia sebelum menghapus unduhannya.",
  "error.provider.removeWhileDownloading": "Tunggu unduhan selesai, lalu hapus.",
  "error.provider.removeIncomplete": "Program memakai sebagian berkas CLI ini. Tutup program itu, lalu coba lagi.",
  "error.provider.removeDownloadsFailed": "Tidak dapat menghapus unduhan CLI {providers}.",
  "error.provider.cliOverride": "Hapus override path CLI eksplisit sebelum memperbarui di BINDER.",
  "error.provider.runtimeUpdateIncomplete": "Pembaruan runtime tidak selesai.",
  "error.provider.downloadHttp": "Unduhan runtime gagal dengan HTTP {status}.",
  "error.provider.downloadNoData": "Unduhan runtime tidak mengembalikan data.",
  "error.provider.downloadSize": "Unduhan runtime punya ukuran yang tidak diharapkan.",
  "error.provider.downloadIntegrity": "Unduhan runtime gagal dalam pemeriksaan integritas.",
  "error.provider.runtimeReplacing": "Runtime tidak dapat dipasang karena instance lain sedang menggantinya.",
  "error.provider.runtimeFilesInUse":
    "Runtime tidak dapat dipasang karena program lain membuka berkasnya. Tutup program itu lalu coba lagi.",
  "error.provider.metadataHttp": "Unduhan metadata runtime gagal dengan HTTP {status}.",
  "error.provider.metadataIntegrity": "Metadata runtime gagal dalam pemeriksaan integritas.",
  "error.provider.diskSpace": "Ruang disk kosong tidak cukup untuk penyedia ini.",
  "error.provider.unexpectedVersion": "Runtime penyedia mengembalikan versi yang tidak diharapkan.",
  "error.provider.metadataNoData": "Unduhan metadata runtime tidak mengembalikan data.",
  "error.provider.metadataTooLarge": "Metadata runtime terlalu besar.",
  "error.provider.requestFailed": "BINDER tidak dapat mengunduh {url}. {reason}",
  "error.provider.installRecordMismatch": "Catatan pemasangan runtime tidak cocok.",
  "error.provider.runtimeChecksum": "Checksum runtime penyedia tidak cocok.",
  "error.provider.codexReleaseShape": "Rilis Codex punya bentuk yang tidak diharapkan.",
  "error.provider.codexReleaseNoDownload": "Rilis Codex tidak punya unduhan terverifikasi untuk komputer ini.",
  "error.provider.claudeReleaseShape": "Rilis Claude punya bentuk yang tidak diharapkan.",
  "error.provider.grokReleaseVersion": "Rilis Grok punya versi yang tidak diharapkan.",
  "error.provider.blockedListShape": "Daftar versi yang diblokir punya bentuk yang tidak diharapkan.",
  "error.provider.releaseNoDownload": "Rilis {name} tidak punya unduhan terverifikasi.",
  "error.provider.releaseSizeUnknown": "Unduhan rilis tidak punya ukuran yang diketahui.",
  "error.provider.releaseMetadataNotObject": "Metadata rilis bukan objek JSON.",
  "error.provider.releaseCheckHttp": "Pemeriksaan rilis gagal dengan HTTP {status}.",
  "error.provider.releaseMetadataTooLarge": "Metadata rilis terlalu besar.",
  "error.provider.idInvalid": "ID penyedia harus berupa huruf kecil, angka, `-`, atau `_`.",
  "error.provider.baseUrlInvalid": "URL dasar bukan URL.",
  "error.provider.baseUrlProtocol": "URL dasar harus dimulai dengan http:// atau https://.",
  "error.provider.baseUrlCredentials":
    "URL dasar tidak boleh berisi nama pengguna atau kata sandi. Masukkan kredensial di header.",
  "error.provider.modelsRequired": "Setidaknya satu model diperlukan.",
  "error.provider.modelsTooMany": "Terlalu banyak model.",
  "error.provider.modelIdCharacter": "ID model punya karakter yang tidak dapat dipakai.",
  "error.provider.modelIdDuplicate": "Dua model punya ID yang sama.",
  "error.provider.contextWindowInvalid":
    "Jendela konteks model harus berupa bilangan bulat token dari {min} sampai {max}.",
  "error.provider.maxOutputInvalid": "Output maks model harus berupa bilangan bulat token dari {min} sampai {max}.",
  "error.provider.reasoningEffortsInvalid": "Upaya penalaran model tidak valid.",
  "error.provider.inputsInvalid": "Jenis input model tidak valid.",
  "error.provider.headersTooMany": "Terlalu banyak header.",
  "error.provider.headerNameCharacter": "Nama header punya karakter yang tidak diizinkan HTTP.",
  "error.provider.headerNameTooLong": "Nama header terlalu panjang.",
  "error.provider.headerNameDuplicate": "Dua header punya nama yang sama.",
  "error.provider.headerValueInvalid": "Nilai header hilang atau terlalu panjang.",
  "error.provider.headerValueMissing": "Header {name} membutuhkan nilai.",
  "error.provider.apiKeyTooLong": "API key terlalu panjang.",
  "error.provider.localOnly": "Penyedia hanya dapat diubah di komputer yang menjalankan agen.",
  "error.provider.keyRequired": "Kunci penyedia diperlukan.",
  "error.provider.keyTooLong": "Kunci penyedia terlalu panjang.",
  "error.provider.keyInvalidCharacters": "Kunci penyedia berisi spasi atau karakter yang tidak dapat dipakai kunci.",
  "error.provider.noModel": "Penyedia yang dipilih tidak punya model yang tersedia.",
  "error.provider.noModelNamed": "{provider} tidak punya model yang tersedia.",
  "error.provider.acpNoModels":
    "ACP CLI tidak mengiklankan model ACP apa pun. BINDER tidak akan menebak model cadangan.",
  "error.provider.endpointRemoveBusy": "Tunggu giliran aktif dan antrean selesai sebelum menghapus endpoint ini.",
  "error.provider.codexOutdated": "Codex CLI {version} terlalu lama. BINDER membutuhkan 0.156.0 atau lebih baru.",
  "error.provider.codexNotStarted": "Codex CLI ditemukan tetapi tidak dapat dijalankan.",
  "error.provider.codexNotStartedHint":
    "Codex CLI ditemukan tetapi tidak dapat dijalankan. Jalankan `codex --version` di terminal baru.",
  "error.provider.codexManagedNotStarted": "ChatGPT sudah diunduh tetapi tidak dapat dijalankan. Unduh lagi di BINDER.",
  "error.provider.codexMissing": "ChatGPT belum diunduh. Unduh di BINDER untuk melanjutkan.",
  "error.provider.claudeOutdated": "Claude Code {version} terlalu lama. BINDER membutuhkan 2.1.232 atau lebih baru.",
  "error.provider.claudeNotStarted": "Claude CLI ditemukan tetapi tidak dapat dijalankan.",
  "error.provider.claudeNotStartedHint":
    "Claude CLI ditemukan tetapi tidak dapat dijalankan. Jalankan `claude --version` di terminal baru.",
  "error.provider.claudeManagedNotStarted": "Claude sudah diunduh tetapi tidak dapat dijalankan. Unduh lagi di BINDER.",
  "error.provider.claudeMissing": "Claude belum diunduh. Unduh di BINDER untuk melanjutkan.",
  "error.provider.grokOutdated": "Grok CLI {version} terlalu lama. BINDER membutuhkan 1.0.5 atau lebih baru.",
  "error.provider.grokNotStarted": "Grok CLI ditemukan tetapi tidak dapat dijalankan.",
  "error.provider.grokNotStartedHint":
    "Grok CLI ditemukan tetapi tidak dapat dijalankan. Jalankan `grok --version` di terminal baru.",
  "error.provider.grokMissing": "Grok belum diunduh. Unduh di BINDER untuk melanjutkan.",
  "error.provider.opencodeNotStarted": "OpenCode tidak dapat berjalan. Jalankan `opencode --version` di terminal.",
  "error.provider.opencodeMissing": "OpenCode belum diunduh. Unduh di BINDER untuk melanjutkan.",
  "error.provider.codexVersionUnreadable": "Versi Codex CLI tidak dapat dibaca.",
  "error.provider.claudeVersionUnreadable": "Versi Claude CLI tidak dapat dibaca.",
  "error.provider.grokVersionUnreadable": "Versi Grok CLI tidak dapat dibaca.",
  "error.provider.opencodeVersionUnreadable": "Versi OpenCode CLI tidak dapat dibaca.",
  "error.provider.bunVersionUnreadable": "Versi runtime Bun tidak dapat dibaca.",
  "error.provider.connectBeforeProfile": "Hubungkan penyedia yang dipilih sebelum membuat profil.",
  "error.provider.cliNotReady": "CLI {provider} belum siap atau belum masuk.",
  "error.provider.cliTimedOut":
    "{provider} tidak menjawab tepat waktu. Komputer mungkin sibuk. BINDER akan mencoba lagi.",
  "error.provider.cliTimedOutRefresh":
    "{provider} tidak menjawab tepat waktu. Komputer mungkin sibuk. Muat ulang penyedia untuk mencoba lagi.",
  "error.provider.serviceUnreachable":
    "{provider} tidak dapat terhubung ke layanannya. Periksa koneksi internet Anda. BINDER akan mencoba lagi.",
  "error.provider.serviceUnreachableRefresh":
    "{provider} tidak dapat terhubung ke layanannya. Periksa koneksi internet Anda, lalu muat ulang penyedia.",
  "error.provider.acpStartTimedOut": "{provider} tidak selesai memulai dalam {seconds} dtk. Komputer mungkin sibuk.",
  "error.provider.acpModelsTimedOut":
    "{provider} tidak mencantumkan modelnya dalam {seconds} dtk. Komputer mungkin sibuk.",
  "error.provider.startStopped":
    "{provider} tidak berjalan beberapa kali berturut-turut, jadi BINDER berhenti mencoba. Muat ulang penyedia untuk mencoba lagi.",
  "error.provider.tempDiskSpace":
    "{provider} membutuhkan setidaknya 1 GB ruang disk kosong untuk memulai. Kosongkan ruang, lalu muat ulang penyedia.",
  "error.provider.noCodeSignIn": "{provider} tidak dapat masuk dengan kode.",
  "error.provider.codeLoginNoLink": "Penyedia tidak menampilkan tautan masuk. Coba lagi.",
  "error.provider.hostSignInEnded": "{provider} tidak selesai masuk. Coba lagi.",
  "error.provider.codeLoginNotWaiting": "Tidak ada masuk yang menunggu kode. Mulai lagi masuk.",
  "error.provider.codeLoginBadCode": "Tempel kode yang ditampilkan halaman masuk.",
  "error.provider.codeLoginRefused": "Penyedia tidak menerima kode. Mulai lagi masuk.",
  "error.provider.codeLoginUnsupported":
    "Server ini tidak dapat masuk dengan kode yang ditempel. Masuk di komputer server, di browsernya.",
  "error.provider.claudeLoginNotSaved":
    "Claude tidak dapat menyimpan masuknya di Mac. Mulai ulang Mac yang menjalankan BINDER, lalu hubungkan lagi Claude.",
  "error.provider.cliBusyRetry": "CLI {provider} sedang mengerjakan giliran. Tunggu sampai selesai, lalu coba lagi.",
  "error.provider.cliSigningIn": "CLI {provider} sedang masuk. Selesaikan atau batalkan masuk, lalu perbarui.",
  "error.provider.cliBusyUpdate": "CLI {provider} sedang mengerjakan giliran. Tunggu sampai selesai, lalu perbarui.",
  "error.provider.cliSelectFailed": "BINDER tidak dapat memilih CLI terkelola yang terpasang.",
  "error.provider.noAuthenticatedAccount": "{provider} tidak mengembalikan akun yang terautentikasi.",
  "error.provider.codexModelProvider":
    "Codex di komputer ini memakai penyedia model lain, dan penyedia itu tidak memakai masuk ChatGPT atau API key OpenAI. Agen ChatGPT dapat memakai penyedia itu sekarang. Untuk memakai akun ChatGPT Anda, kembalikan penyedia model Codex ke OpenAI.",
  "error.provider.signInExpired": "Masuk {provider} Anda kedaluwarsa. Masuk lagi untuk melanjutkan.",
  "error.provider.cliActivateFailed": "BINDER tidak dapat mengaktifkan CLI terkelola.",
  "error.provider.noMainlandChinaSignIn": "{provider} tidak punya masuk untuk Tiongkok daratan.",
  "error.provider.cliNewVersionNotStarted": "Versi baru tidak berjalan.",
  "error.provider.cliBusyReconnect":
    "CLI {provider} sedang mengerjakan giliran. Tunggu sampai selesai, lalu hubungkan lagi.",
  "error.provider.cliBusySignOut": "CLI {provider} sedang mengerjakan giliran. Tunggu sampai selesai, lalu putuskan.",
  "error.provider.opencodeCredentialsRejected":
    "Penyedia model menolak API key. Perbaiki kunci OpenCode di Pengaturan, atau kunci penyedia dengan `opencode auth login`. Lalu coba lagi atau pilih model lain.\n{detail}",
  "error.provider.opencodeAuthRequired":
    'OpenCode tidak punya masuk untuk penyedia model "{provider}". Pilih model berlabel Free, atau hubungkan penyedia: tempel kunci OpenCode Go di pengaturan OpenCode, atau jalankan `opencode auth login` di terminal. Lalu coba lagi.',
  "error.provider.opencodeAuthRequiredUnknown":
    "OpenCode tidak punya masuk untuk penyedia model ini. Pilih model berlabel Free, atau hubungkan penyedia: tempel kunci OpenCode Go di pengaturan OpenCode, atau jalankan `opencode auth login` di terminal. Lalu coba lagi.",
  "error.provider.opencodeProviderRefused":
    'Penyedia model "{provider}" menolak permintaan. OpenCode punya kunci untuk penyedia ini, jadi penyebabnya dapat berupa jaringan Anda: sebagian penyedia memblokir VPN, proxy, atau sebagian negara. Matikan VPN atau gunakan jaringan lain, lalu coba lagi. Jika kesalahan berlanjut, kunci dapat salah: jalankan `opencode auth login` di terminal lalu masukkan lagi kuncinya.',
  "error.provider.opencodeFreeModelRefused":
    "OpenCode menolak model gratis ini. Sebagian model gratis tidak tersedia di setiap negara. Pilih model lain berlabel Free, atau tempel kunci OpenCode Go di pengaturan OpenCode lalu pilih model OpenCode Go.",
  "error.provider.customEndpointKeyRefused":
    'Endpoint "{provider}" menolak API key atau headernya. Masukkan lagi di Pengaturan Server → Penyedia, lalu coba lagi.',
  "error.provider.customEndpointKeyMissing":
    'Endpoint "{provider}" membutuhkan API key. Tambahkan kunci di Pengaturan Server → Penyedia, lalu coba lagi.',
  "error.provider.opencodeKeyExpired":
    "API key OpenCode Anda kedaluwarsa. Buat kunci baru di OpenCode Console, tempel di pengaturan OpenCode, lalu coba lagi.",
  "error.provider.opencodeKeyRefused":
    "OpenCode Go menolak API key tersimpan Anda. Kunci mungkin kedaluwarsa. Buat kunci baru di OpenCode Console, tempel di pengaturan OpenCode, lalu coba lagi.",
  "error.provider.opencodeServiceFailure":
    "OpenCode tidak dapat menyelesaikan giliran ini karena layanan lokalnya gagal. Coba lagi. Jika kesalahan berlanjut, hubungkan lagi OpenCode di Pengaturan.",
  "error.provider.opencodeStorageFailure":
    "OpenCode tidak dapat menyimpan giliran ini di penyimpanannya sendiri, sehingga giliran dihentikan. Kirim pesan Anda lagi. Jika ini sering terjadi, kurangi jumlah agen OpenCode yang bekerja bersamaan, dan pastikan disk memiliki ruang kosong.",
  "error.provider.opencodeRateLimited":
    "Penyedia model menolak permintaan karena batas lajunya. Tunggu beberapa menit atau pilih model lain, lalu coba lagi.\n{detail}",
  "error.provider.opencodeBilling":
    "Penyedia model menolak permintaan karena penagihan akun. Menunggu tidak memperbaikinya. Tambahkan metode pembayaran atau dana di akun penyedia, atau pilih model lain.\n{detail}",
  "error.provider.opencodeInvalidUpload":
    "Penyedia model OpenCode melaporkan permintaan unggahan yang tidak valid. Pilih model lain dan lanjutkan. Periksa rutinitas tersimpan sebelum membuatnya lagi.\n{detail}",
  "error.provider.opencodeUnreadableContent":
    "Model ini tidak dapat membaca berkas atau gambar di Chat ini. BINDER memulai sesi OpenCode baru dengan riwayat Chat. Kirim lagi pesan Anda tanpa berkas, atau pilih model yang dapat membaca berkas. Jika Anda menambahkan model ini ke penyedia kustom, kosongkan Gambar di Menerima pada pengaturannya.",
  "error.provider.opencodeContextTooSmall":
    "Chat ini tidak muat di jendela konteks model. Di Ollama atau LM Studio, muat model dengan panjang konteks yang lebih besar, lalu masukkan jendela yang sama di pengaturan penyedia BINDER. Atau pilih model yang lebih besar.",
  "error.provider.opencodeTokensPerMinuteTooSmall":
    "Paket penyedia model hanya menerima {limit} token per menit. Pesan ini membutuhkan {requested} token, karena juga memuat instruksi dan tool agen. Menunggu atau memperpendek pesan tidak membantu. Pilih model lain, atau paket yang lebih besar di akun penyedia.",
  "error.provider.opencodeFreeLimit":
    "Model OpenCode gratis sudah mencapai batas pemakaian. Semua model gratis berbagi batas ini. Untuk melanjutkan, tempel kunci OpenCode Go di pengaturan OpenCode, atau pilih model dari penyedia lain.",
  "error.provider.opencodeProviderFailed":
    "Penyedia model gagal di sisinya. Koneksi Anda bukan penyebabnya. Coba lagi nanti atau pilih model lain.\n{detail}",
  "error.provider.opencodeModelUnavailable":
    "Model ini tidak tersedia untuk Anda. Pilih model lain untuk agen ini.\n{detail}",
  "error.provider.opencodeIncompleteReply":
    "Balasan model terpotong atau tidak valid. Kirim lagi pesan Anda, atau pilih model lain.\n{detail}",
  "error.provider.opencodeReasoningOverlap":
    "OpenCode tidak dapat membaca penalaran model ini pada upaya ini. Pilih upaya yang lebih rendah atau model lain, lalu kirim lagi pesan Anda.",
  "error.provider.opencodeNetwork":
    "OpenCode tidak dapat terhubung ke penyedia model. Periksa koneksi jaringan komputer yang menjalankan BINDER, lalu coba lagi.\n{detail}",
  "error.provider.codexStateBusy":
    "ChatGPT masih menyiapkan riwayat lokalnya sesudah mulai sebelumnya. Tunggu beberapa menit, lalu coba lagi.",
  "error.provider.codexThreadInUse":
    "Aplikasi Codex lain membuka Chat ini, misalnya aplikasi desktop Codex, Codex CLI, atau ekstensi IDE. Hanya satu aplikasi yang dapat menulis ke Chat Codex pada satu waktu. Tutup Chat di aplikasi itu, lalu kirim lagi pesan Anda.",
  "error.provider.realtimeLimitZero":
    "Linux menghentikan penyedia karena BINDER punya batas CPU real-time 0. Batas itu berasal dari sistem Anda. Pasang dan jalankan rtkit (`rtkit-daemon`), jalankan `systemctl --user restart xdg-desktop-portal`, lalu mulai ulang BINDER. Memulai ulang xdg-desktop-portal saja tidak membantu selama rtkit hilang.",
  "error.provider.cpuUnsupported": "Prosesor komputer ini tidak dapat menjalankan penyedia ini. Gunakan penyedia lain.",
  "error.provider.opencodeDatabaseNewer":
    "OpenCode tidak dapat membuka databasenya karena OpenCode versi lebih baru mengubahnya. Perbarui OpenCode ke versi 2 atau lebih baru, lalu coba lagi.",
  "error.provider.opencodeNoAnswer":
    "Model OpenCode mengakhiri giliran tanpa jawaban. Coba lagi, atau pilih model lain.",
  "error.provider.opencodeReasoningWithoutAnswer":
    "Model OpenCode mengakhiri giliran sesudah penalarannya, tanpa jawaban. Coba lagi, atau pilih model lain.",
  "error.provider.acpNoAnswer":
    "{provider} mengakhiri giliran tanpa jawaban. Kirim lagi pesannya, atau mulai Chat baru.",
  "error.provider.lowMemoryStopped":
    "{provider} berhenti saat memori server ini hampir habis. Kurangi jumlah agen yang bekerja bersamaan, lalu kirim pesan lagi.",
  "error.provider.lowMemoryStoppedHosted":
    "{provider} berhenti saat memori server ini hampir habis. Kurangi jumlah agen yang bekerja bersamaan, lalu kirim pesan lagi. Paket yang lebih besar memberi server lebih banyak memori.",
  "error.provider.chatgptPageFailed": "BINDER tidak dapat membuka halaman koneksi ChatGPT.",
  "error.provider.noneReady": "Tidak ada penyedia agen yang siap.",
  "error.provider.claudeTurnActive": "Tunggu giliran Claude aktif sebelum memuat ulang konteksnya.",
  "error.provider.codexLoginRequired": "Codex membutuhkan masuk langganan ChatGPT. Jalankan `codex login`.",
  "error.provider.cliUpdateFailed": "BINDER tidak dapat memperbarui CLI {provider}. {reason}",
  "error.provider.tryAgain": "Coba lagi.",
  "error.provider.noAgentProcess": "{provider} tidak punya proses yang berjalan untuk agen ini.",
  "error.provider.stoppedBeforeAgentProcess": "{provider} berhenti sebelum proses agen dimulai.",
  "error.provider.archiveUnreadable": "Arsip runtime tidak dapat dibaca atau memakai format yang tidak didukung.",
  "error.provider.antigravityMissing": "Gemini belum diunduh. Unduh di BINDER untuk melanjutkan.",
  "error.provider.antigravityNotStarted": "Server Gemini ditemukan, tetapi versinya tidak dapat dibaca.",
  "error.provider.antigravityOverrideInvalid":
    "Server Gemini di OPENBOT_ANTIGRAVITY_PATH hilang atau tidak dapat dieksekusi. Perbaiki path atau hapus variabel, lalu mulai ulang BINDER.",
  "error.provider.antigravityVersionUnreadable": "Versi server Gemini tidak dapat dibaca.",
  "error.provider.antigravitySignIn": "Masuk dengan Google untuk memakai Gemini.",
  "error.provider.antigravityModelAtCapacity":
    "Google tidak punya kapasitas gratis untuk model Gemini ini sekarang. Kuota paket Anda bukan penyebabnya. Coba lagi dalam beberapa menit, atau pilih model lain.\n{detail}",
  "error.provider.antigravityRateLimited":
    "Gemini menolak permintaan karena batas laju atau kuota paket tercapai. Tunggu beberapa menit atau pilih model lain, lalu coba lagi.\n{detail}",
  "error.provider.antigravityQuotaReached":
    "Google mengatakan batas pemakaian Gemini tercapai. Batas dapat berlaku untuk satu model, jadi halaman pemakaian paket Anda dapat menunjukkan sisa yang lebih banyak. Pilih model Gemini lain, atau tunggu reset.\n{detail}",
  "error.provider.antigravityModelUnavailable":
    "Gemini tidak dapat memakai model ini sekarang. Pilih model lain, lalu coba lagi.\n{detail}",
  "error.provider.antigravityServiceFailure":
    "Layanan Gemini Google tidak menyelesaikan permintaan. Coba lagi dalam beberapa menit.\n{detail}",
  "error.provider.antigravitySignInRefused":
    "Google tidak menerima masuk Gemini untuk permintaan ini. Kirim lagi pesan Anda. Jika kesalahan berlanjut, hubungkan lagi Gemini di Pengaturan.\n{detail}",
  "error.provider.antigravityRequestRejected":
    "Gemini menolak permintaan ini. Pilih model lain, lalu kirim lagi pesan Anda. Jika gagal lagi, mulai Chat baru.\n{detail}",
  "error.provider.antigravitySessionRejected":
    "Gemini menolak permintaan ini dan tidak memberikan penyebabnya. Item di riwayat Chat dapat menjadi penyebabnya, misalnya gambar yang dibuka agen. BINDER memulai sesi Gemini baru dengan riwayat Chat. Coba lagi. Jika kesalahan berlanjut, pilih model lain.",
  "error.provider.antigravityHistoryUnreadable":
    "Gemini tidak dapat membaca riwayat tersimpan Chat ini. BINDER memulai sesi Gemini baru dengan riwayat Chat. Kirim lagi pesan Anda.",
  "error.provider.antigravityLocationUnsupported":
    "Google tidak mengizinkan Gemini bekerja dari lokasi jaringan komputer yang menjalankan agen ini. Gunakan Gemini di komputer lain, atau pilih penyedia lain untuk agen ini.\n{detail}",
  "error.provider.antigravityConnectionLost":
    "Gemini kehilangan koneksi ke agennya dan berhenti. Kirim pesan untuk melanjutkan.",
  "error.provider.grokServiceFailure":
    "Layanan Grok sedang sibuk atau mengalami kesalahan. Coba lagi dalam beberapa menit, atau pilih model lain.",
  "error.provider.grokConnectionFailed":
    "Grok tidak dapat terhubung ke layanannya. Periksa koneksi internet Anda, lalu kirim lagi pesannya.",
  "error.provider.antigravityRemoteWindowsSignIn":
    "Di host Windows, Gemini membuka halaman Google di host itu sendiri. Hubungkan Gemini di komputer host.",
  "error.provider.cursorArchivePath": "Arsip Cursor punya berkas yang tidak diharapkan.",
  "error.provider.cursorChecksum": "Checksum runtime Cursor tidak cocok.",
  "error.provider.cursorReleaseShape": "Rilis Cursor punya bentuk yang tidak diharapkan.",
  "error.provider.cursorMissing": "Cursor belum diunduh. Unduh di BINDER untuk melanjutkan.",
  "error.provider.cursorNotStarted": "Agen Cursor ditemukan, tetapi versinya tidak dapat dibaca.",
  "error.provider.cursorVersionUnreadable": "Versi agen Cursor tidak dapat dibaca.",
  "error.provider.cursorSignIn": "Masuk dengan Cursor atau atur CURSOR_API_KEY untuk memakai Cursor.",
  "error.provider.clineArchivePath": "Arsip Cline punya path yang tidak diharapkan.",
  "error.provider.clinePackageMismatch": "Paket Cline tidak cocok dengan katalog runtime.",
  "error.provider.clineChecksum": "Checksum runtime Cline tidak cocok.",
  "error.provider.clineLicenseChecksum": "Checksum lisensi Cline tidak cocok.",
  "error.provider.clineMissing": "Cline belum diunduh. Unduh di BINDER untuk melanjutkan.",
  "error.provider.clineOutdated": "Cline CLI {version} terlalu lama. BINDER membutuhkan 3.0.68 atau lebih baru.",
  "error.provider.clineNotStarted": "Cline tidak dapat berjalan. Jalankan `cline --version` di terminal.",
  "error.provider.clineVersionUnreadable": "Versi Cline CLI tidak dapat dibaca.",
  "error.provider.clineSignIn": "Masuk dengan Cline atau atur CLINE_API_KEY untuk memakai Cline.",
  "error.provider.kimiApiKeyConfigWrite": "Tidak dapat menyimpan kunci Kimi ke berkas pengaturan Kimi.",
  "error.provider.kimiArchivePath": "Arsip Kimi punya path yang tidak diharapkan.",
  "error.provider.kimiPackageMismatch": "Paket Kimi tidak cocok dengan katalog runtime.",
  "error.provider.kimiChecksum": "Checksum runtime Kimi tidak cocok.",
  "error.provider.kimiLicenseChecksum": "Checksum lisensi Kimi tidak cocok.",
  "error.provider.kimiMissing": "Kimi belum diunduh. Unduh di BINDER untuk melanjutkan.",
  "error.provider.kimiOutdated": "Kimi CLI {version} terlalu lama. BINDER membutuhkan 2.7.2 atau lebih baru.",
  "error.provider.kimiNotStarted": "Kimi tidak dapat berjalan. Jalankan `kimi --version` di terminal.",
  "error.provider.kimiVersionUnreadable": "Versi Kimi CLI tidak dapat dibaca.",
  "error.provider.kimiSignIn": "Masuk dengan Kimi Code untuk memakai Kimi.",
  "error.provider.devinSignIn": "Masuk dengan Devin untuk memakai Devin.",
  "error.provider.copilotSignIn": "Masuk dengan GitHub atau atur COPILOT_GITHUB_TOKEN untuk memakai GitHub Copilot.",
  "error.provider.mistralSignIn": "Masuk dengan Mistral atau atur MISTRAL_API_KEY untuk memakai Mistral.",
  "error.provider.copilotThinkingRejected":
    "GitHub Copilot tidak dapat memakai model ini: model tidak menerima pengaturan thinking-nya. Pilih model lain untuk agen ini, lalu kirim lagi pesan Anda.",
  "error.provider.usageLimitReached": "Akun mencapai batas pemakaian.",
  "error.provider.claudeContextFull":
    "Chat ini menjadi terlalu panjang untuk Claude. BINDER memulai sesi Claude Code baru dengan riwayat Chat. Coba lagi.",
  "error.provider.claudeApiKeyNoCredit":
    "Saldo kredit API key Anthropic terlalu rendah. Paket Claude tidak membayar permintaan dengan API key. Tambah kredit di Anthropic Console, atau masuk ke Claude di Pengaturan lalu pilih akun Claude di menu model agen.",
  "error.provider.claudeServiceBlocked":
    "Layanan Claude memblokir permintaan ini. Ini biasanya masalah singkat di sisi Claude, bukan masalah akun Anda. Kirim lagi pesannya dalam beberapa menit.",
  "error.provider.foreignReasoning":
    "{provider} tidak menerima penalaran sebelumnya di Chat ini, karena akun atau API key lain yang menerimanya. BINDER memulai sesi {provider} baru dengan riwayat Chat. Coba lagi.",
  "error.provider.codexHistoryItemMissing":
    "Codex tidak dapat melanjutkan Chat ini, karena item di riwayat tersimpannya hilang. BINDER memulai sesi Codex baru dengan riwayat Chat. Coba lagi.",
  "error.provider.codexRequestRefused":
    "{provider} menolak permintaan untuk Chat ini dan tidak memberikan penyebabnya. Ini dapat terjadi di Chat panjang dengan banyak gambar. BINDER memulai sesi {provider} baru dengan riwayat Chat. Coba lagi.",
  "error.provider.codexAudioRefused":
    "Model tidak menerima audio di Chat ini. BINDER memulai sesi Codex baru dengan riwayat Chat. Coba lagi.",
  "error.provider.imageTooSmall":
    "Model tidak menerima gambar di Chat ini karena gambar terlalu kecil. BINDER memulai sesi {provider} baru dengan riwayat Chat. Coba lagi.",
  "error.provider.imageTooLarge":
    "Model tidak menerima gambar di Chat ini karena gambar terlalu besar. BINDER memulai sesi {provider} baru dengan riwayat Chat. Coba lagi.",
  "error.provider.imageCountLimit":
    "Model tidak menerima Chat ini karena Chat punya terlalu banyak gambar. BINDER memulai sesi {provider} baru dengan riwayat Chat. Coba lagi.",
  "error.provider.imageUnreadable":
    "Model tidak dapat membaca gambar di Chat ini. BINDER memulai sesi {provider} baru dengan riwayat Chat. Coba lagi. Jika Anda mengirim gambar, kirim gambar lain.",
  "error.provider.requestTooLarge":
    "Chat ini menjadi terlalu besar untuk dikirim ke model. Gambar di Chat sering menjadi penyebabnya. BINDER memulai sesi {provider} baru dengan riwayat Chat. Coba lagi.",
  "error.provider.opencodeSessionRejected":
    "OpenCode menolak permintaan dan tidak memberikan penyebabnya. Ini dapat terjadi di Chat panjang atau sesudah ganti model. BINDER memulai sesi OpenCode baru dengan riwayat Chat. Coba lagi. Jika kesalahan berlanjut, pilih model lain atau upaya yang lebih rendah.",
  "error.provider.opencodeCompactionFailed":
    "Model tidak dapat meringkas Chat panjang ini untuk memberi ruang di jendela konteksnya. BINDER memulai sesi OpenCode baru dengan riwayat Chat. Coba lagi. Jika kesalahan berlanjut, pilih model yang lebih kuat.",
  "error.provider.museMcpStartupFault":
    "Muse tidak dapat memulai server MCP dan memblokir MCP di sesi ini. BINDER memulai sesi Muse baru dengan riwayat Chat. Coba lagi. Jika kesalahan berlanjut, matikan Kendali Komputer atau server MCP yang gagal untuk agen ini.",
  "error.provider.claudeSessionMissing":
    "Claude Code tidak dapat menemukan sesi tersimpan Chat ini. BINDER memulai sesi Claude Code baru dengan riwayat Chat. Coba lagi.",
  "error.provider.claudeMcpHistoryRefused":
    "Model tidak dapat membaca panggilan tool sebelumnya di chat ini. BINDER memulai sesi Claude Code baru dengan riwayat chat. Coba lagi. Jika error berlanjut, pilih model lain.",
  "error.provider.grokSignIn": "Jalankan `grok login` atau atur XAI_API_KEY untuk memakai Grok.",
  "error.provider.acpSignInTimedOut": "Masuk kehabisan waktu.",
  "error.provider.acpSignInStopped": "Masuk berhenti sebelum selesai.",
  "error.provider.geminiBrowserUnavailable":
    "Gemini tidak dapat membuka halaman masuk. Pasang browser dan xdg-utils, lalu hubungkan dari sesi desktop di host ini. Server tanpa desktop tidak dapat menyelesaikan masuk ini.",
  "error.provider.geminiBrowserOpenFailed":
    "Gemini tidak dapat membuka halaman masuk di browser Anda. Periksa browser default Anda, lalu hubungkan lagi.",
  "error.provider.acpSignInFailed": "Masuk tidak selesai.",
  "error.provider.acpSignInFailedReason": "Masuk tidak selesai: {reason}",
  "error.provider.acpSignInNetwork":
    "Masuk tidak dapat menjangkau server penyedia. Periksa koneksi jaringan dan pengaturan DNS komputer yang menjalankan BINDER, lalu coba lagi.",
  "error.provider.acpSignOutFailed": "Keluar tidak selesai.",
  "error.provider.acpSignOutFailedReason": "Keluar tidak selesai: {reason}",
  "error.provider.acpSignInMethodMissing":
    "Penyedia ini tidak menawarkan masuk ini di komputer ini. Perbarui penyedia, lalu coba lagi.",
  "error.provider.httpsSignInLinkOnly": "Hanya tautan masuk HTTPS yang dapat dibuka di browser.",
  "error.provider.geminiKeyRefused":
    "Gemini menolak API key tersimpan. Ganti atau hapus kunci di Pengaturan, lalu hubungkan lagi.",
  "error.provider.geminiKeyRateLimited":
    "Gemini menolak permintaan karena API key Gemini tersimpan Anda mencapai batas laju atau kuotanya. Kunci dipakai sebagai ganti paket Google Anda. Tunggu beberapa menit atau pilih model lain, lalu coba lagi. Untuk memakai paket Google Anda, hapus kunci di Pengaturan.\n{detail}",
  "error.provider.geminiKeyQuotaZero":
    "API key Gemini tersimpan Anda tidak punya kuota untuk model ini. Kunci dipakai sebagai ganti paket Google Anda. Pilih model lain, atau hapus kunci di Pengaturan untuk memakai paket Google Anda.\n{detail}",
  "error.provider.geminiAccountSettingsUnreadable":
    "Gemini tidak dapat membuka berkas pengaturan akun ini, jadi tidak dapat masuk. Hapus akun ini lalu tambahkan lagi.",
  "error.provider.geminiSettingsUnreadable":
    "Gemini tidak dapat membuka berkas pengaturannya di komputer ini, jadi tidak dapat masuk. Tutup aplikasi lain yang memakai Gemini, lalu tutup dan buka lagi BINDER.",
  "error.provider.geminiVerificationRequired":
    "Google harus memverifikasi akun Anda sebelum Gemini dapat menjawab. Verifikasi akun Google Anda di browser, lalu kirim lagi pesan Anda.",
  "error.provider.keyProviderRefused":
    "{provider} menolak API key tersimpan. Ganti atau hapus kunci di Pengaturan, lalu coba lagi.",
  "error.provider.keyProviderNoBalance":
    "Akun {provider} dari API key tersimpan tidak punya saldo. Tambah kredit ke akun, lalu coba lagi.",
  "error.provider.keyProviderLowCredit":
    "Akun {provider} dari API key tersimpan tidak punya cukup kredit untuk balasan dari model ini. Tambah kredit ke akun, atau pilih model lain, lalu coba lagi.",
  "error.provider.modelServiceRefused":
    "Layanan model menolak permintaan. Pilih model lain, atau periksa akses Anda ke model ini di layanan.",
  "error.provider.modelServiceRefusedReason":
    "Layanan model menolak permintaan: {reason}. Pilih model lain, atau periksa akses Anda ke model ini di layanan.",
  "error.provider.messageTooLarge": "BINDER menghentikan {provider} karena mengirim pesan lebih besar dari {limit} MB.",
  "error.provider.customAgentIdInvalid":
    "ID agen harus berupa huruf kecil, angka, atau `-`, dan tidak boleh berupa ID penyedia bawaan.",
  "error.provider.customAgentEnvInvalid":
    "Nama variabel harus berupa huruf, angka, atau `_`, dan tidak mulai dengan angka. Gunakan tiap nama sekali, paling banyak 16 nama.",
  "error.provider.customAgentUsagePromptInvalid": "Perintah pemakaian harus satu baris paling banyak 256 karakter.",
  "error.provider.customAgentCommandInvalid":
    "Perintah harus berupa path lengkap, path yang dimulai dengan ~/, atau nama perintah tanpa spasi.",
  "error.provider.customAgentArgsInvalid": "Argumen tidak dapat berisi jeda baris. Gunakan paling banyak 32 argumen.",
  "error.provider.customAgentWindowsScript":
    "Perintah .cmd atau .bat hanya dapat memakai huruf, angka, dan - _ . , : = @ + / \\ di argumennya.",
  "error.provider.customAgentNotFound": "BINDER tidak dapat menemukan {command}. Masukkan path lengkap perintah.",
  "error.provider.customAgentCheckTimedOut": "Agen tidak menjawab dalam 20 detik.",
  "error.provider.customAgentCheckStopped": "Agen berhenti sebelum menjawab.",
  "error.provider.customAgentProtocolVersion": "Agen memakai ACP versi {version}. BINDER memakai versi 1.",
  "error.provider.customAgentCheckFailed": "Agen tidak menjawab sebagai agen ACP.",
  "error.provider.customAgentRemoveBusy": "Tunggu giliran aktif dan antrean selesai sebelum menghapus agen kustom ini.",
  "error.provider.customAgentNone": "Tidak ada agen kustom yang tersimpan.",
  "error.provider.customAgentsUnavailable":
    "Server ini tidak dapat mengubah agen kustomnya. Perbarui BINDER di server itu.",
  "error.provider.customAgentMissing": "Agen kustom ini tidak tersimpan sekarang. Pilih model lain.",
  "error.provider.customAgentSignIn": "Masuk dengan perintah agen itu sendiri, lalu coba lagi.",
  "error.provider.customAgentsReadOnly":
    "Agen kustom tersimpan ditulis BINDER versi lebih baru, atau berkas tidak dapat dibaca. Perbarui BINDER untuk mengubahnya.",
  "error.provider.customAgentNoSecureStorage":
    "Komputer ini tidak punya penyimpanan aman, jadi nilai environment tidak dapat disimpan. Hapus nilai itu lalu coba lagi.",
  "error.provider.customAgentNotSaved": "Agen kustom ini belum tersimpan. Muat ulang daftar lalu coba lagi.",
  "error.provider.customAgentWorkspaceOnly": "{reason}. Hanya ruang kerja memblokir ini. Coba Akses penuh.",
  "error.provider.customAgentTooMany": "Anda dapat menyimpan paling banyak {count} agen kustom.",
  "error.provider.customAgentEnvValueMissing": "Masukkan nilai untuk {name}.",
  "error.provider.off": "{provider} mati di BINDER. Nyalakan dulu di pengaturan penyedia.",
  "error.provider.inUse": "Agen memakai {provider}. Ubah modelnya sebelum mematikan penyedia ini.",
  "error.provider.useBusy": "Tunggu pemeriksaan penyedia atau masuk selesai, lalu coba lagi.",
  "error.provider.useSettingsReadOnly":
    "Pengaturan penyedia tersimpan tidak dapat dibaca. Perbarui BINDER sebelum mengubahnya.",
  "error.provider.useChangeFailed": "BINDER tidak dapat mengubah pengaturan penyedia.",
  "error.provider.accountsUnsupported": "{provider} hanya dapat menyimpan satu akun.",
  "error.provider.accountNeedsConnection": "Hubungkan {provider} sebelum menambah akun lain.",
  "error.provider.usageResetUnsupported": "{provider} tidak dapat mereset batas pemakaian.",
  "error.provider.signOutUnsupported": "BINDER tidak dapat memutuskan masuk {provider}.",
  "error.provider.usageResetNotConnected": "Masuk lagi ke akun {provider} ini sebelum mereset pemakaiannya.",
  "error.provider.accountLimit": "{provider} dapat menyimpan paling banyak {limit} akun.",
  "error.provider.accountNotFound": "Akun {provider} ini tidak ada di komputer ini. Muat ulang lalu coba lagi.",
  "error.provider.accountAlreadyAdded": "Akun {provider} ini sudah terhubung.",
  "error.provider.accountDefault": "Akun {provider} pertama tidak dapat dihapus.",
  "error.provider.accountUsesKey":
    "Akun {provider} ini memakai API key tersimpan dan tidak punya masuk. Ubah kunci di Pengaturan Server → Penyedia.",
  "error.provider.accountNeedsKey":
    "Akun {provider} sesudah yang pertama memakai API key. Perbarui BINDER di perangkat ini, lalu coba lagi.",
  "error.provider.accountKeyRefused": "{provider} tidak menerima API key ini. Periksa kunci, lalu coba lagi.",
  "error.provider.accountKeyUnreachable":
    "BINDER tidak dapat menjangkau {provider} untuk memeriksa API key. Periksa koneksi internet, lalu coba lagi.",
  "error.provider.accountKeySignedOut": "{provider} tidak lagi menerima API key akun ini. Beri akun kunci baru.",
  "error.provider.accountInUse": "Agen di akun ini sedang bekerja. Coba lagi saat agen berhenti.",
  "error.provider.accountsReadOnly": "Akun penyedia tersimpan tidak dapat dibaca. Perbarui BINDER sebelum mengubahnya.",
  "error.provider.accountSignedOut": "Akun {provider} ini sudah keluar. Masuk lagi.",
  "error.provider.sessionSettingUnavailable": "Pengaturan ini tidak tersedia di sesi penyedia saat ini.",
  "error.provider.sessionSettingInvalid": "Nilai ini tidak tersedia untuk pengaturan.",
  "error.provider.sessionSettingsBusy": "Tunggu giliran saat ini selesai sebelum mengubah pengaturan sesi.",
  "error.provider.piOutdated":
    "Pi {version} terlalu lama. Pasang Pi 1.1.0 atau lebih baru untuk dukungan RPC dan MCP native.",
  "error.provider.piAuthKeyConfigWrite": "BINDER tidak bisa menulis kunci Pi. auth.json Pi dibiarkan apa adanya.",
  "error.provider.piVendorRequired": "Pilih vendor Pi untuk kunci ini.",
  "error.provider.piVendorInvalid": "Ini bukan vendor kunci API Pi.",
  "error.provider.piVendorEnvRequired": "Vendor Pi ini butuh {vars} selain kunci.",
  "error.provider.nativeMissing": "CLI {provider} belum terpasang. Unduh di Pengaturan.",
  "error.provider.nativeNotStarted": "CLI {provider} tidak dapat berjalan.",
  "error.provider.nativeVersionUnreadable": "Versi CLI {provider} tidak dapat dibaca.",
  "error.provider.piSessionBusy": "Tunggu giliran Pi saat ini selesai.",
  "error.provider.acpSessionBusy": "{provider} masih menyelesaikan giliran yang dihentikan. Coba lagi sebentar lagi.",
  "error.provider.piStopped": "Pi tidak berjalan. Hubungkan Pi lalu coba lagi.",
  "error.provider.piSessionMissing": "Berkas sesi Pi tidak tersedia di komputer ini.",
  "error.provider.piResumeCancelled": "Pi membatalkan lanjut sesi. Coba lagi.",
  "error.provider.piSessionIdentity": "Pi mengembalikan sesi lain. Sesi tersimpan tidak diganti.",
  "error.provider.piExtensionFailed":
    "Pi berhenti karena tidak dapat memuat ekstensi. Hapus atau perbarui ekstensi ini, lalu coba lagi. {detail}",
  "error.provider.piThreadStopped":
    "Pi berhenti tiba-tiba sebelum menyelesaikan giliran ini. Kirim pesan untuk melanjutkan.",
  "error.provider.piModelInvalid": "Pilih model Pi yang menyertakan penyedianya.",
  "error.provider.piToolInvalid": "Tool mengembalikan hasil yang tidak valid.",
  "error.provider.piSignIn": "Gunakan /login di Pi pada komputer host. Tutup Pi saat masuk selesai.",
  "error.provider.museBusy": "Sesi Muse sedang sibuk.",
  "error.provider.museStopped": "Klien Muse tidak berjalan.",
  "error.provider.museUnexpectedProvider": "Muse mengembalikan penyedia model yang tidak diharapkan.",
  "error.provider.museNoActiveTurn": "Muse tidak punya giliran aktif untuk diarahkan.",
  "error.provider.museInvalidProtocol": "Muse mengembalikan respons protokol yang tidak valid.",
  "error.provider.museNotStarted": "Muse tidak berjalan.",
  "error.provider.museNativeWindows": "Muse membutuhkan executable native di Windows.",
  "error.provider.museStartTimeout": "Inisialisasi Muse kehabisan waktu.",
  "error.provider.museStartStopped": "Muse berhenti selama inisialisasi.",
  "error.provider.museProtocolVersion": "Versi protokol Muse tidak didukung.",
  "error.provider.museHistoryRequired": "Muse harus menyimpan riwayat sesi.",
  "error.provider.museRequestUnsupported": "Permintaan server Muse tidak didukung.",
  "error.provider.museConnectionFailed":
    "Koneksi Muse gagal. Lanjutkan percakapan untuk memulihkan riwayat tersimpannya.",
  "error.provider.museUnknownSession": "Sesi Muse tidak dikenal.",
  "error.provider.museInvalidToolResult": "Hasil tool BINDER tidak valid.",
  "error.provider.museMcpRequired": "Muse harus mendukung server MCP sesi.",
  "error.provider.museSessionMismatch": "Muse mengembalikan sesi lain.",
  "error.provider.museCompactRejected": "Muse tidak menerima pemadatan.",
  "error.provider.museTurnMismatch": "Muse mengembalikan giliran lain.",
  "error.provider.museHistoryMismatch": "Riwayat Muse melintasi sesi.",
  "error.provider.museRecoveryFailed": "Muse tidak dapat memulihkan event yang hilang.",
  "error.provider.museHistoryStalled": "Kursor riwayat Muse tidak maju.",
  "error.provider.museApprovalUnavailable": "Muse tidak menawarkan respons persetujuan ini.",
  "error.provider.museHistoryOwner": "Riwayat Muse milik sesi lain.",
  "error.provider.museHistoryMissing": "Muse tidak mengembalikan riwayat sesi.",
  "error.provider.museEmptyInput": "Muse membutuhkan teks atau gambar.",
  "error.provider.museMethodUnsupported": "Muse tidak mendukung {method}.",
  "error.provider.museTurnFailed": "Giliran Muse gagal.",
  "error.provider.museModelUnavailable":
    "Muse tidak dapat memakai model ini. Muse mungkin tidak tersedia di negara tempat agen ini berjalan, atau akun ini tidak punya akses ke model. Pilih model lain, lalu coba lagi.\n{detail}",
  "error.provider.museProfileUnsupported":
    "Muse tidak dapat membuat profil tanpa akses ke tool eksternal. Gunakan penyedia lain untuk membuat profil, lalu pilih Muse untuk agen.",
  "error.provider.museAuthUnverified":
    "Autentikasi Muse belum terverifikasi. Hubungkan di komputer host, atau atur Meta API key.",
  "error.provider.museSignIn": "Masuk ke Muse di komputer host untuk melanjutkan.",
  "error.provider.museKeychainUnavailable":
    "Masuk ke Muse berhasil, tetapi BINDER tidak bisa menyimpan sesi karena keychain sistem tidak tersedia. Tutup BINDER, buka lagi dari Dock atau Finder (bukan dari terminal), lalu masuk sekali lagi.",
  "error.provider.inceptionSignIn": "Tambahkan API key Inception untuk melanjutkan.",
  "error.provider.deepseekSignIn": "Tambahkan API key DeepSeek untuk melanjutkan.",
  "error.provider.openrouterSignIn": "Tambahkan API key OpenRouter untuk melanjutkan.",
  "error.provider.terminalLoginFailed":
    "Terminal masuk tidak dapat dibuka. Buka CLI penyedia di host ini lalu masuk di sana, kemudian muat ulang penyedia.",
  "error.provider.nativeArchiveInvalid": "Unduhan penyedia tidak berisi pemasangan yang valid.",
  "error.provider.nativeChecksum": "Pemasangan penyedia tidak lolos pemeriksaan integritas.",
  "error.provider.registryUnavailable": "Registry ACP tidak tersedia. Coba lagi.",
  "error.provider.registryInvalid": "Registry ACP mengembalikan data yang tidak valid.",
  "error.provider.registryMissing": "Agen ini tidak ada di registry ACP.",
  "error.provider.registryBusy": "Pemasangan sudah berlangsung untuk agen ini.",
  "error.provider.registryCancelled": "Pemasangan agen dibatalkan.",
  "error.provider.registryPrerequisite": "Pasang {tool} di host sebelum memasang agen ini.",
  "error.provider.registryBindingChanged": "Agen kustom berubah selama pemasangan. Coba lagi.",
  "error.provider.registryInstallFailed": "Pemasangan agen gagal. Pemasangan sebelumnya tidak berubah.",
  "error.provider.registryRemoveBusy": "Tunggu pemasangan agen dan pekerjaan ACP aktif selesai sebelum menghapusnya.",
  "error.provider.serviceUnreachableTryAgain":
    "{provider} tidak dapat terhubung ke layanannya. Periksa koneksi internet Anda, lalu coba lagi.",
  "error.provider.acpModelNotOffered":
    "{provider} saat ini tidak menawarkan {model}. Pilih model lain untuk agen ini, lalu coba lagi.",
  "error.provider.antigravityLicenseRefused":
    "Google menyatakan akun Anda tidak memiliki lisensi untuk memakai model ini. Pilih model lain, lalu kirim pesan Anda lagi.\n{detail}",
} as const satisfies PartialTranslation<typeof source>;
