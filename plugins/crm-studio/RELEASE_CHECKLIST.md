# RELEASE_CHECKLIST — CRM Studio v0.5.0 (paket marketplace terpisah)

**Status: PUSH 30 Nov 2026 — target DIPUTUSKAN Patria 14:48 WIB: tetap di repo PatriaAWijaya/Binder, section plugins/crm-studio/ (bukan repo terpisah).**

## Siap (terverifikasi 30 Nov 2026)

- [x] 6 plugin MCP (20 tools; `tools/list` per plugin terverifikasi)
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
- [x] `plugin.json` (manifest v0.5.0) + `README.md` paket

## Masih butuh (keputusan Patria — BUKAN dikerjakan sendiri)

- [x] **Target repo push: DIPUTUSKAN 30 Nov 2026 14:48 WIB — tetap di repo `PatriaAWijaya/Binder`, section `plugins/crm-studio/`** (vonis Patria; bukan repo terpisah).
- [ ] **Vonis blocker katalog #4** (chat BINDER): build katalog menolak
      SKILL.md berisi MCP/URL/perintah install; label `source` salah
      untuk konten upstream; jalur pack hanya terima provider
      openai/anthropic/cursor. Paket disiapkan sampai "siap push",
      tetapi **lolos/tidaknya katalog BELUM bisa dibuktikan** sebelum
      vonis ini.
- [ ] Harga paket + perawatan (dokumen klien sengaja tanpa harga).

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
   Marketplace di host bersih — BELUM: butuh vonis blocker katalog #4
   + pekerjaan format (katalog plugin hanya terima 1 app per plugin
   dan skill yang sudah terbit; CRM Studio punya 6 app + 6 skill
   yang belum terbit).
