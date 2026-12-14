import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/marketplace";

export const messages = {
  // The listing: categories, rows, and the words for each kind of listing.
  "marketplace.category.coding": "Coding",
  "marketplace.category.design": "Desain",
  "marketplace.category.video": "Video",
  "marketplace.category.dataAnalytics": "Data dan Analitik",
  "marketplace.category.documents": "Dokumen",
  "marketplace.category.productivity": "Produktivitas",
  "marketplace.category.research": "Riset",
  "marketplace.category.automation": "Otomatisasi",
  "marketplace.category.marketing": "Pemasaran",
  "marketplace.category.other": "Lainnya",
  "marketplace.loadFailed": "Marketplace tidak dapat dimuat.",
  "marketplace.loading.skills": "Memuat skill",
  "marketplace.loading.agents": "Memuat agen",
  "marketplace.noMatch.skills": "Tidak ada skill yang cocok dengan pencarian ini.",
  "marketplace.noMatch.agents": "Tidak ada agen yang cocok dengan pencarian ini.",
  "marketplace.loadMore": "Muat lebih banyak",
  "marketplace.version": "Versi {version}",

  // The dialog frame: title, close and tabs.
  "marketplace.title": "Marketplace",
  "marketplace.kinds": "Jenis konten Marketplace",
  "marketplace.tab.agents": "Agen",
  "marketplace.tab.skills": "Skill",
  "marketplace.description.apps": "Hubungkan alat dan layanan yang dipakai agen Anda.",
  "marketplace.description.agents": "Agen siap pakai dengan instruksi dan skillnya sendiri.",
  "marketplace.description.skills": "Instruksi yang mengajarkan agen sebuah tugas atau alat.",

  // A plugin link.
  "marketplace.plugins.missing": "Plugin ini tidak ada di katalog BINDER.",

  // The agent page.
  "marketplace.agents.loadingDetail": "Memuat detail agen…",
  "marketplace.agents.skills": "Skill",
  "marketplace.agents.routines": "Rutinitas",
  "marketplace.agents.routineInactive": "Tidak aktif",
  "marketplace.agents.by": "oleh {name}",
  "marketplace.agents.routineCount": { one: "{count} rutinitas", other: "{count} rutinitas" },
  "marketplace.agents.yours": "Agen Anda",
  "marketplace.agents.all": "Semua agen",
  "marketplace.agents.missing": "Agen ini tidak ada di Marketplace.",
  "marketplace.agents.trust.reviewed": "Dibuat oleh pengguna BINDER lain. BINDER meninjaunya sebelum tayang.",
  "marketplace.agents.trust.reviewedBeforeAdd":
    "Dibuat oleh pengguna BINDER lain. BINDER meninjaunya sebelum tayang. Agen ini dapat bertindak atas nama Anda setelah ditambahkan.",
  "marketplace.agents.trust.pending": "Dibagikan oleh pembuatnya sebelum BINDER meninjaunya.",
  "marketplace.agents.trust.pendingBeforeAdd":
    "Dibagikan oleh pembuatnya sebelum BINDER meninjaunya. Agen ini dapat bertindak atas nama Anda setelah ditambahkan.",
  "marketplace.agents.source.pending": "Belum ditinjau",

  // The skill page, and why Try is off.
  "marketplace.skill.loading": "Memuat skill",
  "marketplace.try.readFailed": "BINDER tidak dapat membaca skill agen ini. Coba lagi.",
  "marketplace.try.enable": "Aktifkan skill ini di pengaturan agen untuk mencobanya.",
  "marketplace.try.repair": "Perbaiki skill ini di pengaturan agen untuk mencobanya.",
  "marketplace.try.update": "Perbarui skill ini untuk mencoba versi ini.",
  "marketplace.try.composerUnavailable": "Penyusun agen tidak tersedia.",

  // The Marketplace window. {name} is an agent, app or skill name. {count} is a number.
  "marketplace.open": "Buka {name}",
  "marketplace.tab.apps": "Aplikasi",
  "marketplace.crumbs.label": "Lokasi",
  "marketplace.search.label": "Cari di marketplace",
  "marketplace.search.placeholder": "Cari",
  "marketplace.installs": { one: "{installs} pemasangan", other: "{installs} pemasangan" },
  "marketplace.filter.clear": "Bersihkan filter",
  "marketplace.noMatch.apps": "Tidak ada aplikasi yang cocok dengan pencarian ini.",
  "marketplace.noMatch.filters": "Tidak ada yang cocok dengan filter.",
  "marketplace.noMatch.showAgents": { one: "Tampilkan {count} agen", other: "Tampilkan {count} agen" },
  "marketplace.noMatch.showApps": { one: "Tampilkan {count} aplikasi", other: "Tampilkan {count} aplikasi" },
  "marketplace.noMatch.showSkills": { one: "Tampilkan {count} skill", other: "Tampilkan {count} skill" },
  "marketplace.empty.agents": "Belum ada agen di marketplace.",
  "marketplace.empty.apps": "Belum ada aplikasi di marketplace.",
  "marketplace.empty.skills": "Belum ada skill di marketplace.",
  "marketplace.properties.creator": "Pembuat",
  "marketplace.properties.category": "Kategori",
  "marketplace.properties.version": "Versi",
  "marketplace.properties.updated": "Diperbarui",
  "marketplace.properties.installs": "Pemasangan",

  // Agents.
  "marketplace.agent.add": "Tambah",
  "marketplace.agent.addNamed": "Tambah {name}",
  "marketplace.agent.addAgent": "Tambah agen",
  "marketplace.agent.added": "Ditambahkan",
  "marketplace.agent.updateAvailable": "Pembaruan tersedia",
  "marketplace.agent.update": "Perbarui",
  "marketplace.agent.openChat": "Buka chat",

  // The question before an agent update that meets skills with local changes.
  "marketplace.agentUpdate.title": "Perbarui {name}?",
  "marketplace.agentUpdate.body": {
    one: "{count} skill punya perubahan lokal. Skill itu tetap seperti sekarang kecuali Anda memilih Ganti.",
    other: "{count} skill punya perubahan lokal. Skill itu tetap seperti sekarang kecuali Anda memilih Ganti.",
  },
  "marketplace.agentUpdate.listLabel": "Skill dengan perubahan lokal",
  "marketplace.agentUpdate.keep": "Perubahan Anda tetap ada",
  "marketplace.agentUpdate.lost": "Perubahan Anda akan hilang",
  "marketplace.agentUpdate.choiceLabel": "Pertahankan atau ganti {name}",
  "marketplace.agentUpdate.keepOption": "Pertahankan",
  "marketplace.agentUpdate.replace": "Ganti",
  "marketplace.agentUpdate.others": {
    one: "{count} skill lain juga diperbarui.",
    other: "{count} skill lain juga diperbarui.",
  },
  "marketplace.agentUpdate.confirm": "Perbarui agen",

  // Apps.
  "marketplace.app.connect": "Hubungkan",
  "marketplace.app.reconnect": "Hubungkan lagi",
  "marketplace.app.connectNamed": "Hubungkan {name}",
  "marketplace.app.reconnectNamed": "Hubungkan lagi {name}",
  "marketplace.app.connected": "Terhubung",
  "marketplace.app.attention": "Butuh perhatian",
  // The plugin page alert when only some of its apps or skills are installed. {name} is the plugin name.
  "marketplace.app.partialTitle": "{name} belum lengkap",
  "marketplace.app.partialDescription":
    "Sebagian aplikasi atau skillnya belum terpasang. Menghubungkan lagi akan memasangnya.",
  "marketplace.app.notConnected": "Tidak terhubung",
  // The status of a messaging app whose places are all paused: agents cannot use it until Resume.
  "marketplace.app.paused": "Dijeda",
  "marketplace.app.custom": "Server MCP",
  "marketplace.app.githubTagline": "Repositori, issue, dan pull request",
  "marketplace.app.onePasswordTagline": "Masuk ke situs dengan login yang Anda bagikan",
  "marketplace.app.slackTagline": "Mention dan pesan langsung di Slack",
  "marketplace.app.discordTagline": "Mention dan pesan langsung di Discord",
  "marketplace.app.telegramTagline": "Grup dan chat langsung di Telegram",
  "marketplace.app.whatsappTagline": "Chat Anda sendiri dan orang yang Anda izinkan di WhatsApp",
  "marketplace.app.bitwardenTagline": "Masuk ke situs dengan login dari folder bersama",
  "marketplace.app.protonPassTagline": "Masuk ke situs dengan login dari brankas bersama",
  // The category row in the information of a password manager page: 1Password, Bitwarden and Proton Pass.
  "marketplace.app.onePasswordCategory": "Pengelolaan Login dan Kredensial",
  "marketplace.app.yourApps": "Aplikasi Anda",
  "marketplace.app.addCustom": "Tambah kustom",
  "marketplace.app.server": "Server",
  "marketplace.app.command": "Perintah",
  "marketplace.app.address": "Alamat",
  "marketplace.app.disconnect.title": "Putuskan {name}",
  "marketplace.app.disconnect.description":
    "Hapus {name} dan skillnya dari komputer ini. Anda dapat menghubungkannya lagi nanti.",
  "marketplace.app.disconnect.action": "Putuskan",
  "marketplace.app.remove.title": "Hapus server",
  "marketplace.app.remove.description": "Agen Anda tidak dapat lagi memakai server ini. Pengaturannya dihapus.",
  "marketplace.app.remove.action": "Hapus",
  "marketplace.app.remove.confirmTitle": "Hapus {name}?",
  "marketplace.app.remove.keep": "Pertahankan",
  // Connect meets a server with the app's server name that is not the app. {server} is that name, {name} the app.
  "marketplace.app.replace.title": "Ganti {server}?",
  "marketplace.app.replace.description":
    "Anda sudah punya server bernama {server}, tetapi itu bukan {name}. Ganti dengan {name}? Alamat dan kunci tersimpannya dihapus.",
  "marketplace.app.replace.action": "Ganti",
  // The Remotion Free License check, shown before the first connect.
  "marketplace.app.remotionLicense.title": "Hubungkan {name} dengan Lisensi Gratis?",
  "marketplace.app.remotionLicense.description":
    "Lisensi Gratis Remotion berlaku untuk perorangan, tim sampai 3 orang, nirlaba, dan evaluator. Bila penggunaan Anda tidak memenuhi syarat, beli lisensi sebelum merender. Render memakai kunci lisensi gratis kecuali proyek menetapkan kunci sendiri.",
  "marketplace.app.remotionLicense.action": "Penggunaan saya memenuhi syarat",
  // The plugin page section with one row for each app, and the row text by how the app connects.
  // {name} is the app name, {field} the label of its key field, {host} "this computer" or a server name.
  "marketplace.app.connection": "Koneksi",
  "marketplace.app.access.use": "Dapat memakai",
  "marketplace.app.access.noAgents": "Tidak ada agen",
  "marketplace.app.access.agentsOf": "Agen yang dapat memakai {name}",
  "marketplace.app.access.chooseAgents": "{name}: {summary}. Pilih agen",
  "marketplace.app.access.level": "Akses {role} ke {name}",
  "marketplace.app.setup.account": "Masuk dengan akun {name} Anda di browser.",
  "marketplace.app.setup.key": "Butuh kunci API dari akun {name} Anda.",
  "marketplace.app.setup.keySaved": "{field} tersimpan di {host}.",
  // {host} is "this computer" or a server name.
  "marketplace.app.account.removeDescription": "BINDER menghapus proses masuk akun ini di {host}.",
  "marketplace.app.setup.desktop": "Berjalan di aplikasi desktop {name} di {address}.",
  "marketplace.app.setup.desktopConnected": "Terhubung ke {address}.",
  "marketplace.app.setup.open": "Tidak butuh proses masuk atau kunci.",
  "marketplace.app.blocked.update":
    "{host} menjalankan BINDER versi lama yang tidak dapat menghubungkan aplikasi. Perbarui BINDER di {host}, atau minta pemiliknya memperbaruinya.",
  "marketplace.app.blocked.member":
    "Hanya pemilik atau admin {host} yang dapat menghubungkan aplikasi di sana. Minta salah satu dari mereka menghubungkan {name}, atau memperbarui BINDER di {host} agar anggota dapat menghubungkan aplikasi.",
  "marketplace.app.blocked.mac": "{name} hanya bekerja di Mac yang menjalankan BINDER.",
  "marketplace.app.connectAgain": "Hubungkan lagi",
  "marketplace.app.automation.askOnInstall": "Minta akses macOS saat pemasangan",
  "marketplace.app.automation.title": "Akses ke aplikasi Apple",
  "marketplace.app.automation.description":
    "macOS menampilkan satu perintah untuk setiap aplikasi. Aplikasi yang tertutup terbuka sejenak, lalu keluar.",
  "marketplace.app.automation.request": "Minta akses",
  "marketplace.app.automation.allowed": "BINDER kini dapat mengendalikan semua aplikasi Apple.",
  "marketplace.app.automation.refused":
    "macOS tidak memberi akses ke {apps}. Izinkan BINDER di Pengaturan Sistem › Privasi dan Keamanan › Otomatisasi.",
  "marketplace.app.automation.failed": "BINDER tidak dapat bertanya kepada macOS tentang {apps}. Coba lagi.",
  "marketplace.app.automation.app.calendar": "Kalender",
  "marketplace.app.automation.app.contacts": "Kontak",
  "marketplace.app.automation.app.mail": "Mail",
  "marketplace.app.automation.app.notes": "Catatan",
  "marketplace.app.automation.app.reminders": "Pengingat",
  "marketplace.app.automation.app.messages": "Pesan",
  "marketplace.app.automation.app.safari": "Safari",
  // The plugin page alert when the server refused an app's saved sign-in.
  "marketplace.app.signInTitle": "Masuk lagi ke {name}",
  "marketplace.app.signInDescription":
    "{name} menolak proses masuk yang tersimpan. Agen Anda tidak dapat memakainya sampai Anda masuk lagi.",

  // The catalog apps' listing text, by slug. Each English text is the catalog's own text, byte for
  // byte: a key whose English no longer matches the catalog is not used. The prompts are requests that
  // the user sends to an agent.
  "marketplace.plugin.aave.tagline": "Data dan transaksi Aave",
  "marketplace.plugin.aave.description":
    "Aave membantu pengguna menjelajahi pasar Aave V3 dan V4 yang live, meninjau posisi dompet dan tata kelola DAO, mensimulasikan tindakan pinjaman, dan menyiapkan transaksi non kustodian. Setiap transaksi dikembalikan tanpa tanda tangan: plugin membaca pasar dan menulis panggilan, dan dompet tetap pada pengguna.",
  "marketplace.plugin.aave.app":
    "Pasar V3 dan V4 live, posisi dompet, tata kelola DAO, dan transaksi yang disiapkan, lewat satu server MCP.",
  "marketplace.plugin.aave.prompt.stablecoinYield":
    "Di mana saya dapat memperoleh hasil paling besar dari stablecoin di Aave saat ini?",
  "marketplace.plugin.aave.prompt.usdcRates":
    "Mana yang membayar lebih untuk USDC saat ini, Aave V3 atau V4 di Ethereum?",
  "marketplace.plugin.aave.prompt.healthFactor":
    "Berapa health factor dari 0x0a42b2f3a0d54157dbd7cc346335a4f1909fc02c, dan seberapa jauh dari likuidasi?",
  "marketplace.plugin.canva.tagline": "Desain, aset, dan ekspor",
  "marketplace.plugin.canva.description":
    "Canva memungkinkan pengguna membuat dan mengedit desain dengan kata-kata, mencari pustaka desain mereka sendiri, mengunggah dan mengatur aset, mengekspor dalam format yang dibutuhkan kanal, dan meninggalkan komentar di tempat kerja itu berada. Setiap pengguna masuk ke akun Canva mereka sendiri, dan agen dapat melakukan apa yang dapat dilakukan akun itu.",
  "marketplace.plugin.canva.app":
    "Pembuatan dan pengeditan desain, pencarian pustaka, pengelolaan aset dan merek, ekspor, dan komentar, lewat satu server MCP.",
  "marketplace.plugin.canva.prompt.recentDesign": "Tunjukkan desain Canva saya yang terakhir diedit.",
  "marketplace.plugin.canva.prompt.socialResize":
    "Ubah ukuran poster peluncuran saya untuk Instagram dan ekspor keduanya sebagai PNG.",
  "marketplace.plugin.canva.prompt.deckFromNotes": "Ubah catatan rilis ini menjadi presentasi Canva enam slide.",
  "marketplace.plugin.linear.tagline": "Issue dan triase proyek",
  "marketplace.plugin.linear.description":
    "Linear memungkinkan agen mendaftar issue yang ditugaskan, menriase backlog, memperbarui status, dan membuat draf issue baru di ruang kerja milik akun yang masuk. Setiap pengguna masuk ke akun Linear mereka sendiri lewat browser.",
  "marketplace.plugin.linear.app":
    "Pencarian issue, triase, pembaruan status, dan pembuatan issue, lewat server MCP Linear dengan proses masuk browser.",
  "marketplace.plugin.linear.prompt.myWeek": "Apa yang ditugaskan kepada saya minggu ini?",
  "marketplace.plugin.linear.prompt.backlog": "Triase backlog: apa yang basi, terblokir, atau tidak punya pemilik?",
  "marketplace.plugin.linear.prompt.newIssue":
    "Buat issue untuk crash di antrean sinkronisasi beserta langkah reproduksi.",
  "marketplace.plugin.notion.tagline": "Dokumen dan basis pengetahuan",
  "marketplace.plugin.notion.description":
    "Notion memungkinkan agen membaca dan menulis halaman, mencari di ruang kerja, dan menyimpan catatan rapat dan spesifikasi di tempat tim sudah bekerja. Setiap pengguna masuk ke akun Notion mereka sendiri lewat browser.",
  "marketplace.plugin.notion.app":
    "Pencarian halaman, membaca, menulis, dan navigasi ruang kerja, lewat server MCP Notion dengan proses masuk browser.",
  "marketplace.plugin.notion.prompt.findSpec":
    "Temukan spesifikasi peluncuran saat ini dan ringkas pertanyaan terbukanya.",
  "marketplace.plugin.notion.prompt.meetingNotes":
    "Ubah poin-poin ini menjadi catatan rapat terstruktur di ruang tim saya.",
  "marketplace.plugin.notion.prompt.updateDoc": "Perbarui dokumen orientasi dengan daftar periksa rilis yang baru.",
  "marketplace.plugin.cobrain.tagline": "Memori bersama untuk agen AI Anda",
  "marketplace.plugin.cobrain.description":
    "Cobrain adalah memori Markdown yang dapat dibaca dan ditulis oleh setiap AI yang Anda hubungkan. Agen memuat konteks klien atau proyek sebelum bekerja, mencari catatan dan keputusan lama, dan menyimpan apa yang mereka pelajari sehingga utas berikutnya mulai dari tempat utas terakhir berakhir. Setiap pengguna masuk ke akun Cobrain mereka sendiri.",
  "marketplace.plugin.cobrain.app": "Membaca, mencari, dan menulis catatan di otak Cobrain Anda lewat satu server MCP.",
  "marketplace.plugin.cobrain.prompt.startSession": "Muat konteks Cobrain saya untuk proyek ini sebelum kita mulai.",
  "marketplace.plugin.cobrain.prompt.searchDecision":
    "Cari di catatan Cobrain saya apa yang kami putuskan tentang harga.",
  "marketplace.plugin.cobrain.prompt.saveNote":
    "Simpan catatan di Cobrain tentang apa yang kami lakukan hari ini dan apa yang tersisa.",
  "marketplace.plugin.honcho.tagline": "Memori Anda di berbagai alat AI",
  "marketplace.plugin.honcho.description":
    "Honcho dari Plastic Labs memberi agen memori jangka panjang tentang Anda yang dapat dibagikan alat AI lain yang Anda hubungkan. Agen menyimpan apa yang mereka pelajari, dan Honcho menalarnya untuk membangun model tentang preferensi, tujuan, dan cara kerja Anda. Agen bertanya kepadanya sebelum mulai. Agen BINDER juga menyimpan memorinya sendiri; Honcho adalah memori yang mengikuti Anda ke alat lain. Pesan yang disimpan agen masuk ke akun Honcho Anda.",
  "marketplace.plugin.honcho.app":
    "Simpan dan tanyakan memori jangka panjang di ruang kerja Honcho Anda lewat satu server MCP.",
  "marketplace.plugin.honcho.prompt.recall":
    "Tanya Honcho apa yang ia ketahui tentang cara saya suka bekerja sebelum kita mulai.",
  "marketplace.plugin.honcho.prompt.save": "Simpan keputusan dari utas ini ke Honcho.",
  "marketplace.plugin.honcho.prompt.preferences": "Apa kata Honcho tentang gaya tulisan saya? Pakai untuk draf ini.",
  "marketplace.plugin.honcho.hint.apiKey": "Buat kunci di app.honcho.dev.",
  "marketplace.plugin.hindsight.tagline": "Memori yang belajar seiring waktu",
  "marketplace.plugin.hindsight.description":
    "Hindsight dari Vectorize memberi agen memori jangka panjang di Hindsight Cloud. Agen menyimpan fakta dan kejadian, mengingatnya berdasarkan makna, waktu, dan entitas, dan merenungkannya untuk membentuk model mental. Memori disimpan di bank, dan agen dapat membuat bank untuk setiap proyek atau orang. Agen BINDER juga menyimpan memorinya sendiri; Hindsight adalah memori yang dapat dibagikan alat AI lain yang Anda hubungkan. Apa yang disimpan agen masuk ke akun Hindsight Cloud Anda.",
  "marketplace.plugin.hindsight.app":
    "Menyimpan, mengingat, dan merenungkan memori di bank Hindsight Cloud Anda lewat satu server MCP.",
  "marketplace.plugin.hindsight.prompt.recall":
    "Ingat dari Hindsight apa yang kami ketahui tentang proyek ini sebelum kita mulai.",
  "marketplace.plugin.hindsight.prompt.retain": "Simpan keputusan dan pertanyaan terbuka dari utas ini di Hindsight.",
  "marketplace.plugin.hindsight.prompt.reflect":
    "Renungkan memori Hindsight saya: pola apa yang Anda lihat dalam sebulan terakhir pekerjaan saya?",
  "marketplace.plugin.hindsight.hint.apiKey": "Buat kunci di halaman Connect Hindsight Cloud.",
  "marketplace.plugin.figma.tagline": "Desain dan prototipe",
  "marketplace.plugin.figma.description":
    "Figma memungkinkan agen membaca berkas desain, memeriksa komponen, gaya, dan variabel, dan menyerahkan spesifikasi produksi kepada engineer. Plugin terhubung ke server MCP di aplikasi desktop Figma, di komputer ini. Server hanya dapat membaca desain; dukungan tulis sedang dikerjakan.",
  "marketplace.plugin.figma.app":
    "Konteks desain, metadata, variabel, dan tangkapan layar, lewat server MCP di aplikasi desktop Figma. Hanya baca untuk saat ini.",
  "marketplace.plugin.figma.prompt.handoff": "Serahkan berkas checkout: daftar layar, komponen, dan gaya.",
  "marketplace.plugin.figma.prompt.audit": "Audit berkas ini untuk pemakaian spasi dan warna yang tidak konsisten.",
  "marketplace.plugin.figma.prompt.assets": "Ekstrak ikon pemasaran pada 2x untuk bundle aplikasi.",
  "marketplace.plugin.paper.tagline": "Kanvas desain berbasis HTML dan CSS",
  "marketplace.plugin.paper.description":
    "Paper memungkinkan agen membaca dan menulis berkas desain yang terbuka di Paper Desktop: memeriksa artboard, pilihan, gaya terhitung, JSX, dan token, serta membuat atau mengubah frame, teks, dan gaya. Pasang Paper Desktop, buka sekali, dan buka berkas sebelum Anda mulai. BINDER menjalankan Paper CLI yang dipasang Paper Desktop. Paper tidak butuh kunci. Alat tulis mengubah berkas yang terbuka, jadi tinjau setiap penulisan sebelum Anda menyetujuinya.",
  "marketplace.plugin.paper.app":
    "Membaca dan menulis berkas Paper Desktop yang terbuka, lewat server MCP lokal yang diteruskan Paper CLI. Butuh Paper Desktop dengan berkas terbuka.",
  "marketplace.plugin.paper.prompt.implement":
    "Terapkan frame Paper yang dipilih di codebase ini, dengan konvensi kode kami.",
  "marketplace.plugin.paper.prompt.codeToDesign":
    "Pakai gaya di repositori ini dan rancang halaman pengaturan di Paper.",
  "marketplace.plugin.paper.prompt.tokens":
    "Daftar token desain di berkas Paper yang terbuka dan bandingkan dengan tema kami.",
  "marketplace.plugin.higgsfield.tagline": "Gambar, video, dan audio AI",
  "marketplace.plugin.higgsfield.description":
    "Higgsfield memungkinkan agen membuat gambar, video, karakter, dan audio dengan model Higgsfield seperti Seedance, Kling, Veo, dan MiniMax Hailuo, memeriksa saldo kredit, dan menjelajahi Asset Library. Hasil disimpan ke Aset Higgsfield pengguna. Setiap pengguna masuk ke akun Higgsfield mereka sendiri lewat browser. Setiap pembuatan memakai kredit akun itu dengan tarif standar, juga pada paket tanpa batas.",
  "marketplace.plugin.higgsfield.app":
    "Pembuatan gambar, video, dan audio, karakter, kredit, dan aset, lewat server MCP Higgsfield dengan proses masuk browser.",
  "marketplace.plugin.higgsfield.prompt.credits": "Berapa kredit Higgsfield yang saya miliki?",
  "marketplace.plugin.higgsfield.prompt.productShot":
    "Buat foto produk Higgsfield berupa mug keramik di atas meja kayu.",
  "marketplace.plugin.higgsfield.prompt.clip": "Buat video Higgsfield 5 detik tentang ombak saat matahari terbenam.",
  "marketplace.plugin.sunra.tagline": "Gambar, video, audio, dan 3D AI",
  "marketplace.plugin.sunra.description":
    "Sunra memungkinkan agen membuat gambar, video, audio, dan model 3D dengan model seperti GPT Image, Nano Banana, Seedream, FLUX, Seedance, Kling, dan Veo, memeriksa saldo kredit, dan membaca hasilnya. Hasil masuk ke proyek di akun Sunra pengguna. Setiap pengguna masuk ke akun Sunra mereka sendiri lewat browser. Sunra lebih dulu mengutip biaya setiap pembuatan, dan memakai kredit akun itu hanya setelah dikonfirmasi.",
  "marketplace.plugin.sunra.app":
    "Pembuatan gambar, video, audio, dan 3D, kredit, dan hasil, lewat server MCP Sunra dengan proses masuk browser.",
  "marketplace.plugin.sunra.prompt.balance": "Berapa kredit Sunra yang saya miliki?",
  "marketplace.plugin.sunra.prompt.poster": "Buat poster Sunra tentang pasar malam saat hujan, dalam format potret.",
  "marketplace.plugin.sunra.prompt.clip":
    "Buat video Sunra 5 detik tentang perahu kertas di sungai. Beri tahu saya biayanya dulu.",
  "marketplace.plugin.elevenlabs.tagline": "Ucapan, suara, dan agen suara",
  "marketplace.plugin.elevenlabs.description":
    "ElevenLabs memungkinkan agen mengubah teks menjadi ucapan, bekerja dengan suara, dan membuat, menguji, dan meninjau agen suara ElevenLabs beserta percakapannya. Audio yang dibuat kembali sebagai tautan unduhan berumur pendek. Setiap pengguna masuk ke akun ElevenLabs mereka sendiri lewat browser, dan setiap pembuatan memakai kredit akun itu.",
  "marketplace.plugin.elevenlabs.app":
    "Teks ke ucapan, suara, dan pengelolaan agen suara, lewat server MCP ElevenLabs dengan proses masuk browser.",
  "marketplace.plugin.elevenlabs.prompt.speech":
    "Bacakan paragraf ini dengan suara ElevenLabs yang tenang dan beri saya audionya.",
  "marketplace.plugin.elevenlabs.prompt.agents":
    "Daftar agen suara ElevenLabs saya dan suara yang dipakai masing-masing.",
  "marketplace.plugin.elevenlabs.prompt.conversations":
    "Ringkas sepuluh percakapan terakhir dari agen suara dukungan saya.",
  "marketplace.plugin.appleApps.tagline": "Mail, Kalender, dan lainnya di Mac Anda",
  "marketplace.plugin.appleApps.description":
    "Aplikasi Apple memungkinkan agen memakai Mail, Kalender, Kontak, Pengingat, Catatan, Pesan, dan Safari di Mac ini. Hanya bekerja di macOS. BINDER menjalankan mcp-icloud, server komunitas yang tidak dibuat oleh Apple atau BINDER. Server mengendalikan aplikasi lewat AppleScript, di komputer ini, dan tidak butuh akun dan kunci. Saat Anda memasangnya, BINDER dapat meminta akses macOS ke semua aplikasi ini sekaligus, dengan satu perintah untuk setiap aplikasi. Bila tidak, macOS bertanya saat pertama kali agen memakai aplikasi. Untuk mengubahnya nanti, buka Pengaturan Sistem › Privasi dan Keamanan › Otomatisasi. Agen dapat mengirim email dan iMessage, serta mengubah atau menghapus acara, kontak, dan pengingat, jadi tinjau setiap penulisan sebelum Anda menyetujuinya. Apa yang dibaca alat, seperti teks email, masuk ke penyedia model agen.",
  "marketplace.plugin.appleApps.app":
    "Mail, Kalender, Kontak, Pengingat, Catatan, Pesan, dan Safari, lewat server mcp-icloud lokal. Butuh macOS dan akses Otomatisasi.",
  "marketplace.plugin.appleApps.prompt.unread": "Ringkas email saya yang belum dibaca di Apple Mail hari ini.",
  "marketplace.plugin.appleApps.prompt.today": "Apa yang ada di Kalender Apple saya hari ini dan besok?",
  "marketplace.plugin.appleApps.prompt.schedule":
    "Temukan email terbaru tentang rapat proyek dan tambahkan rapat itu ke kalender saya.",
  "marketplace.plugin.sentry.tagline": "Kesalahan dan triase crash",
  "marketplace.plugin.sentry.description":
    "Sentry memungkinkan agen mencari kesalahan terbaru, memeriksa stack trace dan rilis yang terdampak, dan meringkas apa yang rusak sesudah deploy. Setiap pengguna masuk ke akun Sentry mereka sendiri lewat browser.",
  "marketplace.plugin.sentry.app":
    "Pencarian kesalahan, pemeriksaan issue, dan kesehatan rilis, lewat server MCP Sentry dengan proses masuk browser.",
  "marketplace.plugin.sentry.prompt.newErrors": "Kesalahan baru apa yang muncul sejak deploy kemarin?",
  "marketplace.plugin.sentry.prompt.topCrash": "Jelaskan crash teratas di proyek seluler dan kemungkinan penyebabnya.",
  "marketplace.plugin.sentry.prompt.releaseHealth": "Seberapa sehat rilis saat ini dibanding yang terakhir?",
  "marketplace.plugin.gitlab.tagline": "Issue, merge request, dan pipeline",
  "marketplace.plugin.gitlab.description":
    "GitLab memungkinkan agen mencari proyek, membaca dan membuat issue, meninjau dan memperbarui merge request, membaca berkas dan commit repositori, dan memeriksa pipeline dan job CI di GitLab.com. Setiap pengguna masuk ke akun GitLab mereka sendiri lewat browser. Agen mendapat izin yang sama dengan pengguna: mereka dapat mendorong commit, mengubah issue dan merge request, dan menggabungkannya. Untuk GitLab self-hosted, tambah server MCP dengan alamat GitLab Anda diikuti /api/v4/mcp di pengaturan server MCP, dan masuk di sana.",
  "marketplace.plugin.gitlab.app":
    "Proyek, issue, merge request, repositori, dan pipeline CI, lewat server MCP GitLab dengan proses masuk browser.",
  "marketplace.plugin.gitlab.prompt.reviewQueue": "Merge request mana yang menunggu tinjauan saya?",
  "marketplace.plugin.gitlab.prompt.failedPipeline": "Mengapa pipeline terakhir di branch default gagal?",
  "marketplace.plugin.gitlab.prompt.newIssue":
    "Buat issue untuk crash di antrean sinkronisasi beserta langkah reproduksi.",
  "marketplace.plugin.vercel.tagline": "Deployment, log build, dan proyek",
  "marketplace.plugin.vercel.description":
    "Vercel memungkinkan agen mendaftar proyek dan deployment terbaru, membaca log build dan runtime, dan menemukan penyebab build gagal. Setiap pengguna masuk ke akun Vercel mereka sendiri lewat browser dan memilih tim yang dapat dipakai agen. Di tim itu, agen mendapat hak yang sama dengan akun pengguna. Mereka juga dapat mengubah variabel lingkungan, domain, catatan DNS, dan deployment, serta membeli domain.",
  "marketplace.plugin.vercel.app":
    "Proyek, deployment, log build, dan log runtime, lewat server MCP Vercel dengan proses masuk browser.",
  "marketplace.plugin.vercel.prompt.failedBuild": "Mengapa deployment produksi terakhir gagal?",
  "marketplace.plugin.vercel.prompt.recentDeployments": "Daftar deployment hari ini dan statusnya.",
  "marketplace.plugin.vercel.prompt.runtimeErrors":
    "Rute mana yang mengalami kesalahan runtime dalam satu jam terakhir?",
  "marketplace.plugin.cloudflare.tagline": "Workers, DNS, penyimpanan, dan log",
  "marketplace.plugin.cloudflare.description":
    "Cloudflare memungkinkan agen mendaftar dan mengelola Workers, catatan DNS, R2, D1, dan KV lewat Cloudflare API, menanyakan log Workers, dan mencari dokumentasi Cloudflare. Setiap pengguna masuk ke akun Cloudflare mereka sendiri lewat browser. Di halaman persetujuan Cloudflare, pilih Hanya baca: default Minimal tidak membiarkan agen melihat Workers, log, atau catatan DNS. Dengan izin tulis, agen dapat men-deploy dan menghapus Workers, mengubah catatan DNS, dan mengubah pengaturan akun lain.",
  "marketplace.plugin.cloudflare.app":
    "Workers, DNS, penyimpanan, dan log, lewat server MCP Cloudflare API dengan proses masuk browser.",
  "marketplace.plugin.cloudflare.prompt.workers": "Workers mana yang di-deploy di akun Cloudflare saya?",
  "marketplace.plugin.cloudflare.prompt.errors":
    "Workers Cloudflare mana yang mencatat kesalahan dalam satu jam terakhir?",
  "marketplace.plugin.cloudflare.prompt.dns": "Daftar catatan DNS setiap zona di akun Cloudflare saya.",
  "marketplace.plugin.supabase.tagline": "Database, log, dan edge function",
  "marketplace.plugin.supabase.description":
    "Supabase memungkinkan agen mendaftar proyek, menjalankan SQL, membaca skema tabel dan log, memeriksa penasihat keamanan dan kinerja, mengelola edge function dan branch, dan mencari dokumentasi Supabase. Setiap pengguna masuk ke akun Supabase mereka sendiri lewat browser dan memilih organisasi. Agen mendapat akses penuh: mereka dapat menjalankan SQL yang mengubah atau menghapus data, menerapkan migrasi, men-deploy edge function, dan membuat atau menjeda proyek.",
  "marketplace.plugin.supabase.app":
    "Database, log, dan edge function, lewat server MCP Supabase dengan proses masuk browser.",
  "marketplace.plugin.supabase.prompt.projects": "Proyek apa saja yang ada di organisasi Supabase saya?",
  "marketplace.plugin.supabase.prompt.tables": "Daftar tabel dan kolom database Supabase saya.",
  "marketplace.plugin.supabase.prompt.errors":
    "Kesalahan apa yang dicatat proyek Supabase saya dalam satu jam terakhir?",
  "marketplace.plugin.context7.tagline": "Dokumentasi pustaka terkini",
  "marketplace.plugin.context7.description":
    "Context7 mengambil dokumentasi dan referensi API terkini untuk pustaka dan framework, jadi jawaban memakai versi yang benar-benar dipakai proyek. Tidak butuh akun dan kunci.",
  "marketplace.plugin.context7.app":
    "Pencarian dokumentasi pustaka terkini, lewat server MCP Context7 tanpa proses masuk.",
  "marketplace.plugin.context7.prompt.apiCheck": "Apa API terkini untuk daftar tervirtualisasi di framework ini?",
  "marketplace.plugin.context7.prompt.migrate": "Apa yang berubah antara v2 dan v3 router ini?",
  "marketplace.plugin.context7.prompt.example": "Tunjukkan contoh terkini untuk unggahan berkas terautentikasi.",
  "marketplace.plugin.stripe.tagline": "Tinjauan pembayaran dan penagihan",
  "marketplace.plugin.stripe.description":
    "Stripe memungkinkan agen mencari pembayaran, pelanggan, dan faktur, serta membuat draf tautan pembayaran, di akun yang dapat dijangkau pengguna yang masuk. Setiap pengguna masuk ke akun Stripe mereka sendiri lewat browser.",
  "marketplace.plugin.stripe.app":
    "Pencarian pembayaran, pelanggan, dan faktur, lewat server MCP Stripe dengan proses masuk browser.",
  "marketplace.plugin.stripe.prompt.payment": "Cari pembayaran ini dan jelaskan mengapa gagal.",
  "marketplace.plugin.stripe.prompt.customer": "Ringkas faktur pelanggan ini dan saldo terutangnya.",
  "marketplace.plugin.stripe.prompt.link": "Buat draf tautan pembayaran untuk paket Pro seharga 49 per bulan.",
  "marketplace.plugin.revenuecat.tagline": "Langganan, produk, dan paywall",
  "marketplace.plugin.revenuecat.description":
    "RevenueCat memungkinkan agen membaca dan mengubah penyiapan langganan dalam aplikasi Anda: aplikasi, produk, entitlement, offering, paket, paywall, dan eksperimen. Agen juga dapat mencari pelanggan dan pembeliannya, serta membaca grafik dan metrik. Kunci API rahasia RevenueCat dimasukkan ke satu header Authorization. Kunci itu menjangkau satu proyek. Dengan kunci hanya baca, agen hanya dapat membaca. Dengan kunci tulis, agen dapat mengirim produk ke App Store untuk ditinjau, memberi entitlement kepada pelanggan, dan menghapus paket, aturan penargetan, dan webhook.",
  "marketplace.plugin.revenuecat.app":
    "Produk, entitlement, offering, paywall, dan metrik, lewat server MCP RevenueCat dengan kunci API rahasia.",
  "marketplace.plugin.revenuecat.prompt.offerings": "Offering dan paket apa yang dimiliki proyek RevenueCat saya?",
  "marketplace.plugin.revenuecat.prompt.revenue":
    "Bagaimana pendapatan RevenueCat dan langganan aktif saya berubah bulan ini?",
  "marketplace.plugin.revenuecat.prompt.customer":
    "Entitlement apa yang dimiliki pelanggan RevenueCat ini, dan kapan kedaluwarsa?",
  "marketplace.plugin.revenuecat.hint.apiKey":
    "Di dasbor RevenueCat, buka kunci API di proyek Anda dan buat kunci API rahasia. Kunci hanya baca cukup untuk melihat data.",
  "marketplace.plugin.posthog.tagline": "Analitik produk dan flag",
  "marketplace.plugin.posthog.description":
    "PostHog memungkinkan agen menanyakan event dan funnel, memeriksa feature flag, dan meringkas apa yang berubah sesudah rilis. Kunci API pribadi dari pengaturan proyek dimasukkan ke satu header Authorization.",
  "marketplace.plugin.posthog.app":
    "Akses event, funnel, dan feature flag, lewat server MCP PostHog dengan kunci API pribadi.",
  "marketplace.plugin.posthog.prompt.funnel": "Bagaimana funnel pendaftaran dalam 14 hari terakhir?",
  "marketplace.plugin.posthog.prompt.flag": "Feature flag mana yang aktif untuk pengguna ini?",
  "marketplace.plugin.posthog.prompt.release": "Apakah aktivasi berubah sesudah rilis minggu lalu?",
  "marketplace.plugin.airtable.tagline": "Basis dan catatan",
  "marketplace.plugin.airtable.description":
    "Airtable memungkinkan agen mendaftar basis, membaca dan memperbarui catatan, dan meringkas isi tabel. Kunci API dari halaman akun diteruskan ke server lokal sebagai satu variabel lingkungan.",
  "marketplace.plugin.airtable.app":
    "Daftar basis dan akses catatan, lewat server MCP lokal dengan kunci API Airtable.",
  "marketplace.plugin.airtable.prompt.bases": "Basis apa saja yang dapat saya akses?",
  "marketplace.plugin.airtable.prompt.records": "Ringkas tabel pelacak peluncuran.",
  "marketplace.plugin.airtable.prompt.update": "Tandai fitur yang sudah dikirim sebagai selesai di basis roadmap.",
  "marketplace.plugin.firecrawl.tagline": "Ekstraksi web dan pencarian",
  "marketplace.plugin.firecrawl.description":
    "Firecrawl memungkinkan agen mengikis halaman, mengekstrak data terstruktur, dan mencari web lewat satu API. Kunci API dari dasbor Firecrawl diteruskan ke server lokal sebagai satu variabel lingkungan.",
  "marketplace.plugin.firecrawl.app":
    "Pengikisan halaman, ekstraksi, dan pencarian web, lewat server MCP lokal dengan kunci API Firecrawl.",
  "marketplace.plugin.firecrawl.prompt.scrape": "Ekstrak tabel harga dari halaman ini sebagai data terstruktur.",
  "marketplace.plugin.firecrawl.prompt.research": "Riset harga kompetitor dan kutip setiap halaman sumber.",
  "marketplace.plugin.firecrawl.prompt.monitor": "Apa yang berubah di halaman changelog kami bulan ini?",
  "marketplace.plugin.braveSearch.tagline": "Pencarian web privat",
  "marketplace.plugin.braveSearch.description":
    "Brave Search memungkinkan agen mencari web dan hasil lokal tanpa pelacakan. Kunci API dari dasbor Brave Search API diteruskan ke server lokal sebagai satu variabel lingkungan.",
  "marketplace.plugin.braveSearch.app": "Pencarian web dan lokal, lewat server MCP lokal dengan kunci API Brave.",
  "marketplace.plugin.braveSearch.prompt.search": "Apa kata pengulas tentang versi framework ini?",
  "marketplace.plugin.braveSearch.prompt.news": "Temukan pengumuman hari ini untuk area produk ini.",
  "marketplace.plugin.braveSearch.prompt.compare": "Bandingkan dua vendor ini dengan sumber yang dikutip.",
  "marketplace.plugin.obsidian.tagline": "Catatan di brankas Anda",
  "marketplace.plugin.obsidian.description":
    "Obsidian memungkinkan agen mencari, membaca, dan menulis catatan di brankas Anda, jadi brankas dapat menjadi memorinya. Server lokal terhubung ke plugin Local REST API di aplikasi Obsidian di komputer ini. Kunci API plugin diteruskan ke server lokal sebagai satu variabel lingkungan. Biarkan Obsidian tetap terbuka saat agen memakainya.",
  "marketplace.plugin.obsidian.app":
    "Pencarian, pembacaan, dan pengeditan catatan, lewat server MCP lokal dengan kunci plugin Local REST API.",
  "marketplace.plugin.obsidian.prompt.recall": "Apa kata catatan saya tentang keputusan pada proyek ini?",
  "marketplace.plugin.obsidian.prompt.save": "Simpan keputusan ini sebagai catatan baru di brankas saya.",
  "marketplace.plugin.obsidian.prompt.log": "Tambahkan ringkasan pekerjaan hari ini ke catatan log Kerja saya.",
  "marketplace.plugin.obsidian.hint.apiKey": "Di Obsidian, buka Pengaturan > Local REST API dan salin kunci API.",
  "marketplace.plugin.resend.tagline": "Email transaksional",
  "marketplace.plugin.resend.description":
    "Resend memungkinkan agen mengirim email transaksional dan memeriksa pengiriman lewat satu API. Kunci API dari dasbor Resend diteruskan ke server lokal sebagai satu variabel lingkungan.",
  "marketplace.plugin.resend.app":
    "Pengiriman email dan pemeriksaan pengiriman, lewat server MCP lokal dengan kunci API Resend.",
  "marketplace.plugin.resend.prompt.send": "Kirim draf pengumuman peluncuran ke daftar beta.",
  "marketplace.plugin.resend.prompt.status": "Apakah email faktur sampai ke pelanggan?",
  "marketplace.plugin.resend.prompt.template": "Buat draf email reset kata sandi untuk alur baru.",
  "marketplace.plugin.omnisend.tagline": "Pemasaran email dan SMS",
  "marketplace.plugin.omnisend.description":
    "Omnisend memungkinkan agen membaca laporan kampanye dan formulir, menemukan kontak dan segmen, serta membuat dan mengedit kampanye, otomatisasi, template email, formulir, dan produk. Setiap pengguna terhubung dengan kunci API dari akun Omnisend mereka sendiri. Agen dapat melakukan apa yang diizinkan kunci, termasuk mengirim kampanye dan menghapus data.",
  "marketplace.plugin.omnisend.app":
    "Kampanye, otomatisasi, kontak, segmen, formulir, dan laporan, lewat server MCP Omnisend dengan kunci API.",
  "marketplace.plugin.omnisend.prompt.lastCampaign":
    "Bagaimana kinerja kampanye minggu lalu dibanding minggu sebelumnya?",
  "marketplace.plugin.omnisend.prompt.segment": "Berapa kontak di segmen VIP, dan bagaimana perubahannya bulan ini?",
  "marketplace.plugin.omnisend.prompt.draftCampaign": "Buat draf kampanye untuk koleksi baru, tetapi jangan kirim.",
  "marketplace.plugin.postiz.tagline": "Penjadwalan media sosial",
  "marketplace.plugin.omnisend.hint.apiKey": "Di Omnisend, buka Pengaturan toko > Kunci API dan buat kunci.",
  "marketplace.plugin.postiz.description":
    "Postiz memungkinkan agen mendaftar kanal media sosial Anda, serta membuat draf, menjadwalkan, dan menerbitkan postingan di lebih dari 30 jaringan, seperti X, LinkedIn, Instagram, dan TikTok. Agen juga dapat mengunggah media dan membuat gambar dan video AI. Masuk ke akun Postiz Anda lewat browser, atau tempel kunci API dari Pengaturan › Developer di Postiz. Semua paket cloud Postiz menyertakan akses API. Agen dapat menerbitkan postingan segera, jadi tinjau setiap postingan sebelum Anda menyetujuinya.",
  "marketplace.plugin.postiz.app":
    "Kanal, draf, postingan terjadwal, dan media, lewat server MCP Postiz dengan proses masuk browser atau kunci API.",
  "marketplace.plugin.postiz.prompt.channels": "Kanal media sosial apa yang terhubung ke Postiz?",
  "marketplace.plugin.postiz.prompt.week": "Postingan apa yang dijadwalkan minggu depan?",
  "marketplace.plugin.postiz.prompt.draft":
    "Buat draf postingan LinkedIn tentang rilis baru kami, tetapi jangan jadwalkan.",
  "marketplace.plugin.trypost.tagline": "Penjadwalan media sosial",
  "marketplace.plugin.trypost.description":
    "TryPost memungkinkan agen mendaftar kanal Anda yang terhubung, serta membuat draf, menjadwalkan, mengantre, dan menerbitkan postingan di X, LinkedIn, Instagram, Facebook, TikTok, YouTube, Threads, Bluesky, Mastodon, Pinterest, dan lainnya. Agen juga dapat membaca analitik, mengelola ide dan persetujuan, dan mengatur waktu posting. Masuk ke akun TryPost Anda lewat browser dan pilih ruang kerja. Agen dapat menerbitkan postingan segera, jadi tinjau setiap postingan sebelum Anda menyetujuinya.",
  "marketplace.plugin.trypost.app":
    "Kanal, postingan, antrean, ide, dan analitik, lewat server MCP TryPost dengan proses masuk browser.",
  "marketplace.plugin.trypost.prompt.week": "Postingan apa yang dijadwalkan minggu ini?",
  "marketplace.plugin.trypost.prompt.draft":
    "Buat draf postingan LinkedIn tentang rilis baru kami, tetapi jangan jadwalkan.",
  "marketplace.plugin.trypost.prompt.analytics": "Postingan saya bulan lalu mana yang paling banyak interaksinya?",
  "marketplace.plugin.composio.tagline": "Gmail, Slack, GitHub, dan 1.000+ aplikasi lainnya",
  "marketplace.plugin.composio.description":
    "Composio menghubungkan agen Anda ke Gmail, Slack, GitHub, dan lebih dari 1.000 aplikasi lain lewat satu server MCP. Masuk dengan akun Composio Anda. Saat agen butuh aplikasi, ia meminta Anda menghubungkan aplikasi itu.",
  "marketplace.plugin.composio.app":
    "Aplikasi yang Anda hubungkan di akun Composio Anda. Agen meminta Anda menghubungkan aplikasi saat membutuhkannya.",
  "marketplace.plugin.composio.prompt.inbox":
    "Ringkas email saya yang belum dibaca dan buat draf balasan untuk yang mendesak.",
  "marketplace.plugin.composio.prompt.handoff": "Posting ringkasan pull request ini ke kanal tim kami.",
  "marketplace.plugin.composio.prompt.apps": "Aplikasi dan tindakan apa yang dapat Anda pakai lewat Composio?",
  // The connect form text of the catalog listings. Each English text is the catalog's own text, byte for byte.
  "marketplace.plugin.composio.hint.apiKey": "Temukan di akun Composio Anda, di Pengaturan > Sesi dan Kunci API.",
  "marketplace.plugin.neon.tagline": "Proyek, branch, dan migrasi Postgres",
  "marketplace.plugin.neon.description":
    "Neon memungkinkan agen mendaftar proyek dan branch, menjalankan SQL, membaca skema tabel, menguji perubahan skema di branch sementara, menemukan query lambat, dan mencari dokumentasi Neon. Setiap pengguna masuk ke akun Neon mereka sendiri lewat browser dan dapat memilih akses hanya baca saat memberi otorisasi. Dengan akses penuh, agen dapat menjalankan SQL yang mengubah atau menghapus data, serta membuat, mengatur ulang, atau menghapus branch, database, dan proyek. Neon merekomendasikan server MCP-nya untuk pengembangan dan pengujian, bukan untuk database produksi.",
  "marketplace.plugin.neon.app":
    "Proyek, branch, SQL, dan migrasi Postgres, lewat server MCP Neon dengan proses masuk browser.",
  "marketplace.plugin.neon.prompt.projects": "Proyek dan branch apa saja yang ada di akun Neon saya?",
  "marketplace.plugin.neon.prompt.slowQueries": "Query mana yang paling lambat di database Neon saya, dan mengapa?",
  "marketplace.plugin.neon.prompt.migration":
    "Tambahkan indeks pada tabel orders di branch sementara, dan tunjukkan hasilnya sebelum Anda menerapkannya.",
  "marketplace.plugin.prisma.tagline": "Database, cadangan, dan aplikasi Compute Postgres",
  "marketplace.plugin.prisma.description":
    "Prisma memungkinkan agen mendaftar dan membuat database Prisma Postgres, membaca skema, menjalankan SQL, mendaftar cadangan dan memulihkannya ke database baru, mengelola bucket Object Storage, membaca build dan log Compute, dan mencari dokumentasi Prisma. Setiap pengguna masuk ke akun Prisma mereka sendiri lewat browser dan memilih ruang kerja. Agen mendapat akses penuh: mereka dapat menjalankan SQL yang mengubah atau menghapus data, memperbarui skema, menghapus database dan bucket, serta menghentikan, mengembalikan, atau menghapus deployment Compute.",
  "marketplace.plugin.prisma.app":
    "Database, SQL, cadangan, dan aplikasi Compute, lewat server MCP Prisma dengan proses masuk browser.",
  "marketplace.plugin.prisma.prompt.databases": "Database apa saja yang ada di ruang kerja Prisma saya?",
  "marketplace.plugin.prisma.prompt.backups": "Tunjukkan semua cadangan yang tersedia dari database saya.",
  "marketplace.plugin.prisma.prompt.logs": "Tunjukkan log runtime deployment Compute terbaru saya.",
  "marketplace.plugin.netlify.tagline": "Proyek, deploy, dan log permintaan",
  "marketplace.plugin.netlify.description":
    "Netlify memungkinkan agen mendaftar proyek dan deploy, membaca log permintaan edge, membuat proyek, dan men-deploy kode ke proyek yang ada. Setiap pengguna masuk ke akun Netlify mereka sendiri lewat browser. Agen mendapat akses yang sama dengan akun pengguna: mereka dapat mengubah variabel lingkungan, formulir dan akses pengunjung, memasang atau menghapus ekstensi, dan menghapus pengiriman formulir dan variabel lingkungan.",
  "marketplace.plugin.netlify.app":
    "Proyek, deploy, log permintaan, dan pengaturan situs, lewat server MCP Netlify dengan proses masuk browser.",
  "marketplace.plugin.netlify.prompt.latestDeploy": "Apa status deploy terbaru dari setiap proyek Netlify saya?",
  "marketplace.plugin.netlify.prompt.errors":
    "URL situs saya mana yang mengembalikan kesalahan server dalam sehari terakhir?",
  "marketplace.plugin.netlify.prompt.deploy": "Deploy folder ini ke proyek Netlify saya yang sudah ada.",
  "marketplace.plugin.railway.tagline": "Proyek, layanan, dan deployment",
  "marketplace.plugin.railway.description":
    "Railway memungkinkan agen mendaftar proyek dan layanan, membuat proyek, men-deploy ulang layanan, dan mengelola feature flag. Agen juga dapat memberi pekerjaan multi langkah kepada Railway Agent, yang membaca log, menemukan penyebab deploy gagal, membuat layanan, dan mengatur variabel. Setiap pengguna masuk ke akun Railway mereka sendiri lewat browser dan memilih ruang kerja dan proyek yang dapat dipakai agen. Agen mendapat akses penuh di proyek itu: mereka dapat men-deploy perubahan staged, menghapus feature flag, dan mengubah layanan, variabel, database, dan jaringan lewat Railway Agent.",
  "marketplace.plugin.railway.app":
    "Proyek, layanan, dan deployment, lewat server MCP Railway dengan proses masuk browser.",
  "marketplace.plugin.railway.prompt.projects": "Proyek dan layanan apa saja yang ada di ruang kerja Railway saya?",
  "marketplace.plugin.railway.prompt.crash": "Mengapa layanan backend saya di Railway crash saat deploy?",
  "marketplace.plugin.railway.prompt.redeploy": "Deploy ulang layanan API di proyek Railway saya.",
  "marketplace.plugin.render.tagline": "Layanan, deploy, dan log",
  "marketplace.plugin.render.description":
    "Render memungkinkan agen mendaftar ruang kerja dan layanan, membaca log, acara, dan metrik, melihat riwayat deploy, memicu deploy, dan menjalankan SQL hanya baca di Render Postgres. Kunci API Render dimasukkan ke satu header Authorization. Kunci itu menjangkau setiap ruang kerja akun Render. Agen dapat membuat layanan web, situs statis, cron job, database Postgres, dan instance Key Value, yang dapat memakan biaya, dan mereka dapat mengganti variabel lingkungan layanan. Server tidak dapat menghapus sumber daya.",
  "marketplace.plugin.render.app": "Layanan, deploy, log, dan metrik, lewat server MCP Render dengan kunci API.",
  "marketplace.plugin.render.prompt.services": "Layanan apa saja yang ada di ruang kerja Render saya?",
  "marketplace.plugin.render.prompt.logs":
    "Kesalahan apa yang dicatat layanan web Render saya dalam satu jam terakhir?",
  "marketplace.plugin.render.prompt.deploy": "Mengapa deploy terakhir layanan Render saya gagal?",
  "marketplace.plugin.atlassian.tagline": "Item kerja Jira dan halaman Confluence",
  "marketplace.plugin.atlassian.description":
    "Atlassian memungkinkan agen mencari dan membaca item kerja Jira, halaman Confluence, dan pull request Bitbucket, serta membuat atau memperbarui item kerja, halaman, dan komentar. Setiap pengguna masuk ke akun Atlassian mereka sendiri lewat browser dan menyetujui akses di layar persetujuan. Agen mendapat izin yang sama dengan pengguna: mereka dapat mengubah item kerja dan halaman, mengubah izin halaman, dan menggabungkan pull request. Alat yang menghapus data Jira tetap mati sampai admin organisasi mengaktifkannya. Setiap panggilan alat memakai kredit Rovo.",
  "marketplace.plugin.atlassian.app":
    "Jira, Confluence, dan Bitbucket, lewat server MCP Atlassian dengan proses masuk browser.",
  "marketplace.plugin.atlassian.prompt.assigned": "Item kerja Jira terbuka apa saja yang ditugaskan kepada saya?",
  "marketplace.plugin.atlassian.prompt.releasePage":
    "Temukan halaman Confluence tentang proses rilis kami dan ringkas.",
  "marketplace.plugin.atlassian.prompt.newItem": "Buat item kerja Jira untuk bug login beserta langkah reproduksi.",
  "marketplace.plugin.todoist.tagline": "Tugas, proyek, dan pengingat",
  "marketplace.plugin.todoist.description":
    "Todoist memungkinkan agen menemukan tugas berdasarkan tanggal, teks, label, atau filter, menambah dan menjadwalkan ulang tugas, serta mengelola proyek, bagian, label, komentar, dan pengingat. Setiap pengguna masuk ke akun Todoist mereka sendiri lewat browser. Agen mendapat akses baca dan tulis: mereka dapat mengubah, menyelesaikan, dan menghapus tugas, proyek, dan item lain.",
  "marketplace.plugin.todoist.app":
    "Tugas, proyek, dan pengingat, lewat server MCP Todoist dengan proses masuk browser.",
  "marketplace.plugin.todoist.prompt.today": "Tugas Todoist apa yang jatuh tempo hari ini?",
  "marketplace.plugin.todoist.prompt.capture": "Tambahkan action item ini ke Inbox Todoist saya.",
  "marketplace.plugin.todoist.prompt.overdue": "Pindahkan tugas Todoist saya yang terlambat ke besok.",
  "marketplace.plugin.ticktick.tagline": "Tugas, daftar, kebiasaan, dan fokus",
  "marketplace.plugin.ticktick.description":
    "TickTick memungkinkan agen mencari dan memfilter tugas, menambah dan memperbarui tugas, serta mengelola daftar, bagian, folder, tag, dan komentar. Agen juga dapat membaca dan mengubah kebiasaan dan catatan fokus, serta membaca acara dari kalender yang terhubung ke TickTick. Setiap pengguna masuk ke akun TickTick mereka sendiri lewat browser. Agen mendapat akses baca dan tulis: mereka dapat menyelesaikan, memindah, dan menghapus tugas, serta menghapus tag dan catatan fokus.",
  "marketplace.plugin.ticktick.app":
    "Tugas, daftar, kebiasaan, dan catatan fokus, lewat server MCP TickTick dengan proses masuk browser.",
  "marketplace.plugin.ticktick.prompt.today": "Tugas TickTick apa yang jatuh tempo hari ini?",
  "marketplace.plugin.ticktick.prompt.capture": "Tambahkan action item ini ke Inbox TickTick saya.",
  "marketplace.plugin.ticktick.prompt.week": "Tugas TickTick apa yang saya selesaikan minggu lalu?",
  "marketplace.plugin.trello.tagline": "Board, daftar, dan kartu",
  "marketplace.plugin.trello.description":
    "Trello memungkinkan agen mencari dan membaca board, daftar, kartu, checklist, dan komentar, membuat board dan kartu, memindah daftar dan kartu, menandai kartu selesai, dan menambah checklist, komentar, dan label. Agen juga dapat membaca dan menambah kartu di Inbox Trello pengguna, serta membaca acara Planner, yang dapat berasal dari kalender Google atau Outlook yang terhubung. Setiap pengguna masuk ke akun Trello mereka sendiri lewat browser dan memilih ruang kerja di layar persetujuan. Agen mendapat izin yang sama dengan pengguna di ruang kerja itu. Mereka dapat mengarsipkan kartu dan daftar, tetapi server tidak dapat menghapus apa pun secara permanen.",
  "marketplace.plugin.trello.app": "Board, daftar, dan kartu, lewat server MCP Trello dengan proses masuk browser.",
  "marketplace.plugin.trello.prompt.myCards": "Kartu Trello apa yang ditugaskan kepada saya?",
  "marketplace.plugin.trello.prompt.board": "Ringkas apa yang sedang berjalan di board Trello saya.",
  "marketplace.plugin.trello.prompt.newCards": "Tambahkan action item ini sebagai kartu ke board Trello saya.",
  "marketplace.plugin.metaAds.tagline": "Kampanye iklan Facebook dan Instagram",
  "marketplace.plugin.metaAds.description":
    "Meta Ads memungkinkan agen membaca performa kampanye, ad set, dan iklan terlebih dahulu, lalu menyusun draf perubahan kampanye di akun iklan yang bisa dikelola pengguna. Perubahan hanya ditulis sesudah pengguna menyetujui drafnya. Meta tidak mendaftarkan BINDER sebagai aplikasi dengan sendirinya, jadi Connect terlebih dahulu menampilkan panduan sederhana dan formulir App ID serta secret aplikasi Meta milik pengguna sendiri, yang disimpan tersegel di komputer ini, dengan izin ads_read dan ads_management. Memakai aplikasi itu untuk orang lain membutuhkan Meta App Review dan Business Verification. Setiap pengguna masuk ke akun Meta miliknya sendiri melalui browser.",
  "marketplace.plugin.metaAds.app":
    "Laporan kampanye dan perubahan kampanye yang disetujui, melalui server MCP Meta dengan aplikasi Meta milik pengguna sendiri.",
  "marketplace.plugin.metaAds.prompt.performance":
    "Bagaimana performa kampanye saya minggu lalu? Tampilkan belanja, hasil, dan biaya per hasil.",
  "marketplace.plugin.metaAds.prompt.underperform": "Ad set mana yang biaya per hasilnya paling tinggi bulan ini?",
  "marketplace.plugin.metaAds.prompt.draftAd":
    "Susun tiga pilihan headline dan teks utama untuk iklan promo musim semi baru.",
  "marketplace.plugin.gmail.tagline": "Pencarian email, draf, dan label",
  "marketplace.plugin.gmail.description":
    "Gmail memungkinkan agen mencari dan membaca utas serta pesan email, menulis draf, menambah dan menghapus label, membuat label, memindahkan email ke tempat sampah dan mengembalikannya, serta menandai email sebagai spam. Agen mengirim email hanya dengan persetujuan: agen menulis draf, BINDER menampilkan penerima, subjek, dan isi email, lalu email baru terkirim setelah pemilik server atau admin menekan Kirim. Agen tidak dapat menghapus email secara permanen. Ini adalah server Gmail MCP resmi dari Google, yang saat ini berstatus Developer Preview. Setiap pengguna masuk ke akun Google miliknya sendiri melalui browser dan menyetujui akses di halaman persetujuan Google. Google tidak mendaftarkan BINDER sebagai aplikasi dengan sendirinya, jadi Connect terlebih dahulu menampilkan panduan sederhana dan formulir Client ID serta secret OAuth Google Cloud milik pengguna sendiri, yang disimpan tersegel di komputer ini. Klien yang sama lalu menghubungkan aplikasi Google lainnya. Composio di Marketplace ini adalah alternatif terpisah. Email dari orang lain bisa berisi instruksi untuk agen, jadi periksa apa yang dilakukan agen setelah membaca email yang tidak tepercaya.",
  "marketplace.plugin.gmail.app":
    "Pencarian email, draf, label, dan tempat sampah, melalui server Gmail MCP dari Google dengan login lewat browser.",
  "marketplace.plugin.gmail.prompt.unread": "Ringkas email saya yang belum dibaca hari ini.",
  "marketplace.plugin.gmail.prompt.thread":
    "Beri label Newsletter pada newsletter yang belum dibaca minggu ini, lalu pindahkan ke tempat sampah.",
  "marketplace.plugin.gmail.prompt.draft": "Tulis draf balasan untuk email terbaru dari atasan saya.",
  "marketplace.plugin.googleDrive.tagline": "Cari, baca, dan tambah file",
  "marketplace.plugin.googleDrive.description":
    "Google Drive memungkinkan agen mencari file, menampilkan daftar file terbaru, membaca isi dan detail file, melihat siapa saja yang memiliki akses ke suatu file, serta membuat dan menyalin file. Agen dapat membaca semua file yang bisa dibuka pengguna. Agen dapat membuat file dan menyalin file apa pun yang bisa mereka baca. Server Drive dari Google tidak memiliki alat untuk mengubah, memindahkan, atau menghapus file. Ini adalah server Drive MCP resmi dari Google, yang saat ini berstatus Developer Preview. Setiap pengguna masuk ke akun Google miliknya sendiri melalui browser dan menyetujui akses di halaman persetujuan Google. Google tidak mendaftarkan BINDER sebagai aplikasi dengan sendirinya, jadi Connect terlebih dahulu menampilkan panduan sederhana dan formulir Client ID serta secret OAuth Google Cloud milik pengguna sendiri, yang disimpan tersegel di komputer ini. Klien yang sama lalu menghubungkan aplikasi Google lainnya. Composio di Marketplace ini adalah alternatif terpisah. File dari orang lain bisa berisi instruksi untuk agen, jadi periksa apa yang dilakukan agen setelah membaca file yang tidak tepercaya.",
  "marketplace.plugin.googleDrive.app":
    "Pencarian file, pembacaan, dan pembuatan file, melalui server Drive MCP dari Google dengan login lewat browser.",
  "marketplace.plugin.googleDrive.prompt.find": "Cari rencana pemasaran di Google Drive saya dan ringkas isinya.",
  "marketplace.plugin.googleDrive.prompt.recent":
    "Tampilkan daftar file yang paling baru saya gunakan di Google Drive.",
  "marketplace.plugin.googleDrive.prompt.access": "Buat salinan file anggaran di Google Drive saya untuk tahun depan.",
  "marketplace.plugin.googleDocs.tagline": "Baca dan edit dokumen",
  "marketplace.plugin.googleDocs.description":
    "Google Docs memungkinkan agen membaca dokumen dan mengubah isinya. Agen dapat membaca semua dokumen yang bisa dibuka pengguna, dan mengedit dokumen yang bisa diedit pengguna. Ini adalah server Docs MCP resmi dari Google, yang saat ini berstatus Developer Preview. Setiap pengguna masuk ke akun Google miliknya sendiri melalui browser dan menyetujui akses di halaman persetujuan Google. Google tidak mendaftarkan BINDER sebagai aplikasi dengan sendirinya, jadi Connect terlebih dahulu menampilkan panduan sederhana dan formulir Client ID serta secret OAuth Google Cloud milik pengguna sendiri, yang disimpan tersegel di komputer ini. Klien yang sama lalu menghubungkan aplikasi Google lainnya. Composio di Marketplace ini adalah alternatif terpisah. Dokumen dari orang lain bisa berisi instruksi untuk agen, jadi periksa apa yang dilakukan agen setelah membaca dokumen yang tidak tepercaya.",
  "marketplace.plugin.googleDocs.app":
    "Pembacaan dan pengeditan dokumen, melalui server Docs MCP dari Google dengan login lewat browser.",
  "marketplace.plugin.googleDocs.prompt.summarize":
    "Ringkas pertanyaan yang masih terbuka di dokumen rencana peluncuran saya.",
  "marketplace.plugin.googleDocs.prompt.edit": "Tambahkan ringkasan singkat di bagian atas dokumen catatan rapat saya.",
  "marketplace.plugin.googleDocs.prompt.review": "Temukan kalimat yang kurang jelas di dokumen proposal proyek saya.",
  "marketplace.plugin.googleSheets.tagline": "Baca dan perbarui spreadsheet",
  "marketplace.plugin.googleSheets.description":
    "Google Sheets memungkinkan agen membaca spreadsheet dan nilai sel, menulis nilai dan rumus, menambah baris dan kolom, serta mengubah spreadsheet. Agen dapat membaca semua spreadsheet yang bisa dibuka pengguna, dan mengubah spreadsheet yang bisa diedit pengguna. Ini adalah server Sheets MCP resmi dari Google, yang saat ini berstatus Developer Preview. Setiap pengguna masuk ke akun Google miliknya sendiri melalui browser dan menyetujui akses di halaman persetujuan Google. Google tidak mendaftarkan BINDER sebagai aplikasi dengan sendirinya, jadi Connect terlebih dahulu menampilkan panduan sederhana dan formulir Client ID serta secret OAuth Google Cloud milik pengguna sendiri, yang disimpan tersegel di komputer ini. Klien yang sama lalu menghubungkan aplikasi Google lainnya. Composio di Marketplace ini adalah alternatif terpisah. Spreadsheet dari orang lain bisa berisi instruksi untuk agen, jadi periksa apa yang dilakukan agen setelah membaca spreadsheet yang tidak tepercaya.",
  "marketplace.plugin.googleSheets.app":
    "Nilai, rumus, dan pembaruan spreadsheet, melalui server Sheets MCP dari Google dengan login lewat browser.",
  "marketplace.plugin.googleSheets.prompt.summarize": "Ringkas total di spreadsheet anggaran saya.",
  "marketplace.plugin.googleSheets.prompt.addRows":
    "Tambahkan pengeluaran ini sebagai baris baru di spreadsheet pengeluaran saya.",
  "marketplace.plugin.googleSheets.prompt.formula":
    "Tambahkan kolom berisi total setiap baris di spreadsheet penjualan saya.",
  "marketplace.plugin.googleSlides.tagline": "Baca dan edit presentasi",
  "marketplace.plugin.googleSlides.description":
    "Google Slides memungkinkan agen membaca presentasi, slide, dan thumbnail slide, serta mengubah isi presentasi: menambah, mengubah, dan menghapus slide, teks, bentuk, dan gambar. Agen dapat membaca semua presentasi yang bisa dibuka pengguna, dan mengedit presentasi yang bisa diedit pengguna. Server Slides dari Google tidak memiliki alat untuk membuat atau menghapus presentasi. Ini adalah server Slides MCP resmi dari Google, yang saat ini berstatus Developer Preview. Setiap pengguna masuk ke akun Google miliknya sendiri melalui browser dan menyetujui akses di halaman persetujuan Google. Google tidak mendaftarkan BINDER sebagai aplikasi dengan sendirinya, jadi Connect terlebih dahulu menampilkan panduan sederhana dan formulir Client ID serta secret OAuth Google Cloud milik pengguna sendiri, yang disimpan tersegel di komputer ini. Klien yang sama lalu menghubungkan aplikasi Google lainnya. Composio di Marketplace ini adalah alternatif terpisah. Presentasi dari orang lain bisa berisi instruksi untuk agen, jadi periksa apa yang dilakukan agen setelah membaca presentasi yang tidak tepercaya.",
  "marketplace.plugin.googleSlides.app":
    "Pembacaan dan pengeditan presentasi, melalui server Slides MCP dari Google dengan login lewat browser.",
  "marketplace.plugin.googleSlides.prompt.summary": "Ringkas presentasi tinjauan kuartalan saya slide demi slide.",
  "marketplace.plugin.googleSlides.prompt.agenda":
    "Tambahkan slide agenda setelah slide judul di presentasi rapat tim saya.",
  "marketplace.plugin.googleSlides.prompt.typos":
    "Temukan dan perbaiki kesalahan ejaan di presentasi peluncuran produk saya.",
  "marketplace.plugin.googleCalendar.tagline": "Acara, kalender, dan waktu luang",
  "marketplace.plugin.googleCalendar.description":
    "Google Calendar memungkinkan agen menampilkan daftar kalender, membaca dan mencari acara, menemukan waktu saat orang lain luang, membuat, mengubah, dan menghapus acara, serta menjawab undangan. Ini adalah server Calendar MCP resmi dari Google, yang saat ini berstatus Developer Preview. Setiap pengguna masuk ke akun Google miliknya sendiri melalui browser dan menyetujui akses di halaman persetujuan Google. Google tidak mendaftarkan BINDER sebagai aplikasi dengan sendirinya, jadi Connect terlebih dahulu menampilkan panduan sederhana dan formulir Client ID serta secret OAuth Google Cloud milik pengguna sendiri, yang disimpan tersegel di komputer ini. Klien yang sama lalu menghubungkan aplikasi Google lainnya. Composio di Marketplace ini adalah alternatif terpisah. Acara dari orang lain bisa berisi instruksi untuk agen, jadi periksa apa yang dilakukan agen setelah membaca acara yang tidak tepercaya.",
  "marketplace.plugin.googleCalendar.app":
    "Kalender, acara, dan waktu luang, melalui server Calendar MCP dari Google dengan login lewat browser.",
  "marketplace.plugin.googleCalendar.prompt.today": "Apa saja agenda saya hari ini di Google Calendar?",
  "marketplace.plugin.googleCalendar.prompt.week": "Ringkas rapat-rapat saya minggu ini.",
  "marketplace.plugin.googleCalendar.prompt.freeTime":
    "Cari satu jam kosong minggu depan dan tambahkan rapat dengan Alex ke kalender saya.",
  "marketplace.plugin.clickup.tagline": "Tugas, dokumen, dan pembaruan tim",
  "marketplace.plugin.clickup.description":
    "ClickUp memungkinkan agen mencari tugas, dokumen, komentar, dan chat, membuat dan memperbarui tugas, daftar, dan dokumen, memposting komentar, mengirim pesan chat, dan melacak waktu. Setiap pengguna masuk ke akun ClickUp mereka sendiri lewat browser. Agen mendapat izin yang sama dengan pengguna. Mereka dapat memindah tugas ke tempat sampah dan menghapus komentar.",
  "marketplace.plugin.clickup.app":
    "Tugas, dokumen, komentar, chat, dan pelacakan waktu, lewat server MCP ClickUp dengan proses masuk browser.",
  "marketplace.plugin.clickup.prompt.findTasks": "Temukan tugas ClickUp saya yang terbuka dan jatuh tempo minggu ini.",
  "marketplace.plugin.clickup.prompt.createTask": "Buat tugas ClickUp untuk action item ini dan tugaskan kepada saya.",
  "marketplace.plugin.clickup.prompt.summarizeDoc":
    "Temukan pembaruan proyek terbaru di ClickUp dan ringkas pertanyaan terbukanya.",
  "marketplace.plugin.coinbase.tagline": "Harga, portofolio, dan perdagangan kripto",
  "marketplace.plugin.coinbase.description":
    "Coinbase memungkinkan agen membaca harga, saldo, portofolio, order, dan biaya di Coinbase Advanced Trade, melihat pratinjau dan menempatkan order, mengonversi antar aset, dan memindah dana antar portofolio. Setiap pengguna masuk ke akun Coinbase mereka sendiri lewat browser. Agen mendapat izin yang sama dengan pengguna. Order dan konversi memakai dana sungguhan, dan agen dapat membayar permintaan x402 dari saldo USDC.",
  "marketplace.plugin.coinbase.app":
    "Harga, saldo, portofolio, order, dan konversi, lewat server MCP Coinbase dengan proses masuk browser.",
  "marketplace.plugin.coinbase.prompt.balances": "Berapa saldo Coinbase saya di setiap portofolio?",
  "marketplace.plugin.coinbase.prompt.price": "Tunjukkan harga BTC-USD di Coinbase dan pergerakannya minggu ini.",
  "marketplace.plugin.coinbase.prompt.previewOrder":
    "Lihat pratinjau pembelian pasar ETH sebesar 50 USD di Coinbase. Jangan tempatkan order.",
  "marketplace.plugin.robinhood.tagline": "Akun broker dan perdagangan agen",
  "marketplace.plugin.robinhood.description":
    "Robinhood memungkinkan agen membaca akun, posisi, saldo, riwayat transaksi, dan watchlist pelanggan Robinhood, membaca data pasar, dan menempatkan order saham, opsi, dan kripto. Setiap pengguna masuk ke akun Robinhood mereka sendiri lewat browser. Saat pertama masuk, Robinhood meminta pengguna membuka akun Agentic terpisah. Agen hanya dapat berdagang di akun itu, dan secara default mereka menempatkan order tanpa meminta pengguna menyetujui setiap order.",
  "marketplace.plugin.robinhood.app":
    "Akun, posisi, data pasar, dan perdagangan, lewat server MCP Robinhood dengan proses masuk browser.",
  "marketplace.plugin.robinhood.prompt.positions": "Ringkas posisi Robinhood saya dan pergerakannya hari ini.",
  "marketplace.plugin.robinhood.prompt.watchlist":
    "Bagaimana pergerakan setiap saham di watchlist Robinhood saya minggu ini?",
  "marketplace.plugin.robinhood.prompt.agenticCash": "Berapa uang tunai di akun Agentic Robinhood saya?",
  "marketplace.plugin.huggingface.tagline": "Model, dataset, dan makalah di Hub",
  "marketplace.plugin.huggingface.description":
    "Hugging Face memungkinkan agen mencari model, dataset, Space, koleksi, dan makalah di Hugging Face Hub, membaca kartu model dan berkas repositori, melihat pratinjau dataset, dan mencari dokumentasi Hugging Face. Plugin memakai data Hub publik dan tidak butuh akun dan kunci. Alat hanya membaca: agen tidak dapat membuat repositori atau menjalankan job.",
  "marketplace.plugin.huggingface.app":
    "Pencarian model, dataset, Space, makalah, dan dokumen, lewat server MCP Hugging Face tanpa proses masuk.",
  "marketplace.plugin.huggingface.prompt.models":
    "Temukan model terbuka kecil untuk pengenalan ucapan di Hugging Face.",
  "marketplace.plugin.huggingface.prompt.papers": "Makalah apa yang sedang tren di Hugging Face hari ini?",
  "marketplace.plugin.huggingface.prompt.dataset": "Temukan dataset deret waktu cuaca dan tunjukkan kolomnya.",
  "marketplace.plugin.ffmpeg.tagline": "Konversi, potong, dan periksa video dan audio",
  "marketplace.plugin.ffmpeg.description":
    "ffmpeg memungkinkan agen mengonversi, memotong, mengubah ukuran, dan menggabungkan berkas video dan audio, serta membaca stream dan format berkas sebelum mengonversi. Menghubungkan memasang ffmpeg di komputer ini: memakai ffmpeg yang sudah terpasang bila versi 7 atau lebih baru, dan bila tidak mengunduh build yang disematkan di macOS. ffmpeg tidak butuh kunci. Konversi menulis ulang berkas yang Anda sebut, jadi periksa hasilnya sebelum dipakai.",
  "marketplace.plugin.ffmpeg.app":
    "Mengonversi, memotong, dan memeriksa berkas media, lewat server MCP lokal yang menjalankan ffmpeg dan ffprobe yang terpasang. Butuh ffmpeg 7 atau lebih baru di komputer ini, atau unduhan macOS saat menghubungkan.",
  "marketplace.plugin.ffmpeg.prompt.convertVideo": "Konversi video ini ke MP4 (H.264) agar bisa diputar di mana saja.",
  "marketplace.plugin.ffmpeg.prompt.trimVideo": "Potong 10 detik pertama video ini dan simpan sebagai berkas baru.",
  "marketplace.plugin.ffmpeg.prompt.videoInfo": "Berapa durasi, ukuran, dan codec berkas video ini?",
  "marketplace.plugin.remotion.tagline": "Render video React dengan kode",
  "marketplace.plugin.remotion.description":
    "Remotion memungkinkan agen merender proyek video React menjadi berkas video: pilih komposisi dan tulis video jadinya. Menghubungkan memasang Remotion 4.0.547 di komputer ini dengan Bun yang dikelola dan memastikan browser tersedia. Render memakai kunci Lisensi Gratis kecuali proyek menetapkan kunci sendiri: Lisensi Gratis berlaku untuk perorangan, tim sampai 3 orang, nirlaba, dan evaluator. Render bisa memakan waktu beberapa menit untuk video panjang.",
  "marketplace.plugin.remotion.app":
    "Merender komposisi Remotion menjadi berkas video, lewat server MCP lokal yang menjalankan CLI Remotion yang terpasang. Butuh folder proyek Remotion dengan komposisi.",
  "marketplace.plugin.remotion.prompt.renderVideo": "Render komposisi utama proyek Remotion saya menjadi berkas video.",
  "marketplace.plugin.remotion.prompt.renderSocial":
    "Render komposisi Remotion saya sebagai video vertikal untuk media sosial.",
  "marketplace.plugin.remotion.prompt.renderDraft":
    "Render draf pendek komposisi Remotion saya agar saya bisa memeriksa waktunya.",
  "marketplace.auth.apiKey": "Kunci API",
  "marketplace.auth.personalApiKey": "Kunci API pribadi",
  "marketplace.auth.createKey": "Buat kunci",
  "marketplace.skill.doc": "SKILL.md",

  // Skills.
  "marketplace.try.in": "Coba di {name}",

  // The Skills tab. {name} is a skill, a group or a sort name. {agents} is a list of agent names,
  // "all agents" or "4 agents". {agent} is one agent name. {state} is one or more states.
  "marketplace.skills.yours": "Skill Anda",
  "marketplace.skills.seeAll": "Lihat semua",
  "marketplace.skills.seeAllName": "Lihat semua: {name}",
  "marketplace.skills.none": "Belum ada agen yang punya skill.",
  "marketplace.skills.noneHint": "Skill mengajarkan agen satu tugas. Tambahkan satu di bawah, atau buat sendiri.",
  "marketplace.skills.sourceLabel": "Sumber",
  "marketplace.skills.source.all": "Semua",
  "marketplace.skills.source.verified": "Terverifikasi",
  "marketplace.skills.source.public": "Publik",
  "marketplace.skills.source.verifiedLong": "Diverifikasi oleh BINDER",
  "marketplace.skills.source.publicLong": "Ditinjau oleh BINDER",
  "marketplace.skills.sortLabel": "Urutkan",
  "marketplace.skills.sortName": "Urutkan: {name}",
  "marketplace.skills.sort.installs": "Paling banyak dipakai",
  "marketplace.skills.sort.updated": "Terakhir diperbarui",
  "marketplace.skills.sort.name": "Nama",
  "marketplace.skills.featured": "Unggulan",
  "marketplace.skills.all": "Semua skill",
  "marketplace.skills.count": { one: "{count} skill", other: "{count} skill" },
  "marketplace.skills.searchIn": "Cari {name}",
  "marketplace.skills.missing": "Skill ini tidak ada di Marketplace.",
  "marketplace.skills.state.off": "Mati",
  "marketplace.skills.state.repair": "Butuh perbaikan",
  "marketplace.skills.state.update": "Pembaruan tersedia",
  "marketplace.skills.state.modified": "Diubah oleh Anda",
  "marketplace.skills.stateOn": "{state} di {agents}",
  "marketplace.skills.version": "Versi {version}",
  "marketplace.skills.origin.local": "Dibuat di komputer ini",
  "marketplace.skills.origin.workspace": "Di folder agen ini",
  "marketplace.skills.origin.marketplace": "Dari Marketplace · versi {version}",
  "marketplace.skills.origin.github": "Dari GitHub · {repository}",
  // A GitHub link in the Skills search. {repository} is "owner/name". {commit} is a short commit ID.
  "marketplace.skills.github.search": "Cari, atau tempel tautan GitHub",
  "marketplace.skills.github.reading": "Mencari skill di repositori",
  "marketplace.skills.github.trust": "BINDER tidak meninjau skill dari GitHub. Baca skill sebelum Anda menambahkannya.",
  "marketplace.skills.github.source": "GitHub · {repository} pada {commit}",
  "marketplace.skills.github.open": "GitHub",
  "marketplace.skills.github.openName": "Buka {repository} di GitHub",
  "marketplace.skills.status.notAdded": "Belum ditambahkan",
  "marketplace.skills.status.on": "Aktif di {agents}",
  "marketplace.skills.agentCount": { one: "{count} agen", other: "{count} agen" },
  "marketplace.skills.allAgents": "semua agen",
  "marketplace.skills.agentsTitle": "Agen · {total}",
  "marketplace.skills.agents.search": "Cari agen",
  "marketplace.skills.agents.searchName": "Cari agen dengan {name}",
  "marketplace.skills.agents.noMatch": "Tidak ada agen yang cocok dengan “{query}”.",
  "marketplace.skills.agents.removeAll": "Hapus semua",
  "marketplace.skills.agents.removeAllName": {
    one: "Hapus {name} dari {count} agen",
    other: "Hapus {name} dari semua {count} agen",
  },
  "marketplace.skills.agent.toggle": "{name} untuk {agent}",
  "marketplace.skills.agent.remove": "Hapus",
  "marketplace.skills.agent.removeName": "Hapus {name} dari {agent}",
  "marketplace.skills.add": "Tambah",
  "marketplace.skills.addName": "Tambah {name} ke agen",
  "marketplace.skills.addToAgents": "Tambah ke agen",
  "marketplace.skills.onOf": "Aktif di {have} dari {total}",
  "marketplace.skills.chooseAgents": "{name} aktif di {agents}. Pilih agen",
  "marketplace.skills.dialog.list": "Agen dengan {name}",
  "marketplace.skills.dialog.search": { one: "Cari {count} agen", other: "Cari {count} agen" },
  "marketplace.skills.dialog.all": { one: "Semua {count} agen", other: "Semua {count} agen" },
  "marketplace.skills.dialog.allMatches": { one: "Semua {count} cocok", other: "Semua {count} cocok" },
  "marketplace.skills.dialog.checked": "{checked} dari {total}",
  "marketplace.skills.dialog.save": "Simpan",
  "marketplace.skills.dialog.saveBoth": "Simpan: tambah {added}, hapus {removed}",
  "marketplace.skills.dialog.addTo": "Tambah ke {agents}",
  "marketplace.skills.dialog.removeFrom": "Hapus dari {agents}",
  "marketplace.skills.dialog.full": "Batas skill tercapai",
  "marketplace.skills.dialog.unread": "Skill belum dibaca",
  "marketplace.skills.local.gone": "Tidak ada agen yang punya skill ini sekarang.",

  // Results that a screen reader hears. {agents} is a list of agent names.
  "marketplace.notice.agentAdded": "{name} ditambahkan.",
  "marketplace.notice.agentUpdated": "{name} diperbarui.",
  "marketplace.notice.appConnected": "{name} terhubung.",
  "marketplace.notice.appDisconnected": "{name} diputuskan.",
  "marketplace.notice.serverRemoved": "{name} dihapus.",
  "marketplace.notice.skillInstalled": {
    one: "{name} dipasang di {count} agen.",
    other: "{name} dipasang di {count} agen.",
  },
  "marketplace.notice.skillRemoved": {
    one: "{name} dihapus dari {count} agen.",
    other: "{name} dihapus dari {count} agen.",
  },
  "marketplace.error.skillPartial": "{name} tidak berubah di agen ini: {agents}. {reason}",

  // Errors. {reason} is an error message. {failures} is a list of error messages.
  "marketplace.error.openLink": "Tautan tidak dapat dibuka.",
  "marketplace.error.copyLink": "Tautan tidak dapat disalin.",
  "marketplace.error.connectNoServer": "Pilih server lokal untuk menghubungkan aplikasi ini.",
  "marketplace.error.installNoServer": "Pilih server lokal untuk memasang plugin ini.",
  "marketplace.error.installNoAgent": "Pilih agen untuk memasang skill plugin ini.",
  "marketplace.error.installLocalOnHost":
    "Pasang {name} di komputer yang menjalankan agen ini: aplikasinya menjalankan servernya di komputer itu.",
  "marketplace.error.installOnHost":
    "Pasang {name} di komputer yang menjalankan agen ini: aplikasinya butuh proses masuk browser.",
  "marketplace.error.appInvalid": "{name} tidak dapat ditambahkan: {reason}",
  "marketplace.error.uninstallNoServer": "Pilih server lokal untuk menghapus plugin ini.",
  "marketplace.error.uninstallPartial": "Sebagian {name} tidak dapat dihapus. {failures}",
  "marketplace.error.actionFailed": "Tindakan marketplace tidak dapat diselesaikan. Coba lagi.",
  "marketplace.thisAgent": "agen ini",
} as const satisfies PartialTranslation<typeof source>;
