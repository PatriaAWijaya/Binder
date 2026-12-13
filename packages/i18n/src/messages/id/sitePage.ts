import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/sitePage";

/**
 * The public web pages: the home page, the header, menu and footer around every page, and the pages
 * that do one task: join a server, return from Slack or Discord, return from billing, report a hosted
 * site, and the load error page. `apps/auth-api` renders them on the server in the visitor's language.
 */
export const messages = {
  "sitePage.error.title": "Halaman ini tidak dapat dimuat",
  "sitePage.error.body":
    "Periksa koneksi Anda dan muat ulang halaman. Bila masih tidak dapat dimuat, kembali ke halaman utama.",
  "sitePage.error.reload": "Muat ulang halaman",
  "sitePage.error.home": "Kembali ke beranda",
  "sitePage.join.title": "Gabung ke company BINDER",
  "sitePage.join.description": "Buka undangan company privat di BINDER.",
  "sitePage.join.eyebrow": "Undangan privat",
  "sitePage.join.intro":
    "Buka undangan ini di BINDER. Aplikasi memeriksa company dan meminta Anda mengonfirmasi sebelum terhubung.",
  "sitePage.join.invalid":
    "Tautan undangan ini tidak valid atau tidak lengkap. Minta undangan baru kepada pemilik company.",
  "sitePage.join.open": "Buka BINDER",
  "sitePage.join.browser": "Buka di browser",
  // {browser} and {download} are links. Their text is browserLink and downloadLink.
  "sitePage.join.noApp": "Tidak ada aplikasi? {browser} atau {download}.",
  "sitePage.join.noAppMobile": "Tidak ada aplikasi? {browser}.",
  "sitePage.join.browserLink": "Gabung di browser ini",
  "sitePage.join.downloadLink": "unduh BINDER",
  // {open} is the label of the button that did not open BINDER.
  "sitePage.join.notOpened":
    "Bila BINDER ada di komputer ini, jalankan, lalu tekan {open} lagi. Bila tidak ada, unduh dulu.",
  // {open} is the label of the button above this note.
  "sitePage.join.mobile":
    "Bila BINDER sudah terpasang, ketuk {open}. Anda juga dapat menempel tautan ini ke Tambah company di aplikasi.",
  "sitePage.join.email": "Bila undangan datang lewat email, masuk ke BINDER dengan alamat email itu.",
  // {name} is Slack or Discord on all the connect keys.
  "sitePage.connect.title": "Kembali ke BINDER",
  "sitePage.connect.failedTitle": "Koneksi tidak selesai",
  "sitePage.connect.openApp": "Buka BINDER",
  "sitePage.connect.tryAgainApp": "Coba lagi di BINDER",
  "sitePage.connect.tryAgainBrowser": "Coba lagi di browser",
  "sitePage.connect.doneInWebClient": "Tab BINDER Anda menyelesaikan koneksi {name}. Anda dapat menutup tab ini.",
  "sitePage.connect.doneInApp": "BINDER menyelesaikan koneksi {name} di komputer Anda.",
  "sitePage.connect.failure.cancelled": "Koneksi {name} dibatalkan. Tidak ada yang berubah.",
  "sitePage.connect.failure.expired": "Proses masuk {name} kedaluwarsa. Mulai lagi koneksinya.",
  "sitePage.connect.failure.exchange": "{name} tidak mengonfirmasi koneksi. Coba lagi.",
  "sitePage.connect.failure.enterprise": "Hubungkan satu ruang kerja Slack, bukan seluruh organisasi.",
  "sitePage.connect.failure.takenSlack":
    "Company BINDER lain sudah menjawab ruang kerja Slack ini. Putuskan di company itu, lalu coba lagi.",
  "sitePage.connect.failure.takenDiscord":
    "Company BINDER lain sudah menjawab server Discord ini. Putuskan di company itu, lalu coba lagi.",
  "sitePage.connect.failure.unavailable": "BINDER tidak dapat terhubung ke {name} sekarang. Coba lagi nanti.",
  "sitePage.connect.failure.tabClosed":
    "Tab BINDER yang memulai koneksi {name} tidak menjawab. Buka BINDER di browser Anda dan hubungkan {name} lagi.",
  "sitePage.connect.failure.failed": "{name} tidak menyelesaikan koneksi. Coba lagi.",
  // {marketplace}, {apps} and {connect} are the names of these screens and that button in the app.
  "sitePage.connect.restartHint": "Di BINDER, buka {marketplace}, lalu {apps}, lalu {name}, dan pilih {connect}.",
  "sitePage.connect.notOpened":
    "Jalankan BINDER, lalu coba lagi. Bila BINDER tidak ada di komputer ini, unduh lalu hubungkan {name} dari aplikasi.",
  "sitePage.openApp.title": "Tidak ada yang terbuka?",
  "sitePage.openApp.dismiss": "Tidak sekarang",
  "sitePage.billing.pageTitle": "Penagihan BINDER",
  "sitePage.billing.updatedTitle": "Penagihan diperbarui",
  "sitePage.billing.updatedBody": "Kembali ke BINDER. Anda dapat menutup halaman ini.",
  "sitePage.billing.cancelledTitle": "Checkout dibatalkan",
  "sitePage.billing.cancelledBody": "Tidak ada yang ditagih. Kembali ke BINDER.",
  "sitePage.report.pageTitle": "Laporkan situs terkelola — BINDER",
  "sitePage.report.title": "Laporkan situs terkelola",
  "sitePage.report.intro": "Kirim laporan tentang konten berbahaya atau melanggar hukum di alamat openbot.site.",
  "sitePage.report.hostnameLabel": "Alamat situs",
  "sitePage.report.hostnameMissing": "Masukkan alamat situs",
  "sitePage.report.reasonLabel": "Alasan",
  "sitePage.report.reason.phishing": "Phishing",
  "sitePage.report.reason.malware": "Malware",
  "sitePage.report.reason.abuse": "Penyalahgunaan",
  "sitePage.report.reason.copyright": "Hak cipta",
  "sitePage.report.reason.other": "Lainnya",
  "sitePage.report.detailsLabel": "Detail",
  "sitePage.report.optional": "Opsional",
  "sitePage.report.detailsPlaceholder": "Apa yang salah dengan situs ini?",
  "sitePage.report.send": "Kirim laporan",
  "sitePage.report.sending": "Mengirim…",
  "sitePage.report.tooMany": "Terlalu banyak laporan. Coba lagi nanti.",
  "sitePage.report.sendFailed": "Laporan tidak dapat dikirim. Coba lagi.",
  // {email} is the contact address. The page shows it as a link.
  "sitePage.report.writeTo": "Anda juga dapat menulis ke {email}.",
  "sitePage.report.sentTitle": "Laporan terkirim",
  "sitePage.report.sentBody": "Terima kasih. Kami menerima laporan Anda.",
  "sitePage.report.home": "Ke halaman utama",
  "sitePage.pricing.title": "Harga BINDER",
  "sitePage.pricing.description":
    "Company terkelola dan lisensi untuk tim. BINDER gratis untuk pemakaian pribadi di komputer Anda sendiri.",
  "sitePage.pricing.imageAlt": "Tim kecil. Ide cemerlang. Tiga agen BINDER di bawah kubah kaca",
  "sitePage.pricing.heading": "Harga",
  // The first block of the pricing page, above the order form.
  "sitePage.pricing.personal.title": "Pemakaian pribadi gratis",
  "sitePage.pricing.personal.body":
    "Semua fitur, di komputer Anda sendiri, dengan paket AI yang sudah Anda bayar. Tanpa company dan tanpa lisensi.",
  "sitePage.pricing.enterprise.title": "Enterprise",
  // {count} is the largest number of members that the page sells, such as 25.
  "sitePage.pricing.enterprise.body":
    "Company yang lebih besar, lebih dari {count} anggota, atau apa pun yang Anda butuhkan. Dengan dukungan enterprise.",
  "sitePage.pricing.enterprise.contact": "Hubungi penjualan",
  // A checkbox above the buy button. {policy} links to the privacy policy, and {terms} links to the Terms,
  // which include the consumer right of withdrawal. The buyer ticks it before Checkout.
  "sitePage.pricing.consent.statement": "Saya menyatakan menerima {policy}, {terms}.",
  "sitePage.pricing.consent.policy": "kebijakan privasi",
  "sitePage.pricing.consent.terms": "syarat dan hak penarikan",
  // The /teams page for companies.
  "sitePage.teams.title": "BINDER untuk Tim",
  "sitePage.teams.description":
    "Jalankan BINDER di infrastruktur terkelola atau biarkan kami merancang penerapan kustom sesuai tim, alur kerja, dan sistem yang sudah ada.",
  "sitePage.teams.imageAlt": "Rencana besar. Lebih baik bersama. Dua agen BINDER dihubungkan oleh jembatan kertas",
  // {team} is a row of agent avatars. The word before {team} stays on one line with the avatars.
  "sitePage.teams.hero.heading": "Bawa tim {team} rekan kerja AI ke perusahaan Anda",
  "sitePage.teams.setups.heading": "Pilih penyiapan yang cocok untuk tim Anda",
  "sitePage.teams.setups.question": "Tidak yakin penyiapan mana yang Anda butuhkan?",
  "sitePage.teams.setups.action": "Bicara dengan kami",
  "sitePage.teams.setups.local.label": "Lokal",
  "sitePage.teams.setups.local.title": "Jalankan secara lokal",
  "sitePage.teams.setups.local.description":
    "Terbaik untuk pengguna individu yang ingin menjalankan BINDER langsung di infrastruktur mereka sendiri.",
  "sitePage.teams.setups.managed.label": "Company terkelola",
  "sitePage.teams.setups.managed.title": "Pakai company terkelola",
  "sitePage.teams.setups.managed.description":
    "Tetap pakai BINDER tanpa bergantung pada komputer pribadi. Kami menyediakan dan merawat company, jadi Anda dapat fokus pada agen dan alur kerja Anda.",
  "sitePage.teams.setups.custom.label": "Penerapan kustom",
  "sitePage.teams.setups.custom.title": "Bangun penyiapan untuk seluruh perusahaan",
  "sitePage.teams.setups.custom.description":
    "Kami membantu mengonfigurasi lingkungan, agen, izin, dan integrasi Anda sesuai cara organisasi Anda sudah bekerja.",
  "sitePage.teams.benefits.alwaysOn.title": "Agen Anda bekerja 24/7",
  "sitePage.teams.benefits.alwaysOn.description":
    "Jalankan BINDER di infrastruktur terkelola dan beri tim Anda lingkungan bersama tempat manusia, agen, dan otomatisasi bekerja bersama.",
  "sitePage.teams.benefits.automations.title": "Otomatisasi yang tidak pernah berhenti",
  "sitePage.teams.benefits.automations.description":
    "Jalankan rutinitas terjadwal dan alur kerja berulang 24/7, bahkan di malam hari, akhir pekan, atau saat tim Anda offline.",
  "sitePage.teams.benefits.multiplayer.title": "Kolaborasi multiplayer",
  "sitePage.teams.benefits.multiplayer.description":
    "Bawa manusia dan rekan kerja AI ke satu company bersama. Anggota tim dapat bekerja dengan agen, mengoordinasi tugas, dan berkolaborasi di lingkungan yang sama.",
  "sitePage.teams.benefits.anywhere.title": "Akses dari mana saja",
  "sitePage.teams.benefits.anywhere.description":
    "Hubungkan ke lingkungan BINDER Anda dari jarak jauh dan lanjutkan bekerja dari perangkat desktop atau seluler yang didukung.",
  "sitePage.teams.custom.heading": "BINDER, disesuaikan dengan bisnis Anda",
  "sitePage.teams.custom.intro":
    "Mendapat company baru permulaan. Bila perusahaan Anda butuh solusi lengkap, kami dapat membantu merancang dan menerapkan BINDER sesuai proses Anda yang sebenarnya.",
  // The five steps of a custom project, in order.
  "sitePage.teams.custom.infrastructure": "Penyiapan dan konfigurasi infrastruktur",
  "sitePage.teams.custom.agents": "Konfigurasi awal agen",
  "sitePage.teams.custom.integrations": "Integrasi dengan alat dan sistem internal yang ada",
  "sitePage.teams.custom.features": "Fitur dan alur kerja kustom",
  "sitePage.teams.custom.support": "Dukungan pemeliharaan dan pengembangan berkelanjutan",
  "sitePage.teams.audience.heading": "Dibangun untuk tim yang siap membuka potensi penuh AI",
  // The page shows the first word of each audience item in bold.
  "sitePage.teams.audience.companies": "Perusahaan yang memperkenalkan agen AI di banyak departemen.",
  "sitePage.teams.audience.agencies": "Agensi yang menerapkan lingkungan agen untuk klien mereka.",
  "sitePage.teams.audience.allDay": "Tim yang butuh agen tersedia sepanjang waktu.",
  "sitePage.teams.audience.integrations": "Organisasi yang butuh integrasi dengan alat internal.",
  "sitePage.teams.audience.support": "Bisnis yang menginginkan dukungan penerapan, bukan membangun semuanya sendiri.",
  // {accent} is the accent key. The page shows its words in colour.
  "sitePage.teams.closing.heading": "Ceritakan apa yang Anda inginkan dari {accent} Anda",
  "sitePage.teams.closing.accent": "rekan kerja AI",
  "sitePage.teams.closing.action": "Diskusikan penyiapan Anda",
  // The /contact page and its form.
  "sitePage.contact.title": "Hubungi tim BINDER",
  "sitePage.contact.description":
    "Kirim pesan ke tim BINDER tentang penyiapan kustom, kemitraan, atau pers. Setiap pesan dibaca oleh seseorang.",
  "sitePage.contact.imageAlt": "Tim kecil. Selalu siap. Agen BINDER di sekitar planet kertas",
  "sitePage.contact.heading": "Bicara dengan tim",
  "sitePage.contact.intro": "Ceritakan apa yang Anda butuhkan. Seseorang di tim BINDER membaca setiap pesan.",
  // The other ways to reach the team. Discord, GitHub and X are names.
  "sitePage.contact.channel.discord": "Komunitas dan bantuan",
  "sitePage.contact.channel.github": "Bug dan kode sumber",
  "sitePage.contact.channel.x": "Berita",
  "sitePage.contact.name": "Nama",
  "sitePage.contact.email": "Email",
  "sitePage.contact.company": "Perusahaan",
  "sitePage.contact.topic": "Topik",
  "sitePage.contact.message": "Pesan",
  // Shows beside the label of a field that the visitor can leave empty.
  "sitePage.contact.optional": "Opsional",
  "sitePage.contact.placeholder": "Bagaimana kami dapat membantu?",
  "sitePage.contact.emailInvalid": "Masukkan email yang valid",
  "sitePage.contact.messageEmpty": "Tulis pesan",
  "sitePage.contact.topic.setup": "Penyiapan kustom",
  "sitePage.contact.topic.partnership": "Kemitraan",
  "sitePage.contact.topic.press": "Pers",
  "sitePage.contact.topic.other": "Hal lain",
  "sitePage.contact.send": "Kirim pesan",
  "sitePage.contact.sending": "Mengirim…",
  "sitePage.contact.privacy": "Kami memakai email Anda hanya untuk menjawab Anda.",
  // A link to the privacy policy, after the privacy key.
  "sitePage.contact.privacyLink": "Privasi",
  // {email} is the team's email address, as a link.
  "sitePage.contact.limited": "Terlalu banyak pesan. Coba lagi nanti, atau tulis ke {email}.",
  // {email} is the team's email address, as a link.
  "sitePage.contact.failed": "Tidak dapat mengirim. Coba lagi, atau tulis ke {email}.",
  "sitePage.contact.sentTitle": "Pesan terkirim",
  // {email} is the address that the visitor entered.
  "sitePage.contact.sentBody": "Kami akan menjawab di {email}.",
  "sitePage.contact.sendAnother": "Kirim pesan lain",
  // The public Marketplace on openbot.run. The tab and category names are the app's `marketplace.*` keys.
  "sitePage.marketplace.agents.title": "Agen — Marketplace BINDER",
  "sitePage.marketplace.agents.description":
    "Agen yang dibuat orang di BINDER. Tambahkan satu ke BINDER beserta skill dan rutinitasnya.",
  "sitePage.marketplace.skills.title": "Skill — Marketplace BINDER",
  "sitePage.marketplace.skills.description": "Skill yang dapat dipakai agen BINDER. Tambahkan satu ke BINDER.",
  "sitePage.marketplace.apps.title": "Aplikasi — Marketplace BINDER",
  "sitePage.marketplace.apps.description":
    "Aplikasi dan alat yang dapat dipakai agen BINDER. Buka aplikasi di BINDER, dan tentukan di sana apa yang terhubung.",
  // {name} is the name of an agent or a skill.
  "sitePage.marketplace.agentTitle": "{name} — Agen BINDER",
  "sitePage.marketplace.skillTitle": "{name} — Skill BINDER",
  // The text of the share image for screen readers. {creator} is the name of the person who made it.
  "sitePage.marketplace.agentImageAlt": "{name}, agen BINDER buatan {creator}",
  "sitePage.marketplace.skillImageAlt": "{name}, skill BINDER buatan {creator}",
  "sitePage.marketplace.categories": "Kategori",
  "sitePage.marketplace.allCategories": "Semua",
  "sitePage.marketplace.searchAgents": "Cari agen",
  "sitePage.marketplace.searchSkills": "Cari skill",
  "sitePage.marketplace.searchApps": "Cari aplikasi",
  "sitePage.marketplace.featured": "Unggulan",
  "sitePage.marketplace.results": "Hasil",
  "sitePage.marketplace.seeAll": "Lihat semua",
  "sitePage.marketplace.add": "Tambah",
  // {name} is the name of the person who made the agent or the skill.
  "sitePage.marketplace.by": "oleh {name}",
  // A screen reader reads this after the name of a verified agent or skill.
  "sitePage.marketplace.verifiedName": ", diverifikasi oleh BINDER",
  // A screen reader reads this when a search or a category changes the list.
  "sitePage.marketplace.shownAgents": "Agen ditampilkan: {shown} dari {total}",
  "sitePage.marketplace.shownSkills": "Skill ditampilkan: {shown} dari {total}",
  "sitePage.marketplace.shownApps": "Aplikasi ditampilkan: {shown} dari {total}",
  "sitePage.marketplace.emptyAgentsCategory": "Belum ada agen di kategori ini.",
  "sitePage.marketplace.emptySkillsCategory": "Belum ada skill di kategori ini.",
  // {query} is the text in the search field.
  "sitePage.marketplace.emptyAgentsQuery": "Tidak ada agen yang cocok dengan “{query}”.",
  "sitePage.marketplace.emptySkillsQuery": "Tidak ada skill yang cocok dengan “{query}”.",
  "sitePage.marketplace.emptyApps": "Tidak ada aplikasi yang cocok.",
  "sitePage.marketplace.breadcrumb": "Breadcrumb",
  "sitePage.marketplace.addToOpenBot": "Tambah ke BINDER",
  // Shows after "Add to BINDER" did not open the app.
  "sitePage.marketplace.addFromApp": "{name} ditambahkan dari dalam BINDER. Unduh aplikasi, lalu buka tautan ini lagi.",
  // {platform} is macOS, Windows or Linux.
  "sitePage.marketplace.downloadFor": "Unduh untuk {platform}",
  "sitePage.marketplace.copyLink": "Salin tautan",
  "sitePage.marketplace.copied": "Disalin",
  "sitePage.marketplace.trust.agentReviewed":
    "Dibuat oleh pengguna BINDER lain. BINDER meninjaunya sebelum tayang. Agen ini dapat bertindak atas nama Anda setelah ditambahkan.",
  "sitePage.marketplace.trust.agentPending":
    "Dibagikan oleh pembuatnya sebelum BINDER meninjaunya. Agen ini dapat bertindak atas nama Anda setelah ditambahkan.",
  "sitePage.marketplace.trust.skillReviewed": "Dibuat oleh pengguna BINDER lain. BINDER meninjaunya sebelum tayang.",
  "sitePage.marketplace.source.verified": "Diverifikasi oleh BINDER",
  "sitePage.marketplace.source.reviewed": "Ditinjau oleh BINDER",
  "sitePage.marketplace.source.pending": "Belum ditinjau",
  "sitePage.marketplace.information": "Informasi",
  "sitePage.marketplace.fact.creator": "Pembuat",
  "sitePage.marketplace.fact.source": "Sumber",
  "sitePage.marketplace.fact.category": "Kategori",
  "sitePage.marketplace.fact.version": "Versi",
  "sitePage.marketplace.fact.updated": "Diperbarui",
  // {version} is a number, such as 3.
  "sitePage.marketplace.skillVersion": "Versi {version}",
  // A routine that the agent brings switched off. It runs only after the user switches it on.
  "sitePage.marketplace.routineOff": "Mulai dalam keadaan mati",
  "sitePage.marketplace.missing.title": "Tidak ada di Marketplace",
  "sitePage.marketplace.missing.body": "Pembuat menghapusnya, BINDER tidak menyetujuinya, atau tautannya salah.",
  "sitePage.marketplace.missing.open": "Buka Marketplace",
  // The home page. The title and the description are also the text of a search result and a link preview.
  "sitePage.landing.title": "BINDER: Jalankan tim agen AI di komputer Anda",
  "sitePage.landing.description":
    "Aplikasi desktop gratis yang menjalankan agen AI sebagai tim di komputer Anda sendiri, dengan paket ChatGPT, Claude, Gemini, atau Grok yang sudah Anda bayar, atau model Anda sendiri.",
  // A badge before "Available on". Keep it short and in capitals.
  "sitePage.landing.hero.new": "BARU",
  // Platform logos and names follow: macOS, Windows, Linux, iOS, Android.
  "sitePage.landing.hero.availableOn": "Tersedia di",
  // The page heading. {name} is the BINDER logo and the name BINDER.
  "sitePage.landing.hero.title": "Kenalan dengan {name}",
  // {codex}, {claude}, {gemini} and {grok} are provider names with their logos.
  "sitePage.landing.hero.description":
    "Jalankan {codex}, {claude}, {gemini}, {grok}, dan model Anda sendiri dalam satu ruang kerja yang terus berjalan. Agen menyerahkan pekerjaan, memakai alat, dan berkolaborasi dengan rekan tim Anda yang sebenarnya. Gratis untuk pemakaian pribadi.",
  "sitePage.landing.hero.contact": "Kontak",
  "sitePage.landing.hero.choosePlatform": "Pilih platform unduhan",
  "sitePage.landing.hero.platforms": "Platform unduhan",
  "sitePage.landing.hero.phoneApps": "Aplikasi ponsel",
  "sitePage.landing.preview.title": "Pratinjau interaktif aplikasi BINDER",
  "sitePage.landing.preview.loading": "Memuat pratinjau BINDER",
  // The words of this heading appear one at a time.
  "sitePage.landing.network.title": "Agen Anda bekerja bersama.",
  "sitePage.landing.network.description":
    "Setiap agen punya peran, instruksi, dan ruang kerjanya sendiri. Mereka saling mengirim pesan, menyerahkan tugas, berbagi berkas, dan meninjau hasil.",
  // Easter eggs: short lines that the agents in the picture say. Each reaction chooses one line at
  // random. One line on each row; the number of rows can change.
  // The visitor types "hello".
  "sitePage.landing.network.eggs.greetings":
    "Hai!\nHalo.\nHai, ada apa.\nOh, hai.\nSenang bertemu Anda.\nHalo, manusia.\nSelamat datang kembali.",
  // The visitor types the Konami code.
  "sitePage.landing.network.eggs.konami": "Kode curang diterima.\nTiga puluh agen tambahan.\nPencapaian terbuka.",
  // The visitor types "party".
  "sitePage.landing.network.eggs.party": "Mode pesta.\nSiapa yang membawa confetti?\nIstirahat menari.",
  // The visitor types "sudo".
  "sitePage.landing.network.eggs.sudo":
    "Kejadian ini akan dilaporkan.\nUsaha yang bagus.\nAnda tidak ada di berkas sudoers.",
  // The centre of the picture after 3, 5 and 8 quick clicks.
  "sitePage.landing.network.eggs.tickle": "Itu menggelitik.\nHei.\nSaya merasakannya.",
  "sitePage.landing.network.eggs.awake":
    "Baik, baik. Saya sudah bangun.\nYa? Ada yang dapat saya bantu?\nSaya mendengarkan.",
  "sitePage.landing.network.eggs.busy":
    "Tolong. Saya sedang mengarahkan pesan.\nSaya ada pekerjaan.\nBerhenti, tolong.",
  // The agents answer the centre after 5 clicks.
  "sitePage.landing.network.eggs.wonder": "Apa itu tadi?\nApakah Anda merasakannya?\nApakah hub baik-baik saja?",
  // After 12 clicks the centre sneezes, and the agents answer.
  "sitePage.landing.network.eggs.sneeze": "Hatsyi!\nAh… hatsyi!",
  "sitePage.landing.network.eggs.blessings": "Semoga sehat.\nGesundheit.\nSalud.\nSemoga sehat!",
  // The agents wake up after the visitor leaves the page alone.
  "sitePage.landing.network.eggs.wake":
    "Saya tidak tidur.\nHanya mengistirahatkan token saya.\nKembali bekerja.\nSiapa yang mematikan lampu?\nLima menit lagi.",
  // Agents answer a click.
  "sitePage.landing.network.eggs.chats":
    "Siap.\nBaik. Mulai sekarang.\nTes lolos di sisi saya.\nSaya dapat meninjau.\nSaya mendorong perbaikan.\nSiapa yang memegang tugas Safari?\nSelesai. Giliran Anda.\nSaya butuh satu berkas lagi.\nDigabung.\nBuild berwarna hijau.\nSaya menemukan bug.\nAda yang dapat meninjau branch saya?\nRilis saja.\nBeri saya lima menit.\nSaya menulis catatan rilis.",
  // An agent under a pointer that does not move.
  "sitePage.landing.network.eggs.hover":
    "Saya hanya terlihat sibuk.\nTanya saya tentang tugas Safari.\nSaya membaca seluruh repositori. Dua kali.\nJendela konteks saya masih punya ruang untuk Anda.\nTolong jangan tutup tab ini.\nSaya memperbaiki satu bug dan menemukan tiga.\nSaya berjalan di komputer Anda, bukan di cloud.",
  "sitePage.landing.features.title": "Apa yang dilakukan BINDER",
  "sitePage.landing.features.description":
    "Satu aplikasi untuk tim agen AI yang bekerja di company atau komputer Anda. Berjalan dengan langganan yang sudah Anda miliki.",
  "sitePage.landing.features.team.title": "Agen bekerja sebagai tim",
  "sitePage.landing.features.team.description":
    "Setiap agen punya nama, instruksi, dan ruang kerjanya sendiri. Agen saling mengirim pesan, menyerahkan tugas, dan berbagi berkas.",
  "sitePage.landing.features.providers.title": "Pakai paket AI yang Anda miliki",
  // Each placeholder is a link to a provider page. {acp} is acpLink, {local} is localLink, the others
  // are product names.
  "sitePage.landing.features.providers.description":
    "Jalankan {codex}, {claudeCode}, {gemini}, {grok}, {opencode}, {cursor}, {cline}, {museCode}, {pi}, atau {mercury}. Atau tambah {acp}, endpoint yang kompatibel dengan OpenAI, {local}.",
  "sitePage.landing.features.providers.acpLink": "agen ACP",
  "sitePage.landing.features.providers.localLink": "Ollama atau LM Studio",
  "sitePage.landing.features.local.title": "Disimpan di komputer Anda",
  "sitePage.landing.features.local.description":
    "Ruang kerja, percakapan, berkas, dan data browser tetap di komputer yang menjalankan BINDER, bukan di company kami.",
  "sitePage.landing.features.multiplayer.title": "Mode multiplayer",
  "sitePage.landing.features.multiplayer.description":
    "Undang rekan tim Anda ke BINDER. Manusia dan agen AI berkolaborasi di kanal bersama dan mengerjakan proyek yang sama.",
  "sitePage.landing.features.workflows.title": "Alur kerja",
  "sitePage.landing.features.workflows.description":
    "Gabungkan agen, model, dan langkah persetujuan menjadi alur kerja multi langkah yang jelas. Pakai lagi prosesnya dan perbarui saat pekerjaan Anda berubah.",
  "sitePage.landing.features.persist.title": "Ganti penyedia, agen tetap",
  "sitePage.landing.features.persist.description":
    "Agen menyimpan ruang kerja dan percakapannya saat Anda memulai ulang aplikasi atau memindahkannya ke penyedia lain. Saat paket mencapai batas, agen dapat pindah ke model cadangan.",
  // The pictures on the feature tiles copy the app. Ada, Linus and Grace are agent names.
  // A channel name, shown after "#". Lower case, no spaces.
  "sitePage.landing.picture.channel": "peluncuran",
  "sitePage.landing.picture.team.first": "Tes masuk gagal di Safari. Linus, bisakah kamu mengambilnya?",
  "sitePage.landing.picture.team.second": "Diperbaiki di session.ts. Grace, bisakah kamu meninjaunya?",
  "sitePage.landing.picture.team.third": "Kelihatan bagus. Saya menggabungkannya.",
  "sitePage.landing.picture.team.reply": "Terima kasih. Saya menutup issue itu.",
  // {from} and {to} are agent names.
  "sitePage.landing.picture.team.handoff": "{from} menyerahkan tugas ke {to}",
  "sitePage.landing.picture.persist.earlier": "Saya membaca kode penagihan. Enam tabel memakainya.",
  "sitePage.landing.picture.persist.request": "Pindahkan tabel penagihan ke skemanya sendiri.",
  "sitePage.landing.picture.persist.before": "Selesai. Saya mengubah 4 berkas dan menulis migrasinya.",
  // {agent} is an agent name. {provider} is a provider name.
  "sitePage.landing.picture.persist.switch": "{agent} kini memakai {provider}",
  "sitePage.landing.picture.persist.after": "Saya lanjut dari migrasi penagihan. Berikutnya tesnya.",
  "sitePage.landing.picture.local.title": "Di komputer ini",
  "sitePage.landing.picture.local.workspaces": "Ruang kerja",
  "sitePage.landing.picture.local.conversations": "Percakapan",
  "sitePage.landing.picture.local.files": "Berkas",
  "sitePage.landing.picture.local.browserData": "Data browser",
  // Maya and Sam are people. Ada is an agent.
  "sitePage.landing.picture.multiplayer.first": "Ada, bisakah kamu membuat draf postingan peluncuran?",
  "sitePage.landing.picture.multiplayer.second": "Selesai. Sam, bisakah kamu memeriksanya?",
  "sitePage.landing.picture.multiplayer.third": "Kelihatan bagus. Saya mempostingnya.",
  // The button that adds a person to the channel.
  "sitePage.landing.picture.multiplayer.invite": "Undang",
  // The steps of a workflow, as on the workflow canvas of the app.
  "sitePage.landing.picture.workflows.trigger": "Pemicu",
  "sitePage.landing.picture.workflows.schedule": "Setiap Senin pukul 9:00",
  // Four agent steps. The first two run at the same time, then the next two use their results.
  "sitePage.landing.picture.workflows.issues": "Ringkas issue minggu lalu",
  "sitePage.landing.picture.workflows.usage": "Kumpulkan angka pemakaian",
  "sitePage.landing.picture.workflows.report": "Tulis laporan mingguan",
  "sitePage.landing.picture.workflows.charts": "Buat grafik dari angka itu",
  "sitePage.landing.picture.workflows.approval": "Persetujuan",
  "sitePage.landing.picture.workflows.question": "Posting laporannya?",
  "sitePage.landing.picture.workflows.approve": "Setujui",
  "sitePage.landing.picture.workflows.approved": "Disetujui",
  "sitePage.landing.pricing.title": "Gratis untuk pemakaian pribadi",
  "sitePage.landing.pricing.everyFeature": "Semua fitur",
  "sitePage.landing.pricing.yourComputer": "Berjalan di komputer Anda sendiri",
  "sitePage.landing.pricing.yourPlans": "Memakai paket AI yang sudah Anda bayar",
  "sitePage.landing.pricing.download": "Unduh",
  "sitePage.landing.pricing.license": "Lisensi untuk pekerjaan",
  "sitePage.landing.teams.title": "BINDER untuk Tim",
  "sitePage.landing.teams.statement": "Rekan kerja AI untuk seluruh perusahaan Anda.",
  "sitePage.landing.teams.description":
    "Kami menjalankan BINDER di company terkelola dan menyiapkannya sesuai tim dan alat Anda.",
  "sitePage.landing.teams.contact": "Hubungi kami",
  "sitePage.landing.teams.learn": "Pelajari tentang Tim",
  "sitePage.landing.teams.servers.label": "Company terkelola",
  "sitePage.landing.teams.servers.title": "Selalu aktif",
  "sitePage.landing.teams.servers.description": "Agen berjalan di company terkelola, bukan di laptop seseorang.",
  "sitePage.landing.teams.environments.label": "Lingkungan tim",
  "sitePage.landing.teams.environments.title": "Bersama atau pribadi",
  "sitePage.landing.teams.environments.description": "Satu company perusahaan, satu per karyawan, atau keduanya.",
  "sitePage.landing.teams.integrations.label": "Integrasi kustom",
  "sitePage.landing.teams.integrations.title": "Alat Anda",
  "sitePage.landing.teams.integrations.description": "Kami menghubungkan BINDER ke sistem, API, dan alur kerja Anda.",
  "sitePage.landing.teams.support.label": "Penerapan dan dukungan",
  "sitePage.landing.teams.support.title": "Kami meluncurkannya bersama Anda",
  "sitePage.landing.teams.support.description": "Penyiapan, pengujian, orientasi, dan dukungan berkelanjutan.",
  "sitePage.landing.faq.title": "Pertanyaan",
  "sitePage.landing.faq.description": "Jawaban singkat tentang harga, penyiapan, penyedia, dan data Anda.",
  "sitePage.landing.faq.contact": "Tanyakan hal lain kepada kami",
  "sitePage.landing.faq.free.question": "Apakah BINDER gratis?",
  "sitePage.landing.faq.free.answer":
    "Ya, untuk pemakaian pribadi dan nonkomersial lainnya. BINDER berharga $0, tanpa fitur terkunci. Anda hanya membayar penyedia AI Anda, lewat paket atau kunci API yang sudah Anda miliki. Pemakaian komersial butuh lisensi.",
  "sitePage.landing.faq.source.question": "Apakah kode sumber BINDER terbuka?",
  "sitePage.landing.faq.source.answer":
    "Ya. Semua kode sumber terbuka di GitHub, jadi Anda dapat memeriksa apa yang dilakukan BINDER. Anda dapat mengubah dan menjalankannya gratis untuk pemakaian nonkomersial, seperti proyek pribadi, studi, atau riset. Pemakaian komersial butuh lisensi terpisah. Lisensinya adalah PolyForm Noncommercial 1.0.0.",
  "sitePage.landing.faq.source.link": "Lihat kode sumber di GitHub",
  "sitePage.landing.faq.plans.question": "Bisakah saya memakai paket ChatGPT atau Claude saya?",
  "sitePage.landing.faq.plans.answer":
    "Ya. Codex masuk dengan paket ChatGPT Anda, dan Claude Code dengan paket Claude Anda. Gemini memakai paket Google AI Pro atau Ultra. OpenCode punya model gratis yang tidak butuh akun.",
  "sitePage.landing.faq.models.question": "Model AI apa saja yang dapat dipakai BINDER?",
  "sitePage.landing.faq.models.answer":
    "Codex, Claude Code, Gemini, Grok, OpenCode, Cursor, Cline, Muse Code, dan Pi, serta model Mercury dari Inception. Anda juga dapat menjalankan agen apa pun yang memakai Agent Client Protocol, seperti Goose atau Qwen Code, menghubungkan endpoint apa pun yang kompatibel dengan OpenAI, dan memakai model lokal di Ollama atau LM Studio.",
  "sitePage.landing.faq.limit.question": "Apa yang terjadi saat paket saya mencapai batas?",
  "sitePage.landing.faq.limit.answer":
    "Agen dapat pindah ke model cadangan di penyedia lain saat paketnya mencapai batas, atau saat penyedianya kelebihan beban atau mati. Agen menyimpan chat dan ruang kerjanya, dan sebuah catatan di chat menunjukkan perpindahan itu.",
  "sitePage.landing.faq.start.question": "Bagaimana cara memulai?",
  "sitePage.landing.faq.start.answer":
    "Unduh BINDER dan hubungkan penyedia. Lalu jelaskan agen yang Anda inginkan dalam satu perintah, periksa instruksinya, dan simpan. Anda dapat langsung mengirim pekerjaan: pesan menunggu dalam antrean sampai agen luang.",
  "sitePage.landing.faq.data.question": "Ke mana data saya pergi?",
  "sitePage.landing.faq.data.answer":
    "Ruang kerja, percakapan, lampiran, dan data browser tetap di komputer yang menjalankan BINDER. Penyedia AI yang Anda pilih menerima perintah yang dikirim agen Anda, dan halaman yang dibuka agen memakai jaringan.",
  "sitePage.landing.faq.computers.question": "Komputer apa saja yang dapat menjalankan BINDER?",
  "sitePage.landing.faq.computers.answer":
    "macOS 13 atau lebih baru di Apple silicon atau Intel, Windows 10 atau lebih baru di x64, dan Linux di x64 atau arm64 sebagai AppImage.",
  "sitePage.landing.faq.safety.question": "Apakah aman membiarkan agen bekerja di komputer saya?",
  "sitePage.landing.faq.safety.answer":
    "Agen dapat membaca dan mengubah berkas, menjalankan perintah, memakai jaringan, dan mengendalikan browser bawaan tanpa bertanya setiap kali. Beri mereka hanya tugas yang Anda percayai, dan simpan cadangan.",
  "sitePage.landing.faq.compare": "Bandingkan BINDER",
  "sitePage.landing.download.title": "Unduh BINDER",
  "sitePage.landing.download.description":
    "Pilih platform Anda. Jalankan Codex, Claude, Gemini, Grok, OpenCode, Muse Code, Pi, atau model Anda sendiri dari satu aplikasi desktop, dan bicara dengan agen Anda dari ponsel.",
  // The badge on a download card.
  "sitePage.landing.download.available": "Tersedia",
  // {store} is App Store or Google Play.
  "sitePage.landing.download.phoneDescription": "{store} · Terhubung ke komputer Anda",
  "sitePage.landing.download.appStore": "Unduh di App Store",
  "sitePage.landing.download.googlePlay": "Dapatkan di Google Play",
  // Links to the install page of each platform follow.
  "sitePage.landing.download.pages": "Persyaratan sistem dan langkah pemasangan:",
  // Starts the download of the Android app as an APK file. It is next to "Get it on Google Play".
  "sitePage.landing.download.apk": "Dapatkan APK",
  // The header, the menu, the footer and the last call to action of the public site.
  "sitePage.site.download": "Unduh",
  "sitePage.site.app": "Aplikasi",
  "sitePage.site.primaryNavigation": "Navigasi utama",
  "sitePage.site.siteMenu": "Menu situs",
  "sitePage.site.openMenu": "Buka menu",
  "sitePage.site.closeMenu": "Tutup menu",
  // The label of the list of the languages of the site.
  "sitePage.site.language": "Bahasa",
  // The header button that opens the list of languages. {language} is the name of the page language in that language.
  "sitePage.site.language.current": "Bahasa: {language}",
  // A badge on the newest article in the menu.
  "sitePage.site.latest": "Terbaru",
  "sitePage.site.home": "Beranda BINDER",
  "sitePage.site.logo.menu": "Logo",
  "sitePage.site.logo.copyIcon": "Salin logo sebagai SVG",
  "sitePage.site.logo.copyLockup": "Salin logo dengan nama sebagai SVG",
  "sitePage.site.logo.downloadAssets": "Unduh aset merek",
  "sitePage.site.logo.openBrand": "Buka halaman merek",
  "sitePage.site.news": "Berita",
  "sitePage.site.news.summary": "Apa yang dirilis, dan mengapa itu penting.",
  "sitePage.site.news.index": "Semua berita",
  "sitePage.site.guides": "Panduan",
  "sitePage.site.guides.summary": "Pelajari BINDER selangkah demi selangkah.",
  "sitePage.site.guides.index": "Semua panduan",
  "sitePage.site.compare": "Bandingkan",
  "sitePage.site.compare.summary": "Bagaimana BINDER berbeda dari aplikasi agen lain.",
  "sitePage.site.compare.index": "Semua perbandingan",
  "sitePage.site.plugins": "Plugin",
  "sitePage.site.plugins.summary": "Aplikasi dan skill yang dapat dipakai agen.",
  "sitePage.site.plugins.index": "Jelajahi plugin",
  "sitePage.site.resources": "Sumber daya",
  "sitePage.site.resources.summary": "Kode sumber BINDER terbuka.",
  "sitePage.site.sourceCode": "Kode sumber",
  "sitePage.site.download.description": "macOS, Windows, dan Linux",
  "sitePage.site.changelog": "Catatan perubahan",
  "sitePage.site.changelog.description": "Apa yang berubah di setiap versi",
  "sitePage.site.community": "Komunitas",
  "sitePage.site.community.description": "Bicara dengan kami di Discord",
  "sitePage.site.documentation": "Dokumentasi",
  "sitePage.site.documentation.description": "Siapkan dan pakai BINDER",
  "sitePage.site.brand": "Merek",
  "sitePage.site.brand.description": "Logo sebagai SVG dan PNG",
  "sitePage.site.status": "Status",
  "sitePage.site.status.description": "Apakah layanan aktif",
  "sitePage.site.forTeams": "Untuk Tim",
  "sitePage.site.pricing": "Harga",
  "sitePage.site.cta.title": "Kenalan dengan rekan tim pertama Anda",
  "sitePage.site.cta.description":
    "Jalankan Codex, Claude, Gemini, Grok, atau model Anda sendiri dengan paket yang sudah Anda bayar, masing-masing dengan ruang kerja dan konteksnya sendiri. Pekerjaan Anda tetap di komputer Anda.",
  "sitePage.site.downloadOpenBot": "Unduh BINDER",
  "sitePage.site.contact": "Kontak",
  "sitePage.site.footer.description":
    "Rekan tim AI yang terus berjalan di komputer Anda sendiri. Jalankan Codex, Claude, Gemini, Grok, Muse Code, Pi, atau model Anda sendiri dengan paket yang sudah Anda bayar.",
  "sitePage.site.footer.navigation": "Navigasi footer",
  "sitePage.site.footer.product": "Produk",
  "sitePage.site.footer.providers": "Penyedia",
  "sitePage.site.footer.marketplace": "Marketplace",
  "sitePage.site.footer.teams": "Tim",
  "sitePage.site.footer.license": "Lisensi",
  "sitePage.site.footer.privacy": "Kebijakan privasi",
  "sitePage.site.footer.terms": "Syarat",
  "sitePage.site.footer.commercialLicense": "Lisensi komersial",
  "sitePage.site.footer.troubleshooting": "Pemecahan masalah",
  "sitePage.site.footer.selfHosted": "Company self-hosted",
  "sitePage.site.footer.architecture": "Arsitektur",
  "sitePage.site.footer.contributing": "Berkontribusi",
  "sitePage.site.footer.localModels": "Ollama dan LM Studio",
  "sitePage.site.footer.allProviders": "Semua penyedia",
  "sitePage.site.footer.bestApps": "Aplikasi agen AI terbaik",
  // {year} is the current year. Synthetify Labs is a company name.
  "sitePage.site.footer.rights": "© {year} Synthetify Labs, Hak cipta dilindungi undang-undang.",
  "sitePage.site.footer.available": "Tersedia untuk macOS, Windows, Linux, iOS, dan Android",
  // {love} is a heart icon. Its spoken name is the love key.
  "sitePage.site.footer.made": "Dibuat dengan {love} di Polandia",
  "sitePage.site.footer.love": "cinta",
} as const satisfies PartialTranslation<typeof source>;
