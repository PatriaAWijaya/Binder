# CRM Studio Core

Satu core untuk dua cangkang: aplikasi standalone Mac dan Windows
(`apps/crm-studio-standalone`) dan plugin BINDER (6 MCP CRM). Satu daemon,
satu folder data bersama, satu pemilik database. Cangkang mana pun yang
dibuka, daemon yang sama yang melayani; daemon kedua di folder yang sama
ditolak oleh lock.

## Aturan yang ditegakkan di core

- Registrasi email terverifikasi (kode 6 digit, HMAC, 10 menit, maks 5 percobaan).
- Order transfer bank: Basic Rp600.000, Business Rp1.000.000, Premium
  Rp1.500.000 per tahun per channel, nominal unik (harga + suffix 1..999),
  berlaku 24 jam, bukti transfer (hash berkas), admin Patria memverifikasi
  mutasi, invoice terbit saat verifikasi.
- Menu Dashboard, Database, Campaign, Chat, Setting terkunci dan runtime
  (WAHA, worker, MCP, campaign, chat) tidak menyala sebelum entitlement aktif.
  Gerbang ditegakkan daemon, bukan hanya UI.
- Entitlement adalah token bertanda tangan Ed25519 dari kunci otoritas Patria.
  State lokal tidak pernah dipercaya sebagai bukti pembayaran.
- Owner `wijaya.patria@gmail.com` dengan email terverifikasi: akses penuh
  tanpa pembayaran dan tanpa kode, di standalone maupun plugin.
- Kedaluwarsa: tenggang 7 hari, offline grace 7 hari. Sesudah itu Database
  hanya baca dan ekspor; WAHA, worker, MCP, Campaign, Chat berhenti.
- Satu perangkat per lisensi, pindah perangkat maks 2 kali per tahun.
- Refund penuh hanya bila aktivasi belum pernah berhasil.
- PPN belum divonis. UI dan admin menampilkan status itu apa adanya.

## Konfigurasi di luar repo

Semua di folder data bersama (macOS `~/Library/Application Support/CRM Studio`,
Windows `%APPDATA%\CRM Studio`, atau `CRM_STUDIO_DATA`):

- `payment-config.json` — bank, nomor rekening, nama pemilik. Diisi admin,
  tidak pernah masuk repo atau log. Ditampilkan hanya di instruksi pembayaran
  order milik pembeli.
- `admin-token` — token dashboard admin, dibuat otomatis, mode 0600.
- Kunci privat otoritas: path di `CRM_AUTHORITY_KEY_FILE` (PEM Ed25519).
  Tanpa kunci ini verifikasi berhenti di status `verified` dan aktivasi
  melaporkan token belum bisa diterbitkan, tidak dipalsukan.
- Mailer: tanpa provider email, kode verifikasi ditulis ke
  `outbox-last-code.json` di folder data dan statusnya dilaporkan jujur
  sebagai `mailer_belum_dikonfigurasi`. Provider email produksi adalah
  pekerjaan fase berikutnya.

## Menjalankan

```bash
node bin/crm-studio-daemon.mjs   # daemon + UI di 127.0.0.1
node --test test/core.test.mjs test/runtime.test.mjs   # tes gerbang + runtime/MCP
node test/loop3.mjs              # loop 3x perjalanan penuh
```

## Status jujur

Build uji. Lisensi komersil Synthetify belum ada, jadi CRM Studio belum
boleh dijual atau diklaim komersil.

Daemon standalone kini melayani runtime CRM penuh di prosesnya sendiri:
database lead (impor/ekspor CSV nyata, filter Tahapan dan Campaign penangan,
maks 500 baris), segmen, job scrape (Maps/sosial berhenti jujur
`provider_not_configured` tanpa provider), campaign dengan guardrail
(approval batch pertama hanya UI, kill switch, jam tenang 21:00-08:00 WIB,
opt-out blokir), chat inbox dan draf approval, worker antrean, channel
WhatsApp lewat WAHA terkonfigurasi (QR hanya Patria), Telegram lewat token
bot, Messenger belum didukung standalone (butuh Meta app dan webhook
publik). UI standalone: rail Dashboard, Database, Campaign, Chat, Setting
delapan tab, data nyata, kosong jujur tanpa dummy.

Enam plugin MCP dilayani daemon di `POST /mcp/{crm-scrape,crm-segment,
crm-followup,crm-channels,crm-memory,crm-dashboard}` (30 tool) dengan Bearer
token dari `daemon.json`, hanya saat entitlement mengizinkan runtime.
BINDER hanya koneksi: panel status, registrasi enam MCP untuk agen selama
daemon hidup, tombol buka standalone, panduan instal. Tidak ada UI atau
runtime CRM Studio di BINDER.

Penyimpanan runtime: JSON atomik zero-dependency dengan antarmuka
repository. PGlite belum dipakai (tidak ada di lockfile, beban packaging
WASM Postgres di shell unsigned); seam penggantian ada di `runtime.mjs`.
Batas jujur: satu proses, query in-memory, belum terbukti di atas kisaran
100 ribu lead, rahasia channel di berkas 0600 tanpa enkripsi at-rest.

Signing Mac dan Windows belum ada kredensialnya: installer unsigned.
Mailer produksi, vonis PPN, lisensi Synthetify, QR nomor uji, dan R14
manusia menunggu Patria. Linux dan gateway pembayaran otomatis fase
berikutnya.


## Google Workspace dan Google Scrape

Setting Channel tab Google adalah Google Workspace OAuth per kartu akun
(Basic 1, Business 5, Premium dan Owner 10). User membuat proyek Google
Cloud sendiri, mengaktifkan Gmail, Drive, Docs, Sheets, dan Calendar API,
membuat OAuth client Desktop (disarankan) atau Web dengan redirect URI
loopback yang ditampilkan aplikasi, lalu mengisi Client ID dan Secret di
form kartu. Secret dan token tersegel di channel-secrets.json mode 0600 di
perangkat, tidak masuk UI, log, atau runtime-state.json. Tautkan membuka
consent resmi Google dengan PKCE, callback loopback, refresh, revoke, dan
putuskan tautan. Scope diminta bertahap per layanan yang dicentang.
Fungsi: Gmail daftar, kirim, draf; Drive daftar, unggah, unduh; Docs baca,
buat; Sheets baca, tulis; Calendar daftar, buat acara. Mode Testing di
Google Cloud membuat refresh token kedaluwarsa sekitar 7 hari; Publish
consent screen untuk pemakaian tetap. Belum terbukti live sampai Patria
mengisi OAuth client miliknya dan menyetujui consent.

Google Scrape terpisah di Setting Scrape: kunci API tersegel, Places API
(New) untuk pencarian bisnis Maps, tes koneksi, panduan billing. Custom
Search ditutup untuk pelanggan baru dan berakhir 1 Januari 2027, jadi
tidak dipakai sebagai fondasi.

## Lead discovery dan penautan sosial

Database punya wizard Pencarian leads: sumber Instagram, X, Google Maps,
Google Places, web publik, Facebook, Threads, LinkedIn manual, TikTok.
Estimasi volume, panggilan, dan kredit internal tampil sebelum jalan.
Jalur resmi API atau akun tertaut dipakai dulu. Apify memakai token dan
actor milik user. Force URL publik dan Apify wajib persetujuan risiko ToS
dan blokir, tanggung jawab penuh user. Filter kata kunci, lokasi, niche,
follower, engagement, website, telepon, email diterapkan sejauh sumber
menyediakannya. Enrichment hanya dari website publik lead. Kandidat
dideduplikasi terhadap Database dan opt-out, diberi skor transparan, lalu
masuk Database, segmen, campaign draf approval batch pertama, atau ekspor.

Setting Channel Instagram, Facebook, Threads, LinkedIn, TikTok punya tiga
jalur per kartu akun sesuai batas Basic 1, Business 5, Premium dan Owner 10:
resmi OAuth dengan App ID dan Secret tersegel, panduan developer, review,
redirect dan webhook relay HTTPS milik user; manual aman membuka platform
resmi dan user menekan kirim sendiri; sesi cookie atau extension mati
default, layar risiko per akun, persetujuan tercatat maksimal 30 hari,
batas laju, jam tenang, kill switch, berhenti captcha atau checkpoint,
hapus sesi. Posting, komentar, DM, inbox, analitik hanya diklaim live
sesudah kredensial, review, dan uji platform nyata berhasil.
