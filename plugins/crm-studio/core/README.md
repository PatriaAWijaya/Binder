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
node --test test/core.test.mjs   # tes gerbang
node test/loop3.mjs              # loop 3x perjalanan penuh
```

## Status jujur

Build uji. Lisensi komersil Synthetify untuk kode turunan OpenBot belum ada,
jadi CRM Studio belum boleh dijual atau diklaim komersil. Core ini kode baru
yang terisolasi (lihat `AUDIT-ISOLASI.md`), tetapi permukaan data CRM
(WAHA, worker, MCP, Studio UI) masih runtime plugin BINDER yang ada.
Standalone saat ini membuktikan cangkang, daemon, gerbang, order, dan
entitlement; pembundelan runtime CRM penuh ke standalone adalah tahap
berikutnya. Signing Mac dan Windows belum ada kredensialnya: installer
unsigned. Linux dan gateway pembayaran otomatis fase berikutnya.
