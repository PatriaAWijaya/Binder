# Panduan WSL2 — CRM Studio (Fase B lintas platform)

WSL2 adalah SATU-SATUNYA jalur Windows untuk CRM Studio.
**Vonis Patria 10 Des 2026: Windows WSL2 saja; Windows native (tanpa WSL2)
TIDAK dibangun.** WSL2 = Linux penuh (Ubuntu di dalam Windows): `apt`,
`pg_ctlcluster`, Asterisk, dan `cli_proxy` semua bisa jalan — jadi
instalasi WSL2 memakai skrip Linux yang sama (`start-wsl.sh`
memverifikasi lingkungan WSL2 lalu mendelegasikan ke `start-linux.sh`).

## Dua catatan penting (baca dulu sebelum instal)

1. **Database + paket WAJIB tinggal di filesystem WSL2 (ext4), BUKAN
   di `/mnt/c`.** Artinya: instalasi di `~/crm-studio` di dalam WSL2.
   Postgres di `/mnt/c` lambat dan bermasalah (file locking + performa
   SQLite/Postgres di drive Windows). Jangan simpan paket atau database
   di `C:\` lalu diakses lewat `/mnt/c`.
2. **Di WSL2, stack PENUH termasuk suara jalan** (Asterisk terpasang via
   `apt`). Batas mode tanpa-suara hanya berlaku untuk Mac/Windows native,
   BUKAN WSL2 — di WSL2, `./start-wsl.sh` tanpa flag sudah menjalankan
   suara; flag `--tanpa-suara` hanya untuk host tanpa Asterisk.

## 1. Prasyarat (di Windows)

- Windows 10 versi 2004 ke atas, atau Windows 11.
- **Virtualisasi aktif di BIOS** (VT-x/AMD-V). Cek: Task Manager →
  Performance → CPU → "Virtualization: Enabled". Bila "Disabled",
  aktifkan di BIOS/UEFI dulu (nama menunya beda-beda tiap pabrikan:
  Intel VT-x / AMD-V / SVM Mode).
- Fitur Windows "Virtual Machine Platform" aktif — `wsl --install`
  biasanya menyalakannya sendiri; bila gagal, nyalakan manual di
  "Turn Windows features on or off".
- WSL2 (bukan WSL1). Cek: `wsl --list --verbose` — kolom VERSION
  harus 2. Bila masih 1: `wsl --set-version Ubuntu 2`.
- Distro Ubuntu 24.04 (atau Debian 12) di WSL2.

Semua langkah sesudah ini dijalankan **di dalam WSL2**, bukan PowerShell
— kecuali instalasi 1 klik di bawah, yang dijalankan dari Windows.

## 2. Instalasi 1 klik (disarankan)

Di dalam paket hasil ekstrak (di samping `install.sh`), klik dua kali
**`install-crm-studio.bat`**. Yang dilakukan skrip itu, berurutan:

1. Periksa WSL2 + distro Ubuntu — bila belum ada, pasang dengan
   `wsl --install -d Ubuntu` (butuh klik kanan PowerShell → Run as
   administrator; mungkin perlu restart Windows — skrip akan memberi
   tahu dan berhenti dengan jelas bila begitu).
2. Salin paket ke dalam WSL2 (`~/crm-studio`) — TANPA menimpa berkas
   kredensial (`code/.env*` tidak disalin) dan TANPA menyentuh `data/` +
   `waha/`; lalu kembalikan bit `+x` pada skrip `.sh` (salinan lewat
   Windows menghilangkan bit executable Linux).
3. Pasang prasyarat di dalam WSL2 (Postgres 16 + pgvector, Python 3.12,
   Node, git, curl) + nyalakan Postgres.
4. Jalankan `install.sh --check` lalu `install.sh` di dalam WSL2.

**Jalan pertama akan berhenti di langkah kredensial — itu normal:**
`install.sh` membuat `code/.env` contoh lalu berhenti dan meminta
`CRM_DB_PASSWORD` diisi. Isi di dalam WSL2 (`nano ~/crm-studio/code/.env`),
lalu jalankan lagi file `.bat` yang sama — berkas kredensial yang sudah
diisi TIDAK akan tertimpa.

Yang TIDAK dilakukan skrip 1 klik (langkah berikut, ada di pesan akhir
skrip): isi kredensial (`code/.env.waha`, `code/.env.webhook`,
`code/.env.studio`), clone + build WAHA, dan nyalakan stack.

## 3. Instalasi manual (bila .bat tidak dipakai)

```sh
# Di dalam WSL2 (Ubuntu 24.04). Bila ada paket yang tidak ketemu di apt,
# cek dulu: apt-cache search <nama> (jangan langsung ganti sumber apt).
sudo apt-get update
sudo apt-get install -y postgresql-16 postgresql-16-pgvector python3.12 python3-pip nodejs npm git curl
sudo pg_ctlcluster 16 main start
```

Verifikasi: `python3 --version` (>= 3.12), `psql --version` (16.x),
`node --version` (18+), `pg_isready` (menjawab).

```sh
# Salin paket ke HOME WSL2 (BUKAN /mnt/c — lihat catatan penting di atas),
# lalu kembalikan bit +x yang hilang saat salin lewat Windows.
cp -r <direktori-paket> ~/crm-studio
chmod +x ~/crm-studio/install.sh ~/crm-studio/code/*.sh
cd ~/crm-studio
bash install.sh --check   # hanya periksa syarat, tanpa mengubah apa pun
bash install.sh           # instal penuh (buat DB + migrasi 002-013)
```

`install.sh` membuat `code/.env` contoh bila belum ada — isi
`CRM_DB_PASSWORD` dengan password kuat, lalu jalankan lagi. Berkas `.env`
mode 600; nilainya tidak pernah ditulis di dokumen/chat/log.

`install.sh` juga mengunduh biner gosom Maps (v1.30.1) untuk Linux
(`linux-amd64` — WSL2 adalah Linux x86_64).

## 4. Kredensial (sebelum start pertama)

Ikuti `docs/OPERATOR.md` bagian 9: isi `code/.env.waha`,
`code/.env.webhook`, `code/.env.studio`. WAHA_API_KEY dibuat fresh
untuk instalasi ini (jangan salin dari instalasi lain).

## 5. WAHA

WAHA jalan di dalam WSL2. Dua pilihan:

- **Clone + build** (disarankan, sama seperti Mac):
  `git clone https://github.com/PatriaAWijaya/WA-CRM.git ~/wacrm-work`,
  lalu `npm ci` + `npm run build` di dalamnya.
- **Salin `dist` dari VM Linux** — hanya bila arsitekturnya sama
  (x86_64) dan `node_modules` ikut disalin/dipasang ulang; biner
  native (better-sqlite3, sharp, canvas) harus cocok dengan WSL2.

`start-wsl.sh` memakai `~/wacrm-work` sebagai lokasi WAHA.

## 6. Nyalakan stack

```sh
cd ~/crm-studio/code
./start-wsl.sh            # suara JALAN (Asterisk terpasang via apt)
# atau, bila host tanpa Asterisk:
./start-wsl.sh --tanpa-suara
```

Skrip ini idempotent (boleh dijalankan ulang); semua log dalam WIB.
Dari Windows, buka Studio UI di http://localhost:3300 (WSL2 meneruskan
localhost ke Windows).

WAHA NOWEB butuh pairing QR **sekali** di instalasi pertama — sesi
tersimpan di dalam WSL2 (`~/.waha`). Jangan pairing nomor produksi
untuk uji stack; cukup pastikan stack naik dan melayani.

## 7. Hentikan stack

Hentikan proses per PID (lihat `ps aux | grep -E "studio_server|webhook_server|waha"`),
lalu `sudo pg_ctlcluster 16 main stop` bila Postgres tidak dipakai lagi.
Jangan `pkill -f` berpola (berisiko membunuh shell pemanggil sendiri).

## 8. Troubleshooting

- **`wsl --install` gagal / WSL tidak terpasang.** Pastikan jalan sebagai
  administrator (klik kanan PowerShell → Run as administrator), restart
  Windows bila diminta, lalu jalankan lagi. Bila tetap gagal, cek
  virtualisasi di BIOS (§1) dan fitur "Virtual Machine Platform".
- **Distro masih versi 1.** Dari PowerShell: `wsl --set-version Ubuntu 2`
  (butuh beberapa menit), lalu `wsl --list --verbose` untuk memastikan
  VERSION = 2. `start-wsl.sh` menolak WSL1 dengan pesan jelas.
- **`start-wsl.sh: bukan WSL`.** Skrip ini hanya jalan DI DALAM WSL2.
  Jalankan dari terminal Ubuntu, bukan dari PowerShell/cmd.
- **`localhost:3300` tidak bisa dibuka dari Windows.** Pastikan stack
  jalan di dalam WSL2 dulu (`curl http://127.0.0.1:3300/health` di dalam
  WSL2 harus menjawab). Bila WSL2 macet, restart dari PowerShell:
  `wsl --shutdown`, lalu nyalakan lagi. Firewall Windows jarang jadi
  sebab untuk localhost.
- **`apt-get` lambat / gagal.** Tunggu dan ulangi perintah yang sama
  persis; jangan buru-buru ganti mirror.
- **Postgres tidak mau start.** Di dalam WSL2: `pg_lsclusters` untuk
  melihat status cluster; `sudo pg_ctlcluster 16 main start` untuk
  pesan galatnya; cek sisa disk (`df -h`).
- **`install.sh` gagal soal `code/.env`.** Itu jalan pertama yang normal
  (§2): isi `CRM_DB_PASSWORD` di `~/crm-studio/code/.env`, lalu jalankan
  lagi. Jangan salin ulang paket dengan cara yang menimpa `.env` —
  skrip `.bat` tidak menimpa berkas kredensial.
- **WAHA build gagal.** Cek `node --version` (butuh 18+). Bila di bawah
  itu, pasang Node 22 LTS via NodeSource, lalu ulangi `npm ci` +
  `npm run build` di `~/wacrm-work`.
- **Paket disalin ke `/mnt/c`, stack lambat/gagal.** Pindah ke
  `~/crm-studio` di dalam WSL2 (lihat catatan penting di atas).
- **Bit `+x` hilang sesudah salin lewat Windows.** Di dalam WSL2:
  `chmod +x ~/crm-studio/install.sh ~/crm-studio/code/*.sh`.

## Status verifikasi

**Dirancang, belum terverifikasi (10 Des 2026).** Tidak ada mesin Windows
di lingkungan ini, jadi tidak ada satu pun langkah di atas yang sudah
diuji di Windows nyata. Yang dibutuhkan: mesin Windows 10/11 nyata atau
VM Windows dengan WSL2. Sampai uji itu ada, jangan klaim instalasi
Windows terverifikasi.
