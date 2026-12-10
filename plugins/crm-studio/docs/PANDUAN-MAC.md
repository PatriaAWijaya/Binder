# Panduan Mac — CRM Studio (Fase A lintas platform)

CRM Studio jalan di macOS (Apple Silicon dan Intel) sebagai instalasi
mandiri, tanpa mengubah arsitektur. Panduan ini untuk operator yang
memasang paket `package/` di Mac. **Jangan** dipakai untuk memasang di
atas instalasi BINDER yang sudah ada — BINDER dan CRM Studio berbagi
satu mesin tapi prosesnya terpisah (BINDER: port 3100/5173; CRM Studio:
3300/3200/3000).

## Yang berbeda di Mac (baca dulu)

- **Tanpa suara.** Asterisk hanya ada di Linux; `start-macos.sh` selalu
  jalan mode tanpa-suara (panggilan suara tidak tersedia). Sisa stack
  — scrape, segmentasi, campaign, follow-up teks, dashboard — tetap jalan.
- **Tanpa proxy CLI sosial.** `cli_proxy` + socket privsep hanya ada di
  VM Linux. Di Mac, scrape FB/IG/Threads gagal cepat dengan pesan jelas
  (bukan menggantung); scrape Maps, grup WA, dan Telegram tetap jalan.
- **Postgres Homebrew.** Cluster di `/opt/homebrew/var/postgresql@16`,
  dijalankan user macOS sendiri via `pg_ctl` (tanpa `su postgres`).
- **WAHA dari source.** WAHA (fork PatriaAWijaya/WA-CRM) tidak bisa
  disalin dari VM Linux — `node_modules`-nya berisi biner native Linux.
  Di Mac, clone + `npm ci` + `npm run build` (butuh jaringan, beberapa menit).
- **Sesi WAHA baru.** Instalasi Mac belum punya sesi; `start-macos.sh`
  melaporkan `SCAN_QR_CODE` (bukan kegagalan). **Jangan pairing nomor
  produksi untuk uji stack** — cukup pastikan stack naik dan melayani
  (health endpoint + UI). Pairing nomor sendiri hanya bila memang mau dipakai.

## 1. Prasyarat

```sh
# Homebrew (bila belum ada): https://brew.sh
brew install python@3.13 node postgresql@16 git
```

**pgvector — JANGAN `brew install pgvector`:** botol Homebrew-nya
dirakit untuk postgresql@18/@19, bukan @16 (terverifikasi 9 Des 2026:
`vector.control` hanya muncul di `share/postgresql@18|19`). Untuk
cluster @16, bangun dari source dengan `pg_config` milik @16:

```sh
git clone --branch v1.0.0 --depth 1 https://github.com/pgvector/pgvector.git /tmp/pgvector-src
cd /tmp/pgvector-src
make PG_CONFIG=/opt/homebrew/opt/postgresql@16/bin/pg_config
make install PG_CONFIG=/opt/homebrew/opt/postgresql@16/bin/pg_config
```

Verifikasi: `ls /opt/homebrew/opt/postgresql@16/share/postgresql@16/extension/vector.control`
harus ada.

Verifikasi (PATH shell SSH macOS minimal — pakai jalur absolut):

```sh
/usr/local/bin/python3 --version   # >= 3.12 (atau /opt/homebrew/bin/python3)
/usr/local/bin/node --version      # 18+
psql --version                     # 16.x (PATH harus memuat /opt/homebrew/bin)
```

Bila `psql` tidak ketemu di shell biasa, tambahkan ke PATH:

```sh
export PATH="/opt/homebrew/opt/postgresql@16/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
```

## 2. WAHA (sekali, sebelum instalasi paket)

```sh
git clone https://github.com/PatriaAWijaya/WA-CRM.git ~/wacrm-work
cd ~/wacrm-work
npm install   # BUKAN npm ci: package-lock.json tidak ikut repo fork (dibuat lokal saat install)
npm run build
```

**Jebakan dedupe puppeteer-core (terverifikasi 10 Des 2026):** `npm ci`
dari `package-lock.json` saat ini mengembalikan salinan bersarang
`puppeteer-core` 25.10.0 di `whatsapp-web.js/node_modules/` dan mematahkan
`npm run build` (TS2345 ×2 + TS2322 — tipe `Browser`/`Page` ganda vs core
25.18.1 top-level). `npm dedupe` TIDAK memperbaiki (nested `puppeteer`
25.10.0 butuh core PERSIS 25.10.0). Perbaikan yang terverifikasi (tanpa
sentuh source terlacak): hapus salinan bersarang itu sebelum build:

```sh
rm -rf node_modules/whatsapp-web.js/node_modules/puppeteer-core
npm run build
```

Instalasi ulang dari `npm ci` bersih akan mengembalikan salinan bersarang
itu — ulangi hapusan di atas, atau vonis `overrides: puppeteer-core
25.18.1` di `package.json` fork (belum diputuskan; JANGAN ubah fork tanpa
vonis Patria).

Verifikasi: `ls dist/main.js` ada. Jangan sentuh `~/.ollama` (milik BINDER)
dan jangan hapus `node_modules` BINDER/Paperclip.

## 3. Salin paket + instalasi

```sh
# Paket disalin dari sumber instalasi (rsync/scp/unduhan rilis — Fase D).
cd <direktori-paket>
bash install.sh --check   # hanya periksa syarat, tanpa mengubah apa pun
bash install.sh           # instal penuh (buat DB + migrasi 002-013)
```

`install.sh` membuat `code/.env` contoh bila belum ada — isi
`CRM_DB_PASSWORD` dengan password kuat, lalu jalankan lagi. Berkas `.env`
mode 600; nilainya tidak pernah ditulis di dokumen/chat/log.

`install.sh` juga mengunduh biner gosom Maps (v1.30.1) yang cocok untuk
Mac (`darwin-arm64` di Apple Silicon, `darwin-amd64` di Intel).

## 4. Kredensial (sebelum start pertama)

```sh
cd code
# WAHA_API_KEY: buat kunci FRESH untuk instalasi Mac ini
# (JANGAN salin .env.waha dari VM Linux).
openssl rand -hex 16   # salin hasilnya ke WAHA_API_KEY di bawah
printf 'WAHA_API_KEY=<kunci-dari-openssl>\n' > .env.waha
chmod 600 .env.waha
```

`.env.webhook` dan `.env.studio` dibuat mengikuti `docs/OPERATOR.md`
bagian 9. Token Studio dibuat otomatis oleh `start-macos.sh` bila
`.env.studio` belum ada.

## 5. Nyalakan stack

```sh
# Postgres Homebrew (sekali sesudah restart Mac — tidak auto-start):
pg_ctl -D /opt/homebrew/var/postgresql@16 -l /opt/homebrew/var/postgresql@16/logfile start

cd <direktori-paket>/code
./start-macos.sh
```

Skrip ini idempotent (boleh dijalankan ulang) dan mencatat semua log
dalam WIB. Urutan: Postgres → pulihkan DB bila hilang → migrasi →
WAHA (3000) → webhook (3200) → Studio (3300) → worker balasan.

Verifikasi:

```sh
curl -s http://127.0.0.1:3300/health   # {"ok": true, ...}
curl -s http://127.0.0.1:3200/health   # {"ok": true, ...}
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/  # 401 = hidup (butuh kunci)
```

Buka Studio UI di http://127.0.0.1:3300.

## 6. Hentikan stack

```sh
# Matikan per port (PID dari lsof — jangan pkill berpola):
kill $(lsof -ti:3300) $(lsof -ti:3200) 2>/dev/null
pkill -f "node dist/main"   # WAHA — hanya bila tidak ada node lain yang harus hidup
pg_ctl -D /opt/homebrew/var/postgresql@16 stop   # Postgres (opsional; biarkan jalan bila masih dipakai)
```

Perhatian: bila terowongan SSH VM ke Mac sedang memakai forward
`-R 5432` (Postgres live VM), Postgres Mac yang jalan di port 5432
akan bentrok dengan forward itu. Selama uji Mac, jalankan terowongan
tanpa `-R 5432`, atau hentikan Postgres Mac sesudah uji selesai.

## 7. Batasan yang masih terbuka (Fase B/C — butuh vonis)

- Panggilan suara di Mac butuh vonis Patria (Docker vs ganti Asterisk vs
  suara tetap Linux-only) — Fase C, belum dibangun.
- Scrape FB/IG/Threads di Mac butuh jalur selain proxy CLI (VM-only).
- Instalasi Mac belum diuji sebagai plugin BINDER (Marketplace Connect)
  — baru sebagai Studio mandiri.
