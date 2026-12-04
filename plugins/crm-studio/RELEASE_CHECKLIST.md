# RELEASE_CHECKLIST — CRM Studio v0.6.0 (paket marketplace terpisah)

**Status: PUSH 4 Des 2026 (V12 — vonis Patria ~13:52 WIB + konfirmasi kedua ~14:09 WIB): tetap di repo PatriaAWijaya/Binder, section plugins/crm-studio/ + entri katalog marketplace/plugin-catalog/plugins/crm-studio/.**

## Siap (terverifikasi 4 Des 2026 — rakit ulang dari code/ saat ini)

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
- [x] Entri katalog Marketplace: `marketplace/plugin-catalog/plugins/crm-studio/plugin.json` — 1 app stdio (`~/.crm-studio/bin/crm-studio-mcp`, semua 36 tool) + skills `[]`; `bun run marketplace:build:plugins -- --check` lolos; 257 plugin di katalog

## Masih butuh (keputusan Patria — BUKAN dikerjakan sendiri)

- [x] **Target repo push: DIPUTUSKAN 30 Nov 2026 14:48 WIB — tetap di repo `PatriaAWijaya/Binder`, section `plugins/crm-studio/`** (vonis Patria; bukan repo terpisah).
- [x] **Vonis blocker katalog #4 (V12, DIPUTUSKAN 4 Des 2026 ~13:52 WIB):** format katalog dipenuhi — 1 app per plugin (stdio ke peluncur `~/.crm-studio/bin/crm-studio-mcp`, dibuat install.sh), skills `[]` sampai versi skill dipin, skill paket prosa saja (tanpa MCP/URL/perintah install). Build katalog lolos 4 Des 2026.
- [ ] Harga paket + perawatan (dokumen klien sengaja tanpa harga; lisensi tahunan dirancang terpisah di `docs/lisensi-mcp.md`, R19 — belum diimplementasikan di paket ini).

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
   instal 1 klik di host bersih BELUM dilakukan — `install.sh --check`
   di scratch adalah verifikasi yang dilakukan; instal penuh butuh
   Postgres + WAHA di host bersih.
