# OPERATOR.md — Binder CRM Studio

**Untuk operator yang menjalankan CRM Studio (bukan untuk klien akhir —
panduan klien ada di `KLIEN.md`). Semua waktu WIB (UTC+7). Nilai kredensial
tidak pernah ditulis di dokumen ini — hanya lokasinya.**

## 1. Arsitektur singkat

| Komponen | Teknologi | Port / lokasi |
|---|---|---|
| Database (sumber kebenaran tunggal, R13) | Postgres 16 + pgvector 0.6.0, DB `crm_studio` | 5432 (localhost) |
| Gateway WhatsApp | WAHA v2026.10.1, engine NOWEB | 3000, sesi `crm-pilot` |
| Webhook masuk (WA/Telegram/Messenger) | `code/webhook_server.py` (stdlib) | 127.0.0.1:3200 |
| Studio UI (workspace 3 kolom) | `code/studio_server.py` (stdlib) | 3300, bind 0.0.0.0 |
| Scraper Maps | gosom v1.30.1 (diunduh `install.sh` dari rilis GitHub ke `code/bin/`) | CLI |
| Monitor + backup | `code/monitor.py`, `code/backup.py` | timer systemd |

Enam plugin (tiap plugin = MCP server + skill + UI Studio): `crm-scrape`,
`crm-segment`, `crm-followup`, `crm-channels`, `crm-memory`,
`crm-dashboard`. MCP: `code/mcp_server.py` (36 tools, `--plugin` filter;
`crm-scrape` sendiri 20 tool: job scrape, enrichment, flow, metering,
laporan mutu sumber). Registri akun bersama: tabel `akun_operator`
(6 channel + Telegram) dipakai sisi kirim (`channels.py`) dan sisi
scrape (job scrape mencatat `akun_operator_id`).

## 2. Studio UI — workspace 3 kolom (vonis Patria 30 Nov 2026 14:16 WIB)

Buka `http://100.113.90.101:3300` (Tailscale) atau `http://127.0.0.1:3300`
di VM. **Token di URL sudah dihapus (G3):** masuk lewat `/masuk`
(nama akun BINDER + kode akses yang diterbitkan BINDER saat Studio
dihubungkan); sesi cookie HttpOnly 30 hari. Koneksi loopback
(127.0.0.1/::1) tetap diizinkan tanpa login. Tidak satu pun tautan
Studio lagi membawa `token=`.

- **Strip atas — Ringkasan funnel:** jumlah Cold / Warm / Hot / Blokir +
  lead yang sudah dihubungi + yang kembali ke Cold dengan flag atensi.
- **KIRI — Database:** daftar lead (50 pertama, urut skor) + filter:
  cari nama/telepon, interest (tag `minat`: jenis usaha, tier, kata kunci),
  tier (unggulan/baik/berkembang), kategori, kota, asal grup/sumber,
  funnel. Klik lead → thread-nya tampil di kolom tengah.
- **KIRI bawah — Tambah database sendiri (impor CSV):** unggah berkas CSV
  (maks 5 MB) + nama sumber. Kolom yang dikenali: nama, telepon, email,
  website, kota, alamat, kategori, rating, ulasan, latitude, longitude,
  minat. Baris tanpa telepon dilewati; duplikat (telepon + sumber) tidak
  diimpor ulang; lead baru masuk stage Cold. Sesudah impor, halaman
  menampilkan ringkasan (total baris, baru, ganda, tanpa telepon, catatan).
  Berkas unggahan tersimpan di `code/data/uploads/`.
- **TENGAH — Window chat:** thread lintas channel lead terpilih
  (gelembung keluar = pesan kita, masuk = balasan lead; label
  "Pesan terkirim" untuk yang sudah terkirim). Bila belum ada lead
  terpilih, tampilkan balasan masuk terbaru. **Tidak ada kirim manual
  dari chat** — follow-up tetap lewat campaign (kolom kanan), supaya
  guard R4 + approval batch tetap berlaku.
- **KANAN — Menu campaign:** pilih campaign; **Materi campaign**
  (form Arahan Campaign + status approval batch pertama, khusus
  campaign pilot); **Media yang akan disebarkan** (unggah gambar/video/
  dokumen maks 10 MB per berkas, daftar + unduh + hapus — tersimpan di
  `code/data/media/<campaign_id>/`, tercatat di tabel `campaign_media`).
  Catatan jujur: runner saat ini mengirim **teks saja** — pengiriman
  media lewat WAHA masih backlog, bukan diklaim sudah jalan.
- **KANAN bawah — Panel pengiriman (ala Broadcast WA Web):** status
  ("Pengiriman Pesan selesai / berjalan / belum dimulai"), jumlah
  "Kontak Berhasil / Kontak Gagal" (per kontak, dari pesan keluar
  terakhir tiap lead), daftar per kontak ("Pesan terkirim" + jam, atau
  "Gagal"), tombol **"Mulai broadcast baru"** (= Jalankan) dan
  **Berhenti** (kill switch).
- **Bawah halaman — Kinerja campaign + CTA:** terkirim/dibalas/Warm/Hot
  per campaign + CTA yang paling mengubah stage.
- Rute lama tetap ada: `/campaigns`, `/campaigns/<id>` (detail + log
  runner), `/leads/<id>` (timeline lengkap), `/inbox`, `/peta`
  (sebaran lead berkoordinat, SVG), `/monitor`, `/api/export?scope=...`
  (CSV: cold/warm/hot/blokir/semua/segment:Nama).
- **Layar baru (G2–G4):** `/cari-lead` (katalog flow scrape + formulir
  Maps/Threads/TikTok + kartu "Segera hadir" per sumber + kolom
  Biaya/kontak + kartu Kesiapan kirim + blok mutu sumber; job scrape
  bisa dijeda/dilanjut/dibatalkan; hasil staging dicentang lalu Simpan
  ke database), `/segmen` + `/segmen/<id>` (kartu per segmen + Buat
  segmen dari dropdown + Buat campaign dari segmen ini), `/enrichment`
  (preset "Resto lengkap"/"Hemat" + pratinjau 5 lead sebelum diterapkan),
  `/funnel` (strip ringkasan + konversi Cold→Warm/Warm→Hot + tiga tabel
  Cold/Warm/Hot + Daftar Blokir dengan Hubungi lagi nomor baru),
  `/campaigns/<id>/draf` (Buat draf + edit per draf; approval batch
  pertama kini generik untuk SEMUA campaign, bukan hanya pilot),
  `/pengaturan` (7 kartu channel dengan status live + multi-akun:
  tautkan/putuskan akun, satu default per channel, caps per akun;
  kartu DM Instagram "Segera hadir"; LinkedIn/TikTok penautan +
  pengiriman manual dulu), `/onboarding` (3 langkah: sambungkan
  WhatsApp → usahamu apa + tujuan + alat ekspor → lead pertama),
  `/masuk` (login akun BINDER, lihat atas). Halaman Lead punya tombol
  **Perbarui ringkasan** (memori) + status DeepBrain satu baris bahasa
  biasa. **Balas manual di inbox BELUM ada** (menunggu vonis V4) —
  Inbox hanya menampilkan catatan itu.

## 3. Start / stop / status (sesudah VM restart)

```bash
cd ~/workspace/binder-crm-studio/code
./start-crm-studio.sh    # idempotent: Postgres -> DB/migrasi -> WAHA -> pulihkan sesi -> webhook -> Studio
./status-crm-studio.sh   # cek keempat layanan + sesi WAHA
./stop-crm-studio.sh     # hentikan semuanya (menunggu port benar-benar tutup)
```

- Unit systemd terpasang + enabled: `crm-studio.service` (start saat
  boot), `crm-studio-backup.timer` (harian 03:00 WIB),
  `crm-studio-monitor.timer` (tiap 5 menit). **Catatan jujur:** `/etc`
  pernah kehilangan isi saat restart VM — unit bisa ikut hilang.
  **Skrip di workspace adalah sumber kebenaran**; bila unit hilang,
  jalankan `start-crm-studio.sh` manual, lalu pasang ulang unit dari
  skrip (lihat `fase5-design.md` §5.2). **Boot-trigger lewat restart VM
  sungguhan BELUM diverifikasi** (butuh restart).
- Simulasi restart penuh TERBUKTI 30 Nov 2026 14:08–14:13 WIB: semua
  layanan mati termasuk cluster Postgres → `start-crm-studio.sh`
  exit 0 → keempatnya sehat + sesi `crm-pilot` kembali WORKING tanpa
  scan ulang.

### Tiga fakta WAHA yang ditemukan saat pengujian (penting)

1. WAHA membaca kunci API dari env `WAHA_API_KEY` — tanpa env, WAHA
   auto-generate kredensial acak dan kunci di `code/.env.waha` ditolak
   401. Start script WAJIB mengekspornya.
2. Engine dipilih via env `WHATSAPP_DEFAULT_ENGINE` (default WEBJS) —
   BUKAN payload create. WEBJS gagal di VM (tidak ada Chrome);
   **NOWEB satu-satunya engine yang jalan.**
3. Registry sesi WAHA hanya di memori — restart server mengosongkannya
   walau kredensial tersimpan di disk. Sesi harus dibuat ulang
   (CREATE + daftarkan webhook + START) dan kredensial lama dipakai
   lagi tanpa scan ulang. Skrip: `code/pulihkan_sesi_waha.py`
   (WORKING → no-op; SCAN_QR_CODE → exit 2, butuh Patria scan).

### Jangan bunuh proses dengan `pkill -f`

`pkill -f "node dist/main"` ikut mematikan shell exec pemanggil karena
cmdline shell mengandung pola itu (terjadi dua kali, 30 Nov 2026).
**Bunuh berdasarkan PID** (dari `ss -ltnp` atau pid file), bukan pola
`pkill -f`.

## 4. Pengirim + warm-up + caps

Jadwal warm-up sejak `pengirim.mulai` (hari 1–3: 5/hari; 4–7: 10;
8–14: 20; 15–30: 50; 31+: `cap_maks`, default 100/hari). Cap per
pengirim per channel, batas hari WIB. **Sejak G3, caps berlaku PER AKUN
(`akun_operator`), bukan per channel** — tiap akun punya jadwal warm-up
dan cap hariannya sendiri; rotasi otomatis memakai akun dengan beban
paling ringan dan melewati akun yang cap/putus/terbatas; pengirim per
campaign dipilih dari dropdown (default = akun default channel itu);
pemakaian per akun tampil di `/pengaturan`. Guard channel lama
(`caps.boleh_kirim`, tabel `pengirim`) dipertahankan untuk kompatibilitas
dan uji Fase 5.

```bash
python3 code/caps.py --channel whatsapp            # cek terpakai/cap hari ini
python3 code/caps.py --channel whatsapp --daftarkan 628000000001 --mulai 2026-11-30
```

- Tanpa baris `pengirim` untuk channel itu → cap default 100 (dicatat,
  bukan diblokir). Daftarkan nomor baru SEBELUM dipakai kirim.
- Guard cap disambungkan ke `channels._cek_guard` (sesudah cek batas
  harian campaign). **Dry-run TIDAK melewati guard** (dan tidak
  menghitung pemakaian cap).
- Cap pengirim (5/hari di hari pertama nomor baru) TERBUKTI menolak
  kirim ke-6 di DB scratch (uji Fase 5).

## 5. Backup + restore

```bash
python3 code/backup.py                  # pg_dump custom + sha256 (data/backups/)
python3 code/backup.py --verify-restore # + restore ke DB scratch + bandingkan hitungan
```

- Retensi 7 hari (otomatis dihapus tiap run). Verifikasi tiap run:
  `pg_restore -l` (>0 entri) + (dengan `--verify-restore`) hitungan
  leads/messages/lead_stages restore == nyata.
- **Dua hal yang terbukti saat pengujian:** role `crm_studio` TIDAK
  punya hak CREATEDB (buat/drop DB scratch harus sebagai superuser
  postgres via `su postgres`); restore gagal bila ekstensi `vector`
  belum ada di DB scratch (buat dulu `CREATE EXTENSION vector`).
  Satu error yang diketahui tidak berbahaya: `COMMENT ON EXTENSION
  vector` (hanya pemilik ekstensi boleh) — ditoleransi bila itu
  satu-satunya error.
- Restore manual (bencana): `pg_restore -h 127.0.0.1 -U crm_studio -d
  crm_studio --no-owner --no-privileges <dump>` sesudah
  `CREATE DATABASE` + `CREATE EXTENSION vector`. Bila DB hilang total:
  jalankan dulu `code/recover_db.py` (idempotent — membangun skema +
  impor ulang dari `code/data/import.sql`), lalu restore dump terbaru.
- **`.env*` TIDAK ikut di-backup** — simpan salinannya terpisah.

## 6. Monitor + alert

```bash
python3 code/monitor.py --check   # sekali jalan; tulis data/monitor-status.json + alerts.jsonl
systemctl list-timers | grep crm-studio-monitor   # timer tiap 5 menit
```

Komponen yang dicek: Postgres, sesi WAHA, webhook (3200), Studio
(3300), kesegaran backup (<36 jam), pemakaian caps, ruang disk.
Alert hanya saat transisi ok→fail (dan satu baris PEMULIHAN saat
pulih). Lihat alert terbaru di Studio → menu Monitor, atau
`code/data/alerts.jsonl`. Bila sesi WAHA disconnect (alert
`waha_sesi`), jalankan `code/pulihkan_sesi_waha.py`; bila keluar
SCAN_QR_CODE, minta Patria scan QR baru.

## 7. Kill switch + aturan kirim

- **Berhenti** di Studio (kolom kanan campaign atau halaman detail) =
  kill switch R9: status campaign → `berhenti` + file stop +
  SIGTERM ke runner. **Terbukti ~2 detik** (uji Fase 4 + uji ulang
  sesudah rombak UI 3 kolom).
- Kirim nyata TERKUNCI di belakang approval batch pertama
  (`aturan.batch_disetujui`); tanpa approval, Jalankan berjalan
  **dry-run** dan menuliskannya jelas. Jangan pernah melewati kunci ini.
- Jam aktif 09:00–20:00 WIB; jeda antar pesan 120 detik (dipecah
  potongan 5 detik supaya kill switch tidak telat); larangan pesan
  identik beruntun; STOP/opt-out dihormati seketika (lead → Blokir).
- **18 pesan batch pertama tetap TIDAK dikirim** kecuali Patria
  memerintahkan lain (2 dari 20 sudah terkirim 30 Nov 2026 13:18–13:19).

## 8. Pemulihan bencana (ringkas)

1. VM restart → jalankan `./start-crm-studio.sh`; cek `./status-crm-studio.sh`.
2. Postgres hilang → `apt install postgresql-16 postgresql-16-pgvector`
   → `code/recover_db.py` → migrasi 002/003/004/005 → restore dump
   terbaru bila ada.
3. WAHA mati / sesi hilang → nyalakan server → `code/pulihkan_sesi_waha.py`.
4. Webhook/Studio mati → start script menyalakannya ulang (token Studio
   dibaca dari `code/.env.studio`).
5. Bila ragu, baca log: `code/data/studio.log`, `code/data/webhook.log`,
   `code/data/waha.log`, `code/data/studio-runner-*.log`.

## 9. Lokasi token + kredensial (LOKASI SAJA — nilai tidak pernah ditulis)

- `code/.env` — password DB role `crm_studio` (mode 600)
- `code/.env.waha` — kunci API WAHA (mode 600; dibaca start script sebagai `WAHA_API_KEY`)
- `code/.env.webhook` — kunci HMAC webhook WAHA (mode 600)
- `code/.env.studio` — token auth Studio UI (mode 600; dibuat otomatis bila belum ada)
- `code/.env.telegram` — token bot Telegram (**BELUM ADA sebagai berkas;
  kirim Telegram saat ini lewat surrogate konektor `custom.telegram`
  (@mybinder_bot) bila berkas tidak ada — gate kirim + balasan nyata
  lolos 30 Nov 2026 14:55 WIB**; bila Patria memasang bot khusus CRM,
  simpan tokennya di sini sebagai `TELEGRAM_BOT_TOKEN`)
- `code/.env.messenger` — Page access token Messenger (**BELUM ADA** — butuh Meta App + Page + `pages_messaging` dari Patria)

## 10. Lisensi tahunan (R19)

- Mekanisme: `code/lisensi.py` (verifikasi tanda tangan Ed25519 offline,
  stdlib saja); kunci publik tertanam di modul; kode tersimpan di
  `code/.env.licence` mode 600. Desain lengkap: `docs/lisensi-mcp.md`.
- Lisensi + harga: Lisensi Basic Rp 600.000 (1 akun), Lisensi Business
  Rp 1.000.000 (5 akun), Lisensi Premium Rp 1.500.000 (10 akun).
  Kode universal khusus Patria (tampil sebagai Lisensi Premium,
  10 akun per channel, tanpa kedaluwarsa).
- Gerbang Studio: tanpa lisensi, semua halaman menampilkan layar
  Aktivasi Lisensi (`/lisensi` — pilih lisensi, transfer, tempel kode,
  atau "Saya sudah bayar" + nomor referensi; permintaan bayar tercatat
  di `code/data/permintaan_lisensi.json`). Kedaluwarsa: dashboard tetap
  bisa dibaca + banner; tool kirim dijeda (runner mengembalikan
  `dijeda-lisensi`, campaign jadi `berhenti`). Pengingat tampil sejak
  H-30.
- Cap tier: `channels.tautkan_akun` menolak akun baru melebihi batas
  tier; kartu channel menyembunyikan form tautkan bila cap penuh.
  Owner (akun BINDER Patria) lolos tanpa lisensi.
- Menerbitkan kode (HANYA di mesin Patria — kunci privat tidak pernah
  masuk VM/repo/paket):

  ```bash
  python3 code/terbitkan_lisensi.py --tier B --client klien-xyz --kunci ~/.lisensi_kunci_privat
  ```

  Kirim kode yang tercetak ke klien (WA/email). Perpanjangan:
  `--perpanjang-dari CRM-B-...` (masa baru dihitung dari tanggal habis
  lama bila diperpanjang sebelum habis, bila sudah habis dari hari
  ini; tanpa prorata saat naik tier). Kode universal:
  `--universal --client patria-owner`.
- Pencabutan: tambah nonce kode ke `code/lisensi_blocklist.py`
  (`NONCE_DICABUT`) + bangun ulang paket supaya daftar blokir baru
  ikut terkirim.
- Uji: `code/test_lisensi.py` (modul + guard MCP) dan
  `code/test_lisensi_ui.py` (layar aktivasi + gerbang + cap + jeda
  runner) — keduanya atas DB scratch `crm_studio_test`.

## 11. Troubleshooting

| Gejala | Cek dulu | Perintah |
|---|---|---|
| Studio 401 | sesi login habis / akses remote tanpa login | buka `/masuk` dan masuk dengan akun BINDER (token URL sudah tidak dipakai) |
| WAHA 401 | env `WAHA_API_KEY` terset saat start? | cek `code/start-crm-studio.sh` mengekspornya |
| Sesi WAHA FAILED / SCAN_QR_CODE | `pulihkan_sesi_waha.py` | exit 2 = butuh Patria scan QR |
| Runner zombie (PID masih "ada") | server me-reap via `SIGCHLD SIG_IGN` | restart Studio bila perlu |
| Backup gagal | ruang disk + role | `pg_dump` manual; `su postgres` untuk buat DB scratch |
| Uji gagal log kosong | /tmp penuh? | `df -h /tmp` (tmpfs 512M) — bersihkan, jangan simpan kerja di /tmp |
| `psql -v` / `:'var'` error syntax | pola ini TIDAK jalan di psql 16.15 VM ini | alirkan SQL lewat stdin / baca dari file |

## 12. Batasan jujur (jangan diklaim sudah jalan)

- Kirim nyata Telegram/Messenger: menunggu kredensial (lihat §9).
- Server Chatwoot TIDAK BISA jalan di VM (butuh Rails + Redis + Sidekiq /
  Docker); inbox terpadu = Postgres + Studio UI.
- Sinkronisasi live DeepBrain BELUM terverifikasi (hanya ekspor file JSONL).
- Provider Ollama live BELUM terverifikasi dari VM (draf live memakai
  provider template).
- Pengiriman media (gambar/dokumen) lewat WAHA: backlog.
- Boot-trigger systemd lewat restart VM sungguhan: BELUM diverifikasi.
- Uji beban 500 lead (diulang 4 Des 2026, Fase 5): **LOLOS 436,8 detik**
  (ambang 600) — siapkan DB 0,9 dtk; impor 77,4 dtk (423 baru, 25 ganda,
  52 tanpa telepon dari 500 baris J3); segmentasi 126,8 dtk; runner
  dry-run 230,7 dtk; inbox+ekspor 0,2 dtk; 423 draf, 0 terkirim, 0 gagal.
  Log: `code/data/loadtest-500-2026-12-04-1318.json`. (30 Nov 2026:
  397,2 detik.) **Bug yang ditemukan + diperbaiki saat pengulangan ini:**
  `loadtest_500.py` hanya menerapkan migrasi 001–004 sehingga runner
  G3 gagal (`campaigns.akun_operator_id` dari 006 tidak ada) — skema
  scratch kini 001–007. Bottleneck tetap runner dry-run + segmentasi
  (keduanya per-baris DB round-trip); bukan blocker (campaign nyata
  dibatasi cap 100/hari).
