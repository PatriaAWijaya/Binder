# RELEASE_CHECKLIST — CRM Studio v0.7.1 (paket marketplace terpisah)

**Status: PUSH v0.7.1 SELESAI 5 Des 2026 ~07:45 WIB (vonis Patria ~07:17 WIB "Ya, push v0.7.1 sekarang"): komit remote 7f3d36d0fec4ef4dd4cd3ca1347d519a1d1f2c1e di PatriaAWijaya/Binder branch binder — manifest remote 0.7.1, tree SHA identik lokal vs remote, snapshot 0.7.1.json ada, tanpa rahasia. Deploy Mac TERVERIFIKASI: plugin 0.7.1, .env + .env.licence utuh mode 600, MCP probe initialize 0.7.1 + tools/list 36 + campaign_stats TUNTAS dari DB live. Stack VM sehat (Studio/webhook/WAHA, kanonik 71/11/164/2/71/71, 0 pesan terkirim).**

## Siap (terverifikasi 5 Des 2026 — rakit ulang dari code/ saat ini)

## Siap (terverifikasi 5 Des 2026 — rakit ulang dari code/ saat ini)

- [x] 6 plugin MCP (36 tools; `tools/list` per plugin terverifikasi)
- [x] 6 skill SKILL.md (prosa saja, patuh blocker katalog)
- [x] Studio UI 3 kolom (vonis Patria 30 Nov 2026 14:16 WIB) — semua
      halaman 200, impor CSV + media terverifikasi, kill switch ~2 detik
- [x] Hardening Fase 5: caps + warm-up, backup harian + verifikasi
      restore, monitoring + alert, auto-start (skrip + systemd)
- [x] Uji beban 500 lead LOLOS (397,2 dtk < 600; 423 draf, 0 terkirim)
- [x] Zero-error gate: `py_compile` semua modul + uji Fase 2/3/4/5 hijau
- [x] `install.sh` — `bash -n` OK + `--check` jalan
- [x] Paket BERSIH dari rahasia (terverifikasi `build_package.py`):
      nomor telepon nyata / nilai kredensial di `package/` = 0 hasil
      (nama variabel seperti `CRM_DB_PASSWORD` hanya muncul sebagai
      pembaca variabel, bukan nilai; string `.env` hanya sebagai lokasi
      berkas di docs). Dua temuan nyata diperbaiki saat perakitan:
      `draft_batch.py` (20 nomor lead pilot tersemat) DIKECUALIKAN dari
      paket, dan seed nomor WA pilot di `sql/004_fase5.sql` diganti blok
      komentar (operator mendaftarkan pengirim sendiri via `caps.py`).
      Tanpa `data/*`, `.env*`, `__pycache__`, `waha/`.
- [x] Biner gosom (70 MB) TIDAK ikut paket — GitHub API menolak blob
      sebesar itu (422, terverifikasi 30 Nov 2026); `install.sh`
      mengunduhnya dari rilis gosom v1.30.1 saat instal; uji paket
      menegaskan provisioning, bukan keberadaan biner.
- [x] `docs/OPERATOR.md` + `docs/KLIEN.md` lengkap
- [x] `plugin.json` (manifest v0.6.0) + `README.md` paket
- [x] B-5 rotasi akun operator + B-8 status funnel `tunda` (4 Des 2026, terverifikasi: test_fase4_scrape 25/25, test_tunda_b8 8/8)
- [x] Lisensi tahunan MCP (R19, L1–L3, v0.7.0): Ed25519 murni-Python (terverifikasi silang OpenSSL), gerbang MCP di `mcp_server.py` (serverInfo `crm-studio` 0.7.0), layar aktivasi + banner pengingat di Studio, cap tier (C 1 / B 5 / A 10 akun operator), jeda runner saat lisensi habis, tool penerbit `terbitkan_lisensi.py`. Kunci publik produksi tertanam di `lisensi.py`; kunci privat + kode universal TIDAK ADA di paket (terverifikasi: tidak ada berkas `.lisensi_*`/`.env.licence` dan tidak ada nilai kunci/kode di berkas paket mana pun). Harga final: A Rp1.500.000, B Rp1.000.000, C Rp600.000/thn.
- [x] Uji instal 1 klik di host bersih (4 Des 2026, cluster Postgres scratch port 5433 + HOME scratch, instal penuh `install.sh` exit 0): DB kosong (leads 0, segments 0, vector 1), migrasi 002–009, gosom terunduh, peluncur `~/.crm-studio/bin/crm-studio-mcp` jalan (initialize `crm-studio` 0.7.0, tools/list 36, tools/call tanpa lisensi ditolak pesan bahasa biasa, dengan lisensi uji jalan). WAHA scratch TIDAK dijalankan — install.sh tidak memprovision WAHA (langkah Studio terpisah via start-crm-studio.sh).
- [x] Entri katalog Marketplace: `marketplace/plugin-catalog/plugins/crm-studio/plugin.json` — 1 app stdio (`~/.crm-studio/bin/crm-studio-mcp`, semua 36 tool) + skills `[]`; `bun run marketplace:build:plugins -- --check` lolos; 257 plugin di katalog

## Masih butuh (keputusan Patria — BUKAN dikerjakan sendiri)

- [x] **Target repo push: DIPUTUSKAN 30 Nov 2026 14:48 WIB — tetap di repo `PatriaAWijaya/Binder`, section `plugins/crm-studio/`** (vonis Patria; bukan repo terpisah).
- [x] **Vonis blocker katalog #4 (V12, DIPUTUSKAN 4 Des 2026 ~13:52 WIB):** format katalog dipenuhi — 1 app per plugin (stdio ke peluncur `~/.crm-studio/bin/crm-studio-mcp`, dibuat install.sh), skills `[]` sampai versi skill dipin, skill paket prosa saja (tanpa MCP/URL/perintah install). Build katalog lolos 4 Des 2026.
- [x] Harga paket + perawatan (dokumen klien sengaja tanpa harga; lisensi tahunan dirancang terpisah di `docs/lisensi-mcp.md`, R19 — belum diimplementasikan di paket ini).
- [x] **Lisensi tahunan (R19) DIIMPLEMENTASIKAN v0.7.0 (4 Des 2026):** harga final A Rp1.500.000 / B Rp1.000.000 / C Rp600.000 per tahun; trial gratis TIDAK ADA; kedaluwarsa → tool diblokir, dashboard tetap bisa dibaca; perpanjangan dari tanggal habis lama (sebelum habis) / tanggal aktivasi (sesudah habis), tanpa prorata naik tier; pindah instalasi bebas selama masih berlaku; pembayaran fase 1 manual (transfer) — detail rekening KONFIGURABEL, menunggu diisi Patria (`REKENING_PEMBAYARAN` di `lisensi.py`).

## Batasan yang dicatat jujur (bukan blocker rilis paket)

- Kirim nyata Telegram/Messenger butuh kredensial dari pemilik
  (token bot / Page access token) — tidak termasuk paket.
- Pengiriman media (gambar/dokumen) lewat WAHA: backlog.
- Boot-trigger systemd lewat restart VM sungguhan: belum diverifikasi.
- Sinkronisasi live DeepBrain + provider Ollama live: belum terverifikasi.

## Langkah push (sesudah kedua vonis di atas ada)

1. Target push DIPUTUSKAN 30 Nov 2026 14:48 WIB: tetap di repo
   `PatriaAWijaya/Binder`, section `plugins/crm-studio/` (bukan repo
   terpisah) — selesai 30 Nov 2026.
2. Salin isi `package/` ke `plugins/crm-studio/` (bukan folder
   `package/` itu sendiri) — selesai 30 Nov 2026.
3. Commit + push (pola `push_rebased.py` bila perlu) — selesai
   30 Nov 2026.
4. Daftarkan di katalog marketplace BINDER; uji instal 1 klik dari
   Marketplace di host bersih — SELESAI 4 Des 2026 (V12): entri katalog
   `marketplace/plugin-catalog/plugins/crm-studio/plugin.json` (1 app
   stdio + skills `[]`) + `crm-studio` di `order` catalog.json; build
   katalog lolos (`--check` + build, 257 plugin); output generated
   (renderer/worker/mobile/snapshot) memuat CRM Studio v0.6.0. Uji
   instal 1 klik di host bersih SELESAI v0.7.0 (4 Des 2026): instal
   penuh di cluster Postgres scratch + HOME scratch (exit 0, DB kosong,
   peluncur + MCP + gerbang lisensi terverifikasi); WAHA scratch tidak
   dijalankan (di luar cakupan install.sh).
