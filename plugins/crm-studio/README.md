# CRM Studio — plugin BINDER (paket marketplace terpisah)

Mesin **persistent follow-up** multi-channel sebagai plugin BINDER:
menarik database (Google Maps + sosial + impor CSV), mengelompokkannya
berdasarkan interest, lalu melakukan follow-up senatural mungkin via
**WhatsApp, Telegram, dan Messenger** (kartu channel + multi-akun juga
untuk DM Instagram, Threads, LinkedIn, TikTok) — semua respons dicatat dan
dijadikan bahan follow-up berikutnya, sampai closing — dikendalikan
dengan **1 klik** dari Studio UI.

## Isi paket

| Bagian | Isi |
|---|---|
| `mcp/` | 6 entry point MCP (satu per plugin) |
| `skills/` | 6 SKILL.md (prosa saja — patuh blocker katalog) |
| `studio/` | Studio UI 3 kolom (`studio_server.py`, stdlib, port 3300) |
| `code/` | Modul Python + skema SQL (biner gosom diunduh `install.sh` saat instal) |
| `docs/` | `OPERATOR.md` (runbook) + `KLIEN.md` (panduan klien) |
| `install.sh` | Instalasi 1 klik (idempotent; `--check` hanya periksa syarat) |

Enam plugin: `crm-scrape`, `crm-segment`, `crm-followup`,
`crm-channels`, `crm-memory`, `crm-dashboard` — total 36 tools MCP
(`crm-scrape` 20, `crm-segment` 3, `crm-followup` 3, `crm-channels` 4,
`crm-memory` 2, `crm-dashboard` 4).

## Studio UI — tiga kolom + layar baru (G1–G4)

- **KIRI — Database:** lead + filter (interest, tier, kategori, kota,
  asal grup, funnel) + **impor CSV** (tambah database sendiri).
- **TENGAH — Window chat:** thread lintas channel per lead.
- **KANAN — Menu campaign:** materi campaign + media yang akan
  disebarkan + panel pengiriman ala Broadcast ("Kontak Berhasil /
  Kontak Gagal", "Pesan terkirim", tombol "Mulai broadcast baru").
- **Layar baru:** Cari lead baru (job scrape + katalog flow + kesiapan
  kirim), Segmen (buat segmen dari dropdown), Enrichment (preset +
  pratinjau), Funnel (tiga tabel + Daftar Blokir), Pengaturan →
  Channel (7 kartu channel + multi-akun + caps per akun + rotasi),
  Onboarding 3 langkah, masuk dengan akun BINDER (tanpa token URL).

## Instalasi 1 klik

```bash
bash install.sh --check   # hanya periksa syarat (tanpa mengubah apa pun)
bash install.sh           # instal: cek syarat -> buat DB + skema -> salin berkas -> buat .env contoh
```

Syarat: Python 3.12+, Postgres 16 + pgvector 0.6.0, WAHA
v2026.10.1 (engine NOWEB), `pg_dump`/`pg_restore`. Sesudah instal,
isi kredensial di `code/.env*` (DB, WAHA, webhook, Studio) — lihat
`docs/OPERATOR.md` §9 untuk lokasinya. **Tidak ada kredensial di dalam
paket ini.**

Jalankan stack:

```bash
cd code
./start-crm-studio.sh    # Postgres -> WAHA -> webhook -> Studio
./status-crm-studio.sh
```

## Aturan kirim (mengikat)

- Batch pertama tiap campaign **wajib disetujui** pemilik; tanpa
  approval, Jalankan berjalan **dry-run**.
- Nomor baru: warm-up (hari 1–3: 5/hari; 4–7: 10; 8–14: 20; 15–30: 50;
  31+: 100/hari). Jam aktif 09:00–20:00 WIB. STOP/opt-out dihormati
  seketika. Kill switch (Berhenti) <60 detik.

## Lisensi komponen

- Kode CRM Studio: PolyForm Noncommercial 1.0.0 (mengikuti BINDER).
- gosom / google-maps-scraper: MIT.
- WAHA (fork WA-CRM): Apache-2.0 — dipakai sebagai gateway eksternal,
  bukan di-bundle.

## Batasan jujur

- Lolos/tidaknya katalog marketplace **belum terbukti** (menunggu vonis
  Patria atas blocker katalog #4) — lihat `plugin.json` > `notes`.
- Kirim nyata Telegram/Messenger butuh kredensial sendiri (tidak
  termasuk paket).
- Pengiriman media (gambar/dokumen) lewat WAHA masih backlog —
  runner mengirim teks saja.
- Server Chatwoot tidak termasuk (inbox terpadu = Postgres + Studio UI).
- Sinkronisasi live DeepBrain + provider Ollama live belum terverifikasi
  dari VM (draf memakai provider template).

## Versi

0.5.0 — 30 Nov 2026. Fase 1–5 selesai (uji beban 500 lead LOLOS
397,2 detik; 423 draf dry-run, 0 terkirim, 0 gagal).
