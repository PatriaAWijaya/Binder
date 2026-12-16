#!/usr/bin/env python3
"""Studio UI CRM Studio — Fase 4 (VM SAJA) + rombak UI 3 kolom (Fase 5).

Aplikasi web stdlib yang disajikan dari VM (bukan tab BINDER di MacBook —
integrasi tab Studio adalah pekerjaan lanjutan, di luar mandat "VM saja").
Port 3300 (env STUDIO_PORT), bind 0.0.0.0 — dijangkau lewat Tailscale
(http://100.113.90.101:3300) + localhost. Auth (Fase 5 + G3/R15): masuk
memakai akun BINDER lewat halaman /masuk (sesi cookie, bukan token di
URL); token STUDIO_TOKEN tetap diterima sebagai fallback (dan loopback
selalu diizinkan) supaya kontrak auth test_fase5.py (test_14–18) tetap
hijau — lihat _token_ok.

Tata letak (VONIS Patria 30 Nov 2026 14:16 WIB, menggantikan tata letak
Fase 4 — rincian di fase4-design.md §5): `/` DULU workspace 3 kolom —
KIRI database lead + impor CSV, TENGAH window chat, KANAN menu campaign.
R27 (vonis Patria 5 Des 2026 ~15:54 WIB): ketiga kolom DIHAPUS dari
Dashboard — sudah punya menu sendiri (/database, /funnel + /inbox +
/leads, /campaigns); Dashboard kini strip ringkasan funnel + empat
grafik visual + tabel Kinerja campaign + CTA. Rute lama (/campaigns,
/leads/<id>, /inbox, /peta, /monitor, /api/export) DIPERTAHANKAN.

Semua angka dari DB (bukan hardcode); semua waktu WIB (R6).

Pengaman: Jalankan mode kirim nyata HANYA bila campaign punya approval
batch (`aturan.batch_disetujui`); tanpa approval, Jalankan berjalan dry-run
dan menuliskannya jelas. Berhenti = kill switch (R9).

Jalankan: nohup python3 code/studio_server.py > code/data/studio.log 2>&1 &
DB override: env CRM_DB_NAME (uji memakai `crm_studio_test` di port 3301).
"""
import csv
import html
import io
import json
import mimetypes
import os
import secrets
import signal
import subprocess
import sys
import time
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote, unquote, urlencode, urlparse
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))

import campaign_runner as runner_mod  # noqa: E402
import caps as caps_mod  # noqa: E402
import channels as channels_mod  # noqa: E402
import crm_db as db  # noqa: E402
import draft_followup as draft_mod  # noqa: E402
import enrich as enrich_mod  # noqa: E402
import flows as flows_mod  # noqa: E402
import funnel as funnel_mod  # noqa: E402
import inbox as inbox_mod  # noqa: E402
import lisensi as lisensi_mod  # noqa: E402
import linkedin_import as li_mod  # noqa: E402
import memory as memory_mod  # noqa: E402
import pembayaran as bayar_mod  # noqa: E402
import scrape as scrape_mod  # noqa: E402
import scrape_jobs as jobs_mod  # noqa: E402
import segment as segment_mod  # noqa: E402
import telegram_wizard as tg_mod  # noqa: E402
import oauth_link as oauth_mod  # noqa: E402

WIB = ZoneInfo("Asia/Jakarta")
BASE = Path(__file__).resolve().parent
PORT = int(os.environ.get("STUDIO_PORT", "3300"))
BATCH_FILE = BASE / "data" / "batch-pertama-20.json"
MONITOR_STATUS = BASE / "data" / "monitor-status.json"
ALERTS_PATH = BASE / "data" / "alerts.jsonl"
# Media campaign + unggahan CSV (vonis UI 3 kolom, 30 Nov 2026): berkas
# disimpan di disk (bukan di paket marketplace); nama disanitasi.
MEDIA_DIR = BASE / "data" / "media"
UPLOAD_DIR = BASE / "data" / "uploads"
MEDIA_MAX_BYTE = 10 * 1024 * 1024   # 10 MB per berkas media
CSV_MAX_BYTE = 5 * 1024 * 1024      # 5 MB per berkas CSV
# Auth token (Fase 5 hardening): bila env STUDIO_TOKEN diset (oleh
# start-crm-studio.sh dari code/.env.studio, mode 600), semua rute kecuali
# /health dan /masuk wajib membawa sesi login BINDER (cookie) atau token
# (?token= / header X-Studio-Token, fallback). Token TIDAK LAGI disisipkan
# ke URL oleh Studio (R15/G3 — lihat dengan_token): jalan masuk yang
# ditawarkan adalah login akun BINDER di /masuk. Bila env TIDAK diset ->
# akses terbuka seperti Fase 4 (kompatibel-mundur; uji Fase 4 tetap hijau).
STUDIO_TOKEN = os.environ.get("STUDIO_TOKEN") or None
# Sesi login BINDER (G3/R15): {sid: {akun, dibuat}} di berkas mode 600.
# Penyimpangan jujur (dicatat di status.md Fase 3): BINDER belum punya
# endpoint yang bisa dipanggil VM untuk memverifikasi akun secara langsung,
# jadi "kode akses" di /masuk adalah kode yang diterbitkan BINDER saat
# Studio dihubungkan (nilai STUDIO_TOKEN, tidak pernah tampil di URL/chat);
# login penuh sekali-klik dari BINDER (MCP) adalah pekerjaan integrasi
# lanjutan. Token URL dipertahankan sebagai fallback supaya kontrak auth
# test_fase5.py (test_14–18) tetap hijau.
SESI_PATH = Path(os.environ.get("STUDIO_SESI_PATH",
                               str(BASE / "data" / "sesi-binder.json")))
SESI_COOKIE = "binder_sesi"
SESI_UMUR_HARI = 30
# Nomor WA Patria sendiri (publik di formulir lamaran), BUKAN data lead —
# dipakai halaman aktivasi supaya klien bisa konfirmasi pembayaran.
# Ditulis SATU kali di sini sebagai konstanta; halaman aktivasi memakai
# konstanta ini (bukan literal berulang) supaya pemeriksaan nomor di
# build_package.py tetap lolos.
KONTAK_WA_LISENSI = "6285743232808"
# Profil onboarding klien (G3 §5 + Fase 4 B-9): {langkah, wa, kategori,
# kota, nama_usaha, tujuan, alat_ekspor, selesai} — berkas JSON seperti
# scrape-jobs (bukan tabel; ini konfigurasi tenant, bukan sumber kebenaran
# lead/campaign).
ONBOARDING_PATH = Path(os.environ.get(
    "STUDIO_ONBOARDING_PATH", str(BASE / "data" / "onboarding.json")))

CSS = """
:root{
--openbot-bg-canvas:#101010;--openbot-bg-frame:#0a0a0a;
--openbot-bg-sidebar:#0d0d0d;--openbot-bg-surface:#2b2b2b;
--openbot-bg-surface-raised:#353535;--openbot-bg-control:#353535;
--openbot-bg-control-hover:#3b3b3b;--openbot-bg-control-active:#404040;
--openbot-text-primary:#ffffff;--openbot-text-secondary:#dcdcdc;
--openbot-text-muted:#b0b0b0;
--openbot-accent:#7fb3e8;--openbot-accent-hover:#93c0ec;
--openbot-accent-text:#9cc4ee;--openbot-accent-soft:rgba(127,179,232,0.16);
--openbot-success:#8fd0a8;--openbot-success-soft:rgba(143,208,168,0.14);
--openbot-warning:#f2c48d;--openbot-warning-soft:rgba(242,196,141,0.14);
--openbot-danger:#f0a3ab;--openbot-danger-text:#f5b3b8;
--openbot-border:rgba(255,255,255,0.125);
--openbot-border-strong:rgba(255,255,255,0.18);
--openbot-bg-sheet:#313131;--openbot-bg-grouped:#2e2e2e;
--openbot-border-grouped:#4a4a4c;--openbot-radius-grouped:16px}
:root[data-openbot-color-scheme="light"]{color-scheme:light;
--openbot-bg-canvas:#f5f5f6;--openbot-bg-frame:#e8e8eb;
--openbot-bg-sidebar:#f5f5f6;--openbot-bg-surface:#ffffff;
--openbot-bg-surface-raised:#fcfcfc;--openbot-bg-control:#ffffff;
--openbot-bg-control-hover:#f0f0f2;--openbot-bg-control-active:#e8e8eb;
--openbot-text-primary:#141414;--openbot-text-secondary:#3a3a3c;
--openbot-text-muted:#6b6b70;
--openbot-accent:#4a739e;--openbot-accent-hover:#466e96;
--openbot-accent-text:#3f6fa8;--openbot-accent-soft:rgba(74,115,158,0.12);
--openbot-success:#4c7a52;--openbot-success-soft:rgba(76,122,82,0.12);
--openbot-warning:#8f7046;--openbot-warning-soft:rgba(143,112,70,0.14);
--openbot-danger:#a84a52;--openbot-danger-text:#96404a;
--openbot-border:rgba(20,20,20,0.07);
--openbot-border-strong:rgba(20,20,20,0.1);
--openbot-bg-sheet:#ffffff;--openbot-bg-grouped:#ffffff;
--openbot-border-grouped:#e3e3e6}
*{box-sizing:border-box}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
margin:0;font-size:15px;line-height:1.5;color:var(--openbot-text-primary);
background:var(--openbot-bg-canvas)}
a{color:var(--openbot-accent-text);text-decoration:none}
a:hover{text-decoration:underline}
header.app-bar{display:flex;align-items:center;gap:12px;padding:0 24px;
height:56px;background:var(--openbot-bg-frame);
border-bottom:1px solid var(--openbot-border-strong)}
header .logo{font-weight:800;font-size:17px;letter-spacing:.02em}
header .app-nama{font-weight:700;font-size:15px}
header .spacer{flex:1}
.app{display:grid;grid-template-columns:64px minmax(0,1fr);min-height:calc(100vh - 56px)}
/* Rail ikon (vonis Patria 5 Des 2026, aturan yang sama dengan BINDER
27 Nov 2026 11:24 WIB): hanya ikon yang tampil, label muncul HANYA saat
hover (tooltip). State aktif tetap terlihat lewat warna aksen. */
aside.sidebar{background:var(--openbot-bg-sidebar);padding:12px 8px;
border-right:1px solid var(--openbot-border-strong)}
aside.sidebar a{display:flex;align-items:center;justify-content:center;
height:48px;border-radius:12px;position:relative;
color:var(--openbot-text-secondary);margin-bottom:4px}
aside.sidebar a svg{width:24px;height:24px;flex:none}
aside.sidebar a:hover{background:var(--openbot-bg-control-hover);
color:var(--openbot-text-primary);text-decoration:none}
aside.sidebar a.aktif{background:var(--openbot-accent-soft);
color:var(--openbot-accent-text);font-weight:600}
aside.sidebar a .rail-label{position:absolute;left:56px;top:50%;
transform:translateY(-50%);background:var(--openbot-bg-surface-raised);
border:1px solid var(--openbot-border-strong);color:var(--openbot-text-primary);
padding:6px 10px;border-radius:8px;white-space:nowrap;font-size:14px;
opacity:0;pointer-events:none;transition:opacity .12s;z-index:20}
aside.sidebar a:hover .rail-label,aside.sidebar a:focus-visible .rail-label{opacity:1}
aside.sidebar .segera{display:block;padding:10px 12px;border-radius:8px;
color:var(--openbot-text-muted);font-size:15px;margin-bottom:2px}
/* Vonis 5 Des 2026 (lebar kolom): isi mengikuti lebar window — dulu
   main dibatasi lebar maksimum 1240 piksel sehingga di window lebar
   ada ruang kosong selebar ratusan piksel di kanan (screenshot
   Pengaturan 10:14 WIB). Tanpa batas itu, kartu + workspace
   memanfaatkan ruang. */
main{padding:24px;min-width:0;width:100%}
h1{font-size:32px;font-weight:700;margin:8px 0 16px}
h2{font-size:20px;font-weight:700;margin:28px 0 8px}
table{border-collapse:collapse;width:100%;margin:8px 0}
th,td{border:1px solid var(--openbot-border-strong);padding:8px 10px;
text-align:left;vertical-align:top}
th{background:var(--openbot-bg-surface-raised)}td.num,th.num{text-align:right}
/* Tabel /database (vonis Patria 5 Des 2026 ~15:02 WIB): 14 kolom dengan
   table-layout:auto melebar sampai 1711px di window 1280px (kolom
   Website membengkak 537px karena URL panjang tak terputus) sehingga
   tabel meluber melewati window. Kini table-layout:fixed + colgroup.
   R36 (vonis 5 Des 2026 ~18:19 WIB): baris header RATA TENGAH dan kata
   TIDAK BOLEH terputus di tengah huruf — th pakai overflow-wrap:normal
   + word-break:normal (hanya pindah baris antar kata) dan padding
   horizontal 8px supaya kata terpanjang tiap judul muat di kolomnya;
   isi sel (td) tetap overflow-wrap:anywhere seperti sebelumnya. Wadah
   .bungkus-tabel mengizinkan scroll horizontal DI DALAM tabel bila
   tetap tidak muat — halaman tidak meluber. */
.tabel-database{table-layout:fixed;width:100%}
.tabel-database th{text-align:center;vertical-align:middle;overflow-wrap:normal;word-break:normal;padding:8px}
.tabel-database td{overflow-wrap:anywhere}
.bungkus-tabel{overflow-x:auto;min-width:0}
/* Vonis 5 Des 2026 — hierarki tombol: level 1 biru (.btn-primary,
   tidak berubah); sub level hijau pastel + teks dark grey (tombol .btn
   biasa). Satu warna hijau untuk tema gelap dan terang — #B7E4C7 di
   atas #333333 tetap terbaca di keduanya. */
button,.btn{min-height:44px;padding:10px 20px;font-size:15px;border-radius:8px;
border:1px solid #8FC7A3;
background:#B7E4C7;color:#333333;
cursor:pointer}
.btn:not(.btn-primary):not(.btn-danger):hover{background:#A9D9B8}
.btn:disabled{opacity:.55;cursor:not-allowed}
/* R39b (vonis 5 Des 2026 ~23:48 WIB): tombol grup yang sudah berhasil
   di-scrape mati dengan warna grey — bukan hijau pastel (.btn) dan bukan
   biru (.btn-primary). Opacity dikembalikan ke 1 supaya grey-nya tegas,
   bukan hijau yang meredup. */
.btn-nonaktif{background:#D3D3D3;color:#666666;border-color:#BBBBBB;cursor:not-allowed}
.btn-nonaktif:hover{background:#D3D3D3}
.btn-nonaktif:disabled{opacity:1;cursor:not-allowed}
.btn-primary{background:var(--openbot-accent);color:#fff;
border-color:var(--openbot-accent)}
.btn-primary:hover{background:var(--openbot-accent-hover)}
.btn-danger{background:var(--openbot-danger);color:#fff;
border-color:var(--openbot-danger)}
label{display:block;font-weight:600;margin:12px 0 4px}
input[type=text],textarea,select{width:100%;padding:10px;font-size:15px;
border:1px solid var(--openbot-border-strong);border-radius:8px;
box-sizing:border-box;background:var(--openbot-bg-control);
color:var(--openbot-text-primary)}
textarea{min-height:110px}
.badge{display:inline-block;padding:2px 8px;border-radius:10px;
background:var(--openbot-bg-control);color:var(--openbot-text-secondary);
font-size:13px;border:1px solid var(--openbot-border-strong)}
.badge-wa,.badge-tg,.badge-ms{background:var(--openbot-bg-control);
color:var(--openbot-text-secondary)}
.card{border:1px solid var(--openbot-border-strong);
border-radius:var(--openbot-radius-grouped);padding:16px;margin:12px 0;
background:var(--openbot-bg-surface)}
/* Tab channel /pengaturan (vonis Patria 5 Des 2026 ~10:37 WIB):
   tab notch yang menyatu dengan kartu setting di bawahnya. Baris
   tab punya satu garis dasar; tab aktif menutupinya dengan border
   bawah sewarna kartu + margin -1px sehingga tersambung tanpa
   celah; kartu channel tanpa border atas. Teks tab aktif biru
   (aksen), tab tidak aktif grey (muted). */
.tab-channel{display:flex;flex-wrap:wrap;margin:12px 0 0;
border-bottom:1px solid var(--openbot-border-strong)}
.tab-channel .tab{display:flex;align-items:center;min-height:44px;
padding:10px 16px;font-weight:600;text-decoration:none;
color:var(--openbot-text-muted);
border:1px solid transparent;border-bottom:none}
.tab-channel .tab:hover{color:var(--openbot-text-primary);text-decoration:none}
.tab-channel .tab.aktif{color:var(--openbot-accent-text);
background:var(--openbot-bg-surface);
border:1px solid var(--openbot-border-strong);
border-bottom:1px solid var(--openbot-bg-surface);
border-radius:12px 12px 0 0;margin-bottom:-1px;position:relative;z-index:1}
.kartu-channel{margin-top:0;border-top:none;
border-top-left-radius:0;border-top-right-radius:0}
.muted{color:var(--openbot-text-muted)}
.ok{color:var(--openbot-success)}
.warn{color:var(--openbot-danger-text)}
pre{background:var(--openbot-bg-surface-raised);
color:var(--openbot-text-primary);padding:12px;border-radius:8px;
overflow:auto;font-size:13px}
details{margin:12px 0}
details summary{cursor:pointer;font-weight:600;min-height:44px;
display:flex;align-items:center}
/* Tombol "Tambah Akun" (vonis 5 Des 2026): summary <details> yang
   tampil sebagai tombol — tanpa segitiga disclosure, teks rata tengah. */
details.tambah-akun summary{list-style:none;justify-content:center}
details.tambah-akun summary::-webkit-details-marker{display:none}
details.tambah-akun summary::marker{content:""}
/* Workspace 3 kolom Dashboard DIHAPUS (R27, vonis Patria 5 Des 2026
   ~15:54 WIB) — aturan .workspace/.kolom di bawah dihapus bersama
   kolomnya; yang dipertahankan dari perbaikan flexible: main
   width:100% + tinggi Leaflet clamp (diuji test_19/test_20). */
/* Form filter /database (vonis Patria 5 Des 2026 ~12:49 WIB): dulu 8
   field bertumpuk vertikal selebar penuh sehingga halaman jadi
   panjang dan banyak ruang kosong (screenshot 12:47 WIB). Kini grid
   3 kolom — field berdampingan, label tetap di atas field; baris
   tombol membentang penuh. 2 kolom di lebar sedang, 1 kolom di layar
   sempit. Hanya form /database (class filter-database). */
form.filter-database{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 16px;align-items:start}
form.filter-database .filter-field{min-width:0}
form.filter-database .filter-actions{grid-column:1 / -1}
/* Halaman detail Campaign (vonis Patria 5 Des 2026 ~13:30 WIB): dulu
   Pengirim, Arahan, Approval, Kendali, dan log bertumpuk vertikal
   selebar penuh (screenshot 13:29 WIB). Kini grid 2 kolom — Pengirim
   + Arahan berdampingan, Approval membentang penuh (tabel 20 pesan
   butuh lebar), Kendali + Draf berdampingan, kedua log berdampingan.
   1 kolom di layar sempit. */
.grid-campaign{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}
.grid-campaign .seksi-campaign{min-width:0}
.grid-campaign .span-2{grid-column:1 / -1}
/* Aktivasi lisensi (vonis Patria 6 Des 2026 ~23:51 WIB): keempat seksi
   di bawah kartu paket — Pembayaran, Konfirmasi Pembayaran, Tempel kode
   lisensi, Cek kode lisensi saya — dalam grid 2 kolom simetris (dua
   grid 1fr 1fr karena form konfirmasi membatasi: baris atas di dalam
   form, baris bawah di luar form). Tinggi kartu selaras per baris
   (stretch); 1 kolom di layar sempit. */
.grid-lisensi-bawah{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:stretch}
.grid-lisensi-bawah>*{min-width:0}
/* Judul hero /lisensi (vonis Patria 6 Des 2026 ~23:55 WIB): judul +
   subjudul Consumer Need First di atas kartu paket — manfaat untuk
   pembeli dulu, bukan fitur. Judul 32px bold (aturan UI Patria). */
.judul-hero{font-size:32px;font-weight:700;margin:8px 0}
.subjudul-hero{font-size:16px;color:var(--openbot-text-secondary);margin:0 0 8px}
/* Grafik visual Dashboard (vonis Patria 5 Des 2026 ~15:46 WIB, R25):
   empat kartu grafik dari angka nyata DB — campaign yang jalan,
   jumlah + asal database, status leads, channel scrape +
   outreach/follow-up. Batang horizontal CSS murni + donat SVG inline;
   tanpa framework JS baru, tanpa CDN. Grid 2 kolom, 1 kolom di
   layar sempit. */
.grid-grafik{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start;margin:12px 0}
/* R33 (vonis Patria 5 Des 2026 ~16:14 WIB): dua seksi angka
   per kanal di kartu kanal berdampingan 2 kolom, supaya tidak
   memanjang ke bawah. Isi, angka, judul, dan urutan channel TIDAK
   berubah; tetap angka saja, tanpa batang/grafik. 1 kolom di layar
   sempit (<=720px). (Komentar ini sengaja tidak menulis judul
   kedua seksi itu — judulnya dipakai uji sebagai penanda posisi.) */
.grid-dua-channel{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}
.grid-dua-channel .kolom-dua{min-width:0}
/* Kartu paket lisensi (R42, vonis Patria 6 Des 2026 — contoh lampiran):
   3 kartu berdampingan, 1 kolom di layar sempit. Kartu terpilih
   berbingkai biru + tombol biru bertanda centang; Business memakai
   lencana "Best Price" di atas kartu. */
.grid-paket{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:start;margin:12px 0}
.paket-card{position:relative;border:1px solid var(--openbot-border-strong);border-radius:var(--openbot-radius-grouped);padding:16px;min-width:0;background:var(--openbot-bg-surface);cursor:pointer;display:block}
.paket-card input{position:absolute;opacity:0;pointer-events:none}
.paket-card h3{margin:0 0 4px;font-size:19px}
.paket-card p{margin:0}
.paket-card .harga{font-weight:700}
.paket-dipilih{border:2px solid var(--openbot-accent);box-shadow:0 0 0 3px var(--openbot-accent-soft)}
.lencana-best{position:absolute;top:-14px;left:50%;transform:translateX(-50%);background:var(--openbot-accent);color:var(--openbot-text-on-accent,#16222e);font-weight:700;font-size:14px;padding:4px 14px;border-radius:999px;white-space:nowrap}
.paket-tombol{display:inline-block;margin-top:12px;padding:8px 18px;border:1px solid var(--openbot-border-strong);border-radius:8px;background:var(--openbot-bg-control);color:var(--openbot-text-primary);font-weight:600}
.paket-dipilih .paket-tombol{background:var(--openbot-accent);border-color:var(--openbot-accent);color:var(--openbot-text-on-accent,#16222e)}
.btn-wa{display:inline-block;width:100%;min-height:44px;line-height:44px;text-align:center;font-weight:700;font-size:16px;color:#fff;border-radius:10px;background:linear-gradient(90deg,#8fd0a8,#7fb3e8);color:#16222e;text-decoration:none}
.btn-wa:hover{text-decoration:none;filter:brightness(1.08)}
.ref-besar{font-size:24px;font-weight:800;letter-spacing:.04em;overflow-wrap:anywhere}
.badge-status{display:inline-block;padding:2px 10px;border-radius:999px;font-size:13px;font-weight:700}
.badge-menunggu{background:var(--openbot-warning-soft);color:var(--openbot-warning)}
.badge-terverifikasi{background:var(--openbot-success-soft);color:var(--openbot-success)}
.badge-ditolak{background:rgba(240,163,171,.14);color:var(--openbot-danger-text)}
.kode-lisensi{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px;overflow-wrap:anywhere}
.tema-pilihan{display:flex;flex-direction:column;gap:4px}
.tema-pilihan label{display:flex;align-items:center;gap:10px;min-height:44px;font-size:15px;cursor:pointer}
.tema-pilihan input{accent-color:var(--openbot-accent);width:18px;height:18px;flex:none}
.kartu-grafik{border:1px solid var(--openbot-border-strong);border-radius:var(--openbot-radius-grouped);padding:16px;min-width:0;background:var(--openbot-bg-surface)}
.kartu-grafik h3{margin:0 0 4px;font-size:17px}
.kartu-grafik .angka-besar{font-size:32px;font-weight:700;line-height:1.1}
.kartu-grafik .subjudul{font-weight:700;margin:14px 0 2px}
.grafik-baris{display:grid;grid-template-columns:120px 1fr 44px;gap:8px;align-items:center;margin:10px 0}
.grafik-baris .g-label{overflow-wrap:anywhere}
.grafik-baris .g-nilai{text-align:right;font-weight:700}
.grafik-track{height:14px;border-radius:7px;background:var(--openbot-bg-control);overflow:hidden}
.angka-baris{display:flex;justify-content:space-between;align-items:center;padding:5px 0}
.grafik-isi{display:block;height:100%;border-radius:7px}
.grafik-donat{display:flex;gap:16px;align-items:center;flex-wrap:wrap}
.kolom select,.kolom input[type=text]{width:100%;padding:8px;font-size:14px;
border:1px solid var(--openbot-border-strong);border-radius:8px;
box-sizing:border-box}
.lead-item{display:block;padding:8px 6px;
border-bottom:1px solid var(--openbot-border);
text-decoration:none;color:var(--openbot-text-primary)}
.lead-item:hover{background:var(--openbot-bg-control-hover)}
.lead-item.aktif{background:var(--openbot-accent-soft)}
.stage{display:inline-block;padding:1px 8px;border-radius:10px;font-size:12px;
background:var(--openbot-bg-control);color:var(--openbot-text-secondary)}
.stage-cold{background:var(--openbot-accent-soft);
color:var(--openbot-accent-text)}
.stage-warm{background:var(--openbot-warning-soft);
color:var(--openbot-warning)}
.stage-hot{background:rgba(232,160,160,.18);
color:var(--openbot-crm-stage-hot,#e8a0a0)}
.stage-blokir{background:rgba(154,154,154,.18);
color:var(--openbot-crm-stage-blokir,#9a9a9a)}
.stage-tunda{background:var(--openbot-bg-control);
color:var(--openbot-text-secondary)}
.chat{background:var(--openbot-bg-surface-raised);border-radius:12px;padding:14px}
.gelembung{max-width:75%;padding:10px 12px;border-radius:12px;margin:8px 0;
font-size:15px;word-wrap:break-word}
.gelembung.keluar{margin-left:auto;background:var(--openbot-accent-soft);
text-align:left}
.gelembung.masuk{margin-right:auto;background:var(--openbot-bg-surface);
border:1px solid var(--openbot-border-strong)}
.gelembung .meta{font-size:12px;color:var(--openbot-text-muted);margin-top:4px}
.panel-kirim{border:1px solid var(--openbot-border-strong);
border-radius:var(--openbot-radius-grouped);padding:12px;margin:12px 0}
.panel-kirim .angka{font-size:28px;font-weight:700}
.kontak-kirim{padding:8px 0;border-bottom:1px solid var(--openbot-border)}
@media (max-width:1250px){.workspace{grid-template-columns:1fr}
form.filter-database{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:720px){
.app{grid-template-columns:1fr}
aside.sidebar{position:fixed;left:0;right:0;bottom:0;z-index:10;
display:flex;gap:4px;overflow-x:auto;padding:8px 12px;
border-right:none;border-top:1px solid var(--openbot-border-strong)}
aside.sidebar a{flex:1}
aside.sidebar a .rail-label{display:none}
aside.sidebar a,aside.sidebar .segera{white-space:nowrap;margin-bottom:0}
main{padding:16px 16px 84px}
form.filter-database{grid-template-columns:1fr}
.grid-campaign{grid-template-columns:1fr}
.grid-lisensi-bawah{grid-template-columns:1fr}
.grid-grafik{grid-template-columns:1fr}
.grid-dua-channel{grid-template-columns:1fr}
.grid-paket{grid-template-columns:1fr}}
"""

SHELL = """<!DOCTYPE html><html lang="id"><head><meta charset="utf-8">
<title>{judul} — CRM Studio</title><style>{css}</style>
<script>try{{var K='crm-studio-tema';var baca=function(){{try{{return localStorage.getItem(K)||'sistem'}}catch(e){{return 'sistem'}}}};var terap=function(){{var v=baca();var s=v==='terang'?'light':v==='gelap'?'dark':(window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');document.documentElement.setAttribute('data-openbot-color-scheme',s)}};window.__crmTema=function(){{return baca()}};window.__crmTemaSet=function(v){{try{{localStorage.setItem(K,v)}}catch(e){{}};terap()}};terap();var m=window.matchMedia('(prefers-color-scheme: light)');m.addEventListener('change',function(){{if(baca()==='sistem')terap()}});}}catch(e){{}}</script>
</head><body>
<header class="app-bar"><span class="logo">BINDER</span><span class="app-nama">CRM Studio</span><span class="spacer"></span>{peringatan}</header>
<div class="app"><aside class="sidebar">{sidebar}</aside><main><h1>{judul}</h1>{isi}</main></div></body></html>"""

BADGE = {"whatsapp": "badge-wa", "telegram": "badge-tg", "messenger": "badge-ms"}


def _svg_ikon(isi: str) -> str:
    return (f"<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' "
            f"stroke-width='1.8' stroke-linecap='round' "
            f"stroke-linejoin='round' aria-hidden='true'>{isi}</svg>")


# Ikon rail per entri menu (inline SVG, bukan emoji — aturan UI).
IKON_RAIL = {
    "Dashboard": _svg_ikon(
        "<rect x='3' y='3' width='7' height='7' rx='1.5'/>"
        "<rect x='14' y='3' width='7' height='7' rx='1.5'/>"
        "<rect x='3' y='14' width='7' height='7' rx='1.5'/>"
        "<rect x='14' y='14' width='7' height='7' rx='1.5'/>"),
    "Database": _svg_ikon(
        "<ellipse cx='12' cy='5' rx='8' ry='3'/>"
        "<path d='M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5'/>"
        "<path d='M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3'/>"),
    "Funnel": _svg_ikon(
        "<path d='M3 4h18l-7 8v6l-4 2v-8L3 4z'/>"),
    "Inbox": _svg_ikon(
        "<rect x='3' y='5' width='18' height='14' rx='2'/>"
        "<path d='M3 7l9 6 9-6'/>"),
    "Panggilan": _svg_ikon(
        "<path d='M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 "
        "19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 "
        "2 0 0 1 2 1.7c.13.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.1L8.1 9.9a16 "
        "16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.45c.9.34 1.84.57 2.8.7A2 2 "
        "0 0 1 22 16.9z'/>"),
    "Campaign": _svg_ikon(
        "<path d='m3 11 18-5v12L3 14v-3z'/>"
        "<path d='M11.6 16.8a3 3 0 1 1-5.8-1.6'/>"),
    "Grup": _svg_ikon(
        "<path d='M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2'/>"
        "<circle cx='9' cy='7' r='4'/>"
        "<path d='M22 21v-2a4 4 0 0 0-3-3.87'/>"
        "<path d='M16 3.13a4 4 0 0 1 0 7.75'/>"),
    "Peta": _svg_ikon(
        "<path d='M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z'/>"
        "<circle cx='12' cy='10' r='3'/>"),
    "Monitor": _svg_ikon(
        "<path d='M3 3v16a2 2 0 0 0 2 2h16'/>"
        "<path d='M7 16v-5'/><path d='M12 16V8'/><path d='M17 16v-3'/>"),
    "Pembayaran": _svg_ikon(
        "<rect x='2' y='6' width='20' height='12' rx='2'/>"
        "<circle cx='12' cy='12' r='2.5'/>"
        "<path d='M6 12h.01M18 12h.01'/>"),
    "Pengaturan": _svg_ikon(
        "<path d='M4 21v-7'/><path d='M4 10V3'/>"
        "<path d='M12 21v-9'/><path d='M12 8V3'/>"
        "<path d='M20 21v-5'/><path d='M20 12V3'/>"
        "<path d='M1 14h6'/><path d='M9 8h6'/><path d='M17 16h6'/>"),
}


def sidebar_html(jalur: str, akun: str | None = None) -> str:
    """Rail ikon 9 entri (ui-design.md §3; vonis Patria 5 Des 2026 —
    aturan yang sama dengan BINDER 27 Nov 2026 11:24 WIB): hanya ikon
    yang tampil, nama entri muncul HANYA saat hover (tooltip CSS +
    title). Database membuka halaman daftar sendiri (/database);
    detail lead (/leads/<id>) tetap menyorot Database. Pengaturan
    hadir sejak G3 (/pengaturan). Funnel ditambahkan 5 Des 2026
    (R27) supaya /funnel terjangkau dari rail, bukan hanya dari
    tautan isi Dashboard/Database. R42: entri "Pembayaran" HANYA
    tampil untuk sesi owner (akun Patria) — dashboard pembayaran
    bukan untuk klien. Panggilan ditambahkan Tahap 2 R48 (8 Des 2026)
    supaya /panggilan terjangkau dari rail."""
    aktif = {
        "/": jalur == "/",
        "/database": jalur == "/database" or jalur.startswith("/leads"),
        "/funnel": jalur == "/funnel",
        "/campaigns": jalur.startswith("/campaigns"),
        "/grup": jalur == "/grup",
        "/inbox": jalur == "/inbox",
        "/panggilan": jalur == "/panggilan",
        "/peta": jalur == "/peta",
        "/monitor": jalur == "/monitor",
        "/pembayaran": jalur.startswith("/pembayaran"),
        "/pengaturan": jalur.startswith("/pengaturan"),
    }
    entri = [
        ("Dashboard", dengan_token("/"), aktif["/"]),
        # Vonis 5 Des 2026: menu Database membuka halaman daftar
        # sendiri (/database) — bukan "/" dan bukan jangkar "/#database"
        # (jangkar membuat halaman meloncat ke kolom Database di bawah
        # ringkasan funnel sehingga tampak tergeser). Jangkar
        # id='database' tetap ada di Dashboard.
        ("Database", dengan_token("/database"), aktif["/database"]),
        ("Funnel", dengan_token("/funnel"), aktif["/funnel"]),
        ("Inbox", dengan_token("/inbox"), aktif["/inbox"]),
        ("Panggilan", dengan_token("/panggilan"), aktif["/panggilan"]),
        ("Campaign", dengan_token("/campaigns"), aktif["/campaigns"]),
        ("Grup", dengan_token("/grup"), aktif["/grup"]),
        ("Peta", dengan_token("/peta"), aktif["/peta"]),
        ("Monitor", dengan_token("/monitor"), aktif["/monitor"]),
        ("Pengaturan", dengan_token("/pengaturan"), aktif["/pengaturan"]),
    ]
    # R42: entri Pembayaran hanya untuk owner — klien tidak pernah
    # melihat menu ini (dan rutenya juga digerbang sesi owner).
    if akun and akun.strip().lower() == lisensi_mod.owner_akun().lower():
        entri.insert(
            len(entri) - 1,
            ("Pembayaran", dengan_token("/pembayaran"),
             aktif["/pembayaran"]))
    out = ""
    for nama, href, on in entri:
        kelas = " class='aktif'" if on else ""
        out += (f"<a href='{href}'{kelas} title='{nama}'>"
                f"{IKON_RAIL[nama]}<span class='rail-label'>{nama}</span></a>")
    return out


def esc(x) -> str:
    return html.escape("" if x is None else str(x))


def lencana(channel: str) -> str:
    return (f'<span class="badge {BADGE.get(channel, "")}">{esc(channel)}</span>')


def fmt_waktu(w) -> str:
    if not w:
        return "-"
    try:
        return datetime.fromisoformat(str(w)).astimezone(WIB).strftime("%d %b %Y %H:%M")
    except Exception:
        return str(w)


# ---------------- kueri ----------------

def funnel() -> dict:
    rows = db.query("SELECT kategori, count(*) AS j FROM lead_stages GROUP BY kategori")
    d = {r["kategori"]: int(r["j"]) for r in rows}
    total = sum(d.values())
    kembali = int(db.query_scalar(
        "SELECT count(*) FROM lead_stages WHERE flag_atensi "
        "AND kategori = 'cold'"))  # hanya Cold: Tunda juga bawa flag atensi
    dihubungi = int(db.query_scalar(
        "SELECT count(DISTINCT lead_id) FROM messages WHERE arah='keluar' "
        "AND status='terkirim'"))
    # Konversi (followup-pipeline.md §3): Cold→Warm = share lead yang sudah
    # naik dari Cold (kini Warm atau Hot); Warm→Hot = Hot dari (Warm+Hot).
    naik = d.get("warm", 0) + d.get("hot", 0)
    konv_cw = f"{100 * naik / total:.0f}%" if total else "—"
    konv_wh = (f"{100 * d.get('hot', 0) / naik:.0f}%"
               if naik else "—")
    return {"cold": d.get("cold", 0), "warm": d.get("warm", 0),
            "hot": d.get("hot", 0), "tunda": d.get("tunda", 0),
            "blokir": d.get("blokir", 0),
            "total": total, "kembali_cold": kembali, "dihubungi": dihubungi,
            "konversi_cold_warm": konv_cw, "konversi_warm_hot": konv_wh}


def tabel_funnel(kategori: str, batas: int = 20) -> list[dict]:
    return db.query(
        "SELECT l.id, l.nama, l.telepon, l.kota, l.kategori AS jenis, "
        "ls.alasan, ls.flag_atensi, ls.tahap_percakapan, ls.cta, "
        "ls.updated_at FROM leads l JOIN lead_stages ls ON ls.lead_id = l.id "
        "WHERE ls.kategori = %s ORDER BY ls.updated_at DESC LIMIT %d"
        % (db.esc(kategori), batas))


def tabel_funnel_detail(kategori: str, batas: int = 50) -> tuple[list[dict], int]:
    """Baris tabel funnel lengkap (followup-pipeline.md §3) + total kategori."""
    total = int(db.query_scalar(
        "SELECT count(*) FROM lead_stages WHERE kategori = %s"
        % db.esc(kategori)))
    rows = db.query(
        "SELECT l.id, l.nama, l.telepon, l.kota, l.kategori AS jenis, "
        "l.sumber, l.minat, l.created_at, ls.alasan, ls.flag_atensi, "
        "ls.interest_dicoba, ls.tahap_percakapan, ls.durasi_detik, ls.jam, "
        "ls.cta, ls.campaign_id, ls.updated_at, "
        "(SELECT c.nama FROM campaigns c WHERE c.id = ls.campaign_id) AS campaign "
        "FROM leads l JOIN lead_stages ls ON ls.lead_id = l.id "
        "WHERE ls.kategori = %s ORDER BY ls.updated_at DESC LIMIT %d"
        % (db.esc(kategori), batas))
    return rows, total


def kinerja_campaign() -> list[dict]:
    return db.query(
        "SELECT c.id, c.nama, c.channel, c.status, "
        "(SELECT count(*) FROM messages m WHERE m.campaign_id = c.id "
        " AND m.arah='keluar' AND m.status='terkirim') AS terkirim, "
        "(SELECT count(*) FROM messages m WHERE m.campaign_id = c.id "
        " AND m.arah='masuk') AS dibalas, "
        "(SELECT count(*) FROM lead_stages ls WHERE ls.campaign_id = c.id "
        " AND ls.kategori='warm') AS warm, "
        "(SELECT count(*) FROM lead_stages ls WHERE ls.campaign_id = c.id "
        " AND ls.kategori='hot') AS hot FROM campaigns c ORDER BY c.created_at")


def kinerja_cta() -> list[dict]:
    return db.query(
        "SELECT cta, kategori, count(*) AS j FROM lead_stages "
        "WHERE cta IS NOT NULL GROUP BY cta, kategori ORDER BY j DESC LIMIT 20")


def daftar_campaign() -> list[dict]:
    return db.query(
        "SELECT c.*, s.nama AS segmen FROM campaigns c "
        "LEFT JOIN segments s ON s.id = c.segment_id ORDER BY c.created_at")


def _baris_grafik(label: str, n: int, maks: int, warna: str) -> str:
    """Satu baris batang horizontal grafik Dashboard (R25)."""
    pct = (100 * n / maks) if maks else 0
    return (f"<div class='grafik-baris'><span class='g-label'>{esc(label)}</span>"
            f"<span class='grafik-track'><span class='grafik-isi' "
            f"style='width:{pct:.0f}%;background:{warna}'></span></span>"
            f"<span class='g-nilai'>{n}</span></div>")


def _donat_svg(bagian: list, total: int, tengah: str, tengah_label: str) -> str:
    """Donat SVG inline (R25): bagian = [(label, n, warna)]."""
    import math
    r, c = 52, 2 * math.pi * 52
    potongan = ""
    mulai = 0.0
    for label, n, warna in bagian:
        if total <= 0 or n <= 0:
            continue
        panjang = c * n / total
        potongan += (f"<circle cx='60' cy='60' r='52' fill='none' stroke='{warna}' "
                     f"stroke-width='16' stroke-dasharray='{panjang:.1f} {c - panjang:.1f}' "
                     f"stroke-dashoffset='{-mulai:.1f}' transform='rotate(-90 60 60)'>"
                     f"<title>{esc(label)}: {n}</title></circle>")
        mulai += panjang
    return (f"<svg width='120' height='120' viewBox='0 0 120 120' role='img' "
            f"aria-label='Donat {esc(tengah_label)}'>"
            f"<circle cx='60' cy='60' r='52' fill='none' "
            f"stroke='var(--openbot-bg-control)' stroke-width='16'/>"
            f"{potongan}"
            f"<text x='60' y='58' text-anchor='middle' font-size='26' font-weight='700' "
            f"fill='var(--openbot-text-primary)'>{esc(tengah)}</text>"
            f"<text x='60' y='78' text-anchor='middle' font-size='12' "
            f"fill='var(--openbot-text-muted)'>{esc(tengah_label)}</text></svg>")


def grafik_dashboard() -> str:
    """Empat grafik visual Dashboard (vonis Patria 5 Des 2026 ~15:46 WIB, R25).

    Semua angka dari DB live, bukan contoh: (1) campaign yang jalan =
    status 'berjalan' DAN runner-nya hidup (pid_runner), dirinci per
    status; (2) jumlah + asal database = leads per sumber; (3) status
    leads = lead_stages + "Tidak valid" definisi R21; (4) channel
    scrape = job scrape tercatat per sumber, outreach = pesan
    WhatsApp terkirim DARI total lead WhatsApp (R29) + campaign per
    channel sebagai angka saja untuk semua channel (R29) + akun
    tertaut aktif per channel sebagai angka saja (R30)."""
    # 1. Campaign yang jalan
    camps = db.query("SELECT id, status, channel FROM campaigns ORDER BY created_at")
    total_c = len(camps)
    jalan_ids = {c["id"] for c in camps
                 if c["status"] == "berjalan" and pid_runner(c["id"])}
    jalan = len(jalan_ids)
    label_status = {"draft": "Draf", "berjalan": "Berjalan", "berhenti": "Berhenti"}
    warna_status = {"Berjalan": "var(--openbot-success)",
                    "Draf": "var(--openbot-text-muted)",
                    "Berhenti": "var(--openbot-danger)",
                    "Lainnya": "var(--openbot-warning)"}
    per_status: dict[str, int] = {}
    for c in camps:
        if c["id"] in jalan_ids:
            continue
        lbl = label_status.get(c["status"], "Lainnya")
        per_status[lbl] = per_status.get(lbl, 0) + 1
    bagian = [("Jalan", jalan, warna_status["Berjalan"])]
    for lbl in ("Draf", "Berhenti", "Lainnya"):
        if per_status.get(lbl, 0):
            bagian.append((lbl, per_status[lbl], warna_status[lbl]))
    donat = _donat_svg(bagian, total_c, str(jalan), "jalan")
    legenda = "".join(_baris_grafik(lbl, n, max(total_c, 1), warna)
                      for lbl, n, warna in bagian)
    kartu_campaign = (
        "<div class='kartu-grafik'><h3>Campaign yang jalan</h3>"
        f"<div class='grafik-donat'>{donat}<div><div class='angka-besar'>{jalan} dari {total_c}</div>"
        "<div class='muted'>campaign sedang jalan</div></div></div>"
        f"{legenda}"
        # R32 (vonis Patria 5 Des 2026 ~16:05 WIB): tombol ke menu campaign.
        f"<p><a class='btn btn-primary' href='{dengan_token('/campaigns')}'>Lihat campaign</a></p></div>")
    # 2. Jumlah dan asal database
    asal = db.query("SELECT sumber, count(*) AS j FROM leads GROUP BY sumber ORDER BY j DESC")
    total_l = sum(int(r["j"]) for r in asal)
    maks_a = max([int(r["j"]) for r in asal], default=0)
    bar_asal = "".join(_baris_grafik(_label_sumber(r["sumber"]), int(r["j"]), maks_a,
                                     "var(--openbot-accent)") for r in asal)
    if not asal:
        bar_asal = "<p class='muted'>Belum ada lead di database.</p>"
    kartu_asal = (
        "<div class='kartu-grafik'><h3>Jumlah dan asal database</h3>"
        f"<div class='angka-besar'>{total_l} lead</div>"
        f"{bar_asal}"
        # R32 (vonis Patria 5 Des 2026 ~16:05/16:09 WIB): tombol ke menu database.
        f"<p><a class='btn btn-primary' href='{dengan_token('/database')}'>Lihat database</a></p></div>")
    # 3. Status leads
    f = funnel()
    tidak_valid = int(db.query_scalar(
        "SELECT count(*) FROM leads WHERE telepon IS NULL OR telepon = '' "
        "OR telepon !~ '^62[0-9]{8,13}$'"))
    status_rows = [("Cold", f["cold"], "var(--openbot-crm-stage-cold,#8fb8e8)"), ("Warm", f["warm"], "var(--openbot-crm-stage-warm,#f2c48d)"),
                   ("Hot", f["hot"], "var(--openbot-crm-stage-hot,#e8a0a0)"),
                   ("Tunda", f["tunda"], "var(--openbot-text-muted)"),
                   ("Blokir", f["blokir"], "var(--openbot-crm-stage-blokir,#9a9a9a)"),
                   ("Tidak valid", tidak_valid, "var(--openbot-danger)")]
    maks_s = max(f["total"], 1)
    bar_status = "".join(_baris_grafik(lbl, n, maks_s, warna)
                         for lbl, n, warna in status_rows)
    kartu_status = (
        "<div class='kartu-grafik'><h3>Status leads</h3>"
        f"<div class='angka-besar'>{f['total']} lead</div>"
        f"{bar_status}"
        # R32 (vonis Patria 5 Des 2026 ~16:05 WIB): tombol ke menu funnel.
        f"<p><a class='btn btn-primary' href='{dengan_token('/funnel')}'>Lihat funnel</a></p></div>")
    # 4. Channel scrape dan outreach/follow-up
    scrape = db.query("SELECT sumber, count(*) AS j FROM scrape_jobs "
                      "WHERE job_jenis='scrape' GROUP BY sumber ORDER BY j DESC")
    maks_sc = max([int(r["j"]) for r in scrape], default=0)
    bar_scrape = "".join(_baris_grafik(_label_sumber(r["sumber"]), int(r["j"]), maks_sc,
                                       "var(--openbot-accent)") for r in scrape)
    if not scrape:
        # Vonis 5 Des 2026 ~15:56 WIB (R28): kalimat penjelas "Belum ada
        # job scrape tercatat di database ini." dihapus — keadaan kosong
        # ditampilkan jujur sebagai baris angka 0, bukan kalimat.
        bar_scrape = _baris_grafik("Job scrape", 0, 1, "var(--openbot-accent)")
    # R29 (vonis Patria 5 Des 2026 ~16:00 WIB): Outreach menampilkan
    # perbandingan terkirim DARI total — pesan WhatsApp terkirim vs
    # total lead yang punya nomor WhatsApp (valid, aturan R21).
    # Batang progres + angka besar "N dari M" supaya keduanya jelas.
    terkirim_wa = int(db.query_scalar(
        "SELECT count(*) FROM messages WHERE arah='keluar' "
        "AND status='terkirim' AND channel='whatsapp'"))
    total_wa = int(db.query_scalar(
        "SELECT count(*) FROM leads WHERE telepon IS NOT NULL "
        "AND telepon <> '' AND telepon ~ '^62[0-9]{8,13}$'"))
    kirim = db.query("SELECT channel, count(*) AS j FROM messages "
                     "WHERE arah='keluar' AND status='terkirim' GROUP BY channel ORDER BY j DESC")
    bar_kirim = (
        f"<div class='angka-besar'>{terkirim_wa} dari {total_wa}</div>"
        "<div class='muted'>pesan WhatsApp terkirim dari total lead WhatsApp</div>"
        + _baris_grafik("WhatsApp", terkirim_wa, max(total_wa, 1),
                        "var(--openbot-success)"))
    lain_kirim = [r for r in kirim if r["channel"] != "whatsapp"]
    if lain_kirim:
        maks_lain = max(int(r["j"]) for r in lain_kirim)
        bar_kirim += "".join(_baris_grafik(
            _label_channel(r["channel"]), int(r["j"]), maks_lain,
            "var(--openbot-success)") for r in lain_kirim)
    # R29: Campaign per channel = angka saja, tanpa batang — SEMUA
    # channel sistem (CHANNELS_ALL), termasuk yang 0 campaign.
    camp_ch = db.query("SELECT channel, count(*) AS j FROM campaigns GROUP BY channel")
    per_ch = {r["channel"]: int(r["j"]) for r in camp_ch}
    bar_camp = "".join(
        f"<div class='angka-baris'><span>{esc(_label_channel(ch))}</span>"
        f"<span class='g-nilai'>{per_ch.get(ch, 0)}</span></div>"
        for ch in channels_mod.CHANNELS_ALL)
    # R30 (vonis Patria 5 Des 2026 ~16:01 WIB): Akun tertaut aktif
    # juga angka saja, tanpa batang — semua channel sistem, termasuk 0.
    akun = db.query("SELECT channel, count(*) AS j FROM akun_operator "
                    "WHERE status='aktif' GROUP BY channel")
    per_akun = {r["channel"]: int(r["j"]) for r in akun}
    bar_akun = "".join(
        f"<div class='angka-baris'><span>{esc(_label_channel(ch))}</span>"
        f"<span class='g-nilai'>{per_akun.get(ch, 0)}</span></div>"
        for ch in channels_mod.CHANNELS_ALL)
    # R33 (vonis Patria 5 Des 2026 ~16:14 WIB): "Campaign per channel"
    # dan "Akun tertaut aktif" berdampingan dalam grid 2 kolom di
    # dalam kartu ini — masing-masing 7 baris bila ditumpuk membuat
    # kartu memanjang ke bawah. Isi/angka/judul/urutan tidak berubah.
    kartu_channel = (
        "<div class='kartu-grafik'><h3>Channel scrape dan outreach</h3>"
        "<div class='subjudul'>Scrape — job tercatat</div>"
        f"{bar_scrape}<div class='subjudul'>Outreach — terkirim dari total lead WhatsApp</div>"
        f"{bar_kirim}<div class='grid-dua-channel'>"
        "<div class='kolom-dua'><div class='subjudul'>Campaign per channel</div>"
        f"{bar_camp}</div>"
        "<div class='kolom-dua'><div class='subjudul'>Akun tertaut aktif</div>"
        f"{bar_akun}</div></div></div>")
    return ("<h2>Grafik visual</h2><div class='grid-grafik'>"
            f"{kartu_campaign}{kartu_asal}{kartu_status}{kartu_channel}</div>")


def pid_runner(campaign_id: str) -> int | None:
    p = BASE / "data" / f"runner-{campaign_id}.pid"
    if not p.exists():
        return None
    try:
        pid = int(p.read_text().strip())
    except ValueError:
        return None
    try:
        os.kill(pid, 0)
        return pid
    except OSError:
        return None


def ekor_log(path: Path, n: int = 15) -> str:
    if not path.exists():
        return "(belum ada log)"
    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    return "\n".join(lines[-n:]) if lines else "(log kosong)"


# ---------------- pembantu umum ----------------

def dengan_token(url: str) -> str:
    """G3/R15: token TIDAK LAGI disisipkan ke URL. Fungsi ini dipertahankan
    (namanya dipakai di semua halaman) tapi kini mengembalikan URL apa adanya
    — jalan masuk yang ditawarkan adalah sesi login BINDER (/masuk), bukan
    token di alamat web. Token tetap diterima _token_ok sebagai fallback."""
    return url


# ---------------- sesi login BINDER (G3/R15) ----------------

def _baca_sesi() -> dict:
    try:
        data = json.loads(SESI_PATH.read_text())
        if isinstance(data, dict):
            return data
    except Exception:
        pass
    return {}


def _simpan_sesi(data: dict) -> None:
    SESI_PATH.parent.mkdir(parents=True, exist_ok=True)
    SESI_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2))
    try:
        SESI_PATH.chmod(0o600)
    except OSError:
        pass


def _sid_dari_cookie(cookie_header: str | None) -> str | None:
    if not cookie_header:
        return None
    for bagian in cookie_header.split(";"):
        bagian = bagian.strip()
        if bagian.startswith(SESI_COOKIE + "="):
            return bagian.split("=", 1)[1].strip() or None
    return None


def _sesi_akun(cookie_header: str | None) -> str | None:
    """Nama akun BINDER untuk sesi cookie ini, atau None bila tidak sah."""
    sid = _sid_dari_cookie(cookie_header)
    if not sid:
        return None
    sesi = _baca_sesi()
    row = sesi.get(sid)
    if not row:
        return None
    try:
        dibuat = datetime.fromisoformat(row["dibuat"])
    except Exception:
        return None
    if datetime.now(WIB) - dibuat > timedelta(days=SESI_UMUR_HARI):
        sesi.pop(sid, None)
        _simpan_sesi(sesi)
        return None
    return row.get("akun")


def _buat_sesi(akun: str) -> str:
    sesi = _baca_sesi()
    sid = secrets.token_urlsafe(32)
    sesi[sid] = {"akun": akun, "dibuat": datetime.now(WIB).isoformat()}
    _simpan_sesi(sesi)
    return sid


def _hapus_sesi(cookie_header: str | None) -> None:
    sid = _sid_dari_cookie(cookie_header)
    if not sid:
        return
    sesi = _baca_sesi()
    if sesi.pop(sid, None) is not None:
        _simpan_sesi(sesi)


# ---------------- onboarding klien (G3 §5) ----------------

def baca_onboarding() -> dict:
    try:
        data = json.loads(ONBOARDING_PATH.read_text())
        if isinstance(data, dict):
            return data
    except Exception:
        pass
    return {"langkah": 1, "wa": None, "kategori": None, "kota": None,
            "nama_usaha": None, "selesai": False}


def simpan_onboarding(data: dict) -> None:
    ONBOARDING_PATH.parent.mkdir(parents=True, exist_ok=True)
    ONBOARDING_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2))


def usulan_campaign_pertama() -> dict | None:
    """Segmen terbesar + jumlah lead-nya, sebagai usulan campaign pertama
    sesudah lead masuk (onboarding langkah 3)."""
    row = db.query_one(
        "SELECT s.id, s.nama, count(*) AS jumlah FROM segments s "
        "JOIN lead_segments ls ON ls.segment_id = s.id "
        "GROUP BY s.id, s.nama ORDER BY jumlah DESC LIMIT 1")
    if not row or int(row["jumlah"]) == 0:
        return None
    return {"segment_id": row["id"], "nama": row["nama"],
            "jumlah": int(row["jumlah"])}




def sanitasi_nama_file(nama: str) -> str:
    """Nama berkas aman: basename + karakter aman saja (tanpa path traversal)."""
    nama = Path(nama or "").name.strip().lstrip(".")
    aman = "".join(c for c in nama if c.isalnum() or c in "._-")
    return aman[:120] or "berkas"


def jenis_media(nama: str) -> str:
    ext = Path(nama).suffix.lower()
    if ext in (".png", ".jpg", ".jpeg", ".gif", ".webp"):
        return "gambar"
    if ext in (".mp4", ".mov", ".webm"):
        return "video"
    return "dokumen"


def daftar_media(cid: str) -> list[dict]:
    return db.query(
        "SELECT * FROM campaign_media WHERE campaign_id = %s ORDER BY dibuat"
        % db.esc(cid))


def opsi_filter() -> dict:
    """Nilai berbeda untuk dropdown filter kolom kiri (dari DB nyata)."""
    minat = [r["tag"] for r in db.query(
        "SELECT DISTINCT unnest(minat) AS tag FROM leads ORDER BY tag")]
    tier = [t for t in ("unggulan", "baik", "berkembang", "tanpa-rating")
            if t in minat]
    return {
        "minat": minat,
        "tier": tier,
        "kategori": [r["v"] for r in db.query(
            "SELECT DISTINCT kategori AS v FROM leads WHERE kategori IS NOT NULL ORDER BY v")],
        "kota": [r["v"] for r in db.query(
            "SELECT DISTINCT kota AS v FROM leads WHERE kota IS NOT NULL ORDER BY v")],
        "sumber": [r["v"] for r in db.query(
            "SELECT DISTINCT sumber AS v FROM leads WHERE sumber IS NOT NULL ORDER BY v")],
        "funnel": ["cold", "warm", "hot", "tunda", "blokir"],
    }


def cari_lead(q: dict, batas: int = 50) -> tuple[list[dict], int]:
    """Lead menurut filter kolom kiri. Return (baris, total cocok)."""
    where = ["1=1"]
    cari = (q.get("q") or [""])[0].strip()
    if cari:
        where.append("(l.nama ILIKE %s OR l.telepon ILIKE %s)"
                     % (db.esc(f"%{cari}%"), db.esc(f"%{cari}%")))
    for kunci, kolom in (("kategori", "l.kategori"), ("kota", "l.kota"),
                         ("sumber", "l.sumber")):
        v = (q.get(kunci) or [""])[0]
        if v:
            where.append(f"{kolom} = {db.esc(v)}")
    for kunci in ("minat", "tier"):
        v = (q.get(kunci) or [""])[0]
        if v:
            where.append("%s = ANY(l.minat)" % db.esc(v))
    funnel_q = (q.get("funnel") or [""])[0]
    if funnel_q:
        where.append("ls.kategori = %s" % db.esc(funnel_q))
    # R21 + R22: filter Tahapan (5 Des 2026) — satu dropdown untuk
    # tahapan funnel (cold/warm/hot/tunda/blokir) + "Tidak valid".
    # "Tidak valid" (R21): telepon kosong ATAU tidak lolos aturan
    # norm_phone (digit berawalan 62, panjang 10-15 digit). Lead tanpa
    # nomor tidak bisa di-follow-up — ia tetap tampil di "Semua" supaya
    # bisa dilengkapi, tapi tersaring sendiri di "Tidak valid".
    # Tahapan funnel dan validitas nomor adalah dua sumbu berbeda — satu
    # lead bisa sekaligus Cold DAN tidak valid — jadi "Tidak valid"
    # berdiri sebagai pilihan sendiri di dropdown yang sama, bukan
    # filter kedua yang bertentangan.
    status_q = (q.get("status") or [""])[0]
    if status_q in ("cold", "warm", "hot", "tunda", "blokir"):
        where.append("ls.kategori = %s" % db.esc(status_q))
    elif status_q == "tidak_valid":
        where.append("(l.telepon IS NULL OR l.telepon = '' "
                     "OR l.telepon !~ '^62[0-9]{8,13}$')")
    # R22: filter Campaign (5 Des 2026, tambahan Patria ~11:09 WIB) —
    # tampilkan hanya lead yang ditangani campaign itu. Nilai param
    # adalah id campaign (bukan nama — nama bisa sama antar campaign).
    # Pemetaan lead->campaign: lead_stages.campaign_id (lihat R22b di
    # rule.md). Lead tanpa campaign_id TIDAK muncul di filter campaign
    # mana pun — ia tetap tampil di "Semua campaign".
    # Perbaikan 5 Des 2026 ~14:20 WIB (ditemukan saat verifikasi R23):
    # campaign_id bertipe UUID — nilai param yang bukan UUID (mis.
    # "tidak-ada") dulu membuat Postgres 500; kini diperlakukan sebagai
    # tidak ada yang cocok (0 baris), bukan error.
    campaign_q = (q.get("campaign") or [""])[0]
    if campaign_q:
        try:
            uuid.UUID(campaign_q)
        except (ValueError, AttributeError, TypeError):
            where.append("FALSE")
        else:
            where.append("ls.campaign_id = %s" % db.esc(campaign_q))
    sql_where = " AND ".join(where)
    total = int(db.query_scalar(
        "SELECT count(*) FROM leads l JOIN lead_stages ls ON ls.lead_id = l.id "
        f"WHERE {sql_where}"))
    rows = db.query(
        "SELECT l.id, l.nama, l.telepon, l.telepon_lain, l.alamat, l.email, "
        "l.website, l.sosial, l.kota, l.kategori, l.skor, l.sumber, "
        "l.asal_grup, l.rating, l.jumlah_ulasan, "
        "ls.kategori AS funnel, ls.cta, "
        "(SELECT c.nama FROM campaigns c WHERE c.id = ls.campaign_id) "
        "AS campaign FROM leads l "
        "JOIN lead_stages ls ON ls.lead_id = l.id "
        f"WHERE {sql_where} ORDER BY l.skor DESC, l.nama LIMIT {batas}")
    return rows, total


def pesan_campaign(cid: str) -> dict:
    """Status pengiriman per campaign (ala panel Broadcast WA Web).

    berhasil/gagal = jumlah kontak yang pesan keluar TERAKHIR-nya
    berstatus terkirim/gagal; draf = pesan keluar terakhir masih draf.
    `per_kontak` = pesan keluar terakhir tiap lead (terbaru dulu)."""
    rows = db.query(
        "SELECT m.*, l.nama AS lead_nama, l.telepon FROM messages m "
        "JOIN leads l ON l.id = m.lead_id "
        "WHERE m.campaign_id = %s AND m.arah = 'keluar' "
        "ORDER BY m.waktu DESC" % db.esc(cid))
    terbaru: dict[str, dict] = {}
    for r in rows:
        terbaru.setdefault(r["lead_id"], r)
    per_kontak = sorted(terbaru.values(),
                        key=lambda r: str(r["waktu"]), reverse=True)
    berhasil = sum(1 for r in per_kontak if r["status"] == "terkirim")
    gagal = sum(1 for r in per_kontak if r["status"] == "gagal")
    draf = sum(1 for r in per_kontak if r["status"] == "draf")
    return {"berhasil": berhasil, "gagal": gagal, "draf": draf,
            "per_kontak": per_kontak[:20], "total_kontak": len(per_kontak)}


# Label channel untuk tabel penerima (kolom Channel, vonis Patria
# 5 Des 2026 ~13:32 WIB) — tampilkan nama yang dibaca manusia, bukan
# kode mentah ("whatsapp" -> "WhatsApp").
_LABEL_CHANNEL = {"whatsapp": "WhatsApp", "telegram": "Telegram",
                  "messenger": "Messenger", "instagram": "DM Instagram",
                  "threads": "Threads", "linkedin": "LinkedIn",
                  "tiktok": "TikTok"}
_LABEL_SOSIAL_SINGKAT = {"instagram": "IG", "threads": "Threads",
                         "tiktok": "TikTok", "facebook": "FB",
                         "youtube": "YT", "linkedin": "LinkedIn",
                         "x": "X"}


def _label_channel(ch) -> str:
    if not ch:
        return "—"
    return _LABEL_CHANNEL.get(str(ch).lower(), str(ch))


# Label sumber database (R23, vonis Patria 5 Des 2026 ~14:11 WIB) —
# tampilkan nama yang dibaca manusia, bukan kode mentah ("maps" ->
# "Google Maps"). Nilai yang tidak dikenal tampil apa adanya.
_LABEL_SUMBER = {"maps": "Google Maps", "csv": "CSV",
                 "instagram": "Instagram", "threads": "Threads",
                 "tiktok": "TikTok", "telegram": "Telegram",
                 "messenger": "Messenger", "whatsapp": "WhatsApp"}


def _label_sumber(sumber) -> str:
    if not sumber:
        return "—"
    return _LABEL_SUMBER.get(str(sumber).lower(), str(sumber))


# R39c (vonis Patria 5 Des 2026 ~23:51 WIB): HANYA untuk kolom "Sumber
# database" di /database — lead hasil scrape grup tampil sebagai
# "{nama grup}_({WA|FB|Tele})" bila asal_grup terisi; bila asal_grup
# kosong, fallback "Grup WA" / "Grup FB" / "Grup Telegram". Grafik
# Dashboard, filter sumber, dan ekspor CSV tetap memakai nilai asli
# lewat _label_sumber di atas (tidak diubah).
_LABEL_GRUP = {"wa_group": ("WA", "Grup WA"),
               "fb_group": ("FB", "Grup FB"),
               "tg_group": ("Tele", "Grup Telegram")}


def _label_sumber_database(sumber, asal_grup=None) -> str:
    kunci = str(sumber).lower() if sumber else ""
    if kunci in _LABEL_GRUP:
        if asal_grup:
            return f"{asal_grup}_({_LABEL_GRUP[kunci][0]})"
        return _LABEL_GRUP[kunci][1]
    return _label_sumber(sumber)


def _sel_kebutuhan(r: dict) -> str:
    """Sel kolom Kemungkinan kebutuhan (R23): label + alasan singkat.

    Aturan di segment.kemungkinan_kebutuhan. "Belum bisa dinilai"
    tampil redup, bukan ditebak."""
    label, alasan = segment_mod.kemungkinan_kebutuhan(r)
    if label == "Belum bisa dinilai":
        return (f"<span class='muted'>{esc(label)}</span><br>"
                f"<span class='muted'>{esc(alasan)}</span>")
    return (f"{esc(label)}<br><span class='muted'>{esc(alasan)}</span>")


def _teks_channel(utama, sosial=None) -> str:
    """Channel utama penerima + channel lain yang datanya ada.

    Aturan (vonis Patria 5 Des 2026 ~13:32 WIB): channel utama = channel
    pesan/draf itu sendiri (kolom messages.channel; batch pertama dari
    berkas memakai batch.channel); channel lain = akun sosial lead
    (kolom leads.sosial JSONB) yang belum tercakup channel utama,
    ditulis singkat ("WhatsApp + IG"). Tanpa data channel -> "—",
    jangan dikarang."""
    teks = _label_channel(utama)
    if isinstance(sosial, dict):
        utama_singkat = {"whatsapp": "WhatsApp", "telegram": "Telegram",
                         "messenger": "Messenger", "instagram": "IG",
                         "threads": "Threads", "tiktok": "TikTok"}.get(
                             str(utama or "").lower())
        lain = sorted({_LABEL_SOSIAL_SINGKAT.get(p.lower(), p)
                       for p, h in sosial.items() if h}
                      - ({utama_singkat} if utama_singkat else set()))
        if lain:
            teks += " + " + " · ".join(lain)
    return esc(teks)


def kartu_approval(cid: str, camp: dict, ringkas: bool = False) -> str:
    """Kartu Approval batch pertama — GENERIK untuk semua campaign (G2 Tahap 5).

    Dulu di-hardcode untuk campaign pilot saja (tabel dari berkas
    batch-pertama-20.json). Kini: pilot tetap memakai berkas batch-nya;
    campaign lain memakai draf di DB (messages arah keluar, status draf).
    Satu tombol Setujui batch ini; sesudah disetujui tombol hilang dan
    kartu tidak bisa disetujui dua kali."""
    aturan = camp.get("aturan") or {}
    disetujui = bool(aturan.get("batch_disetujui"))
    isi = "<h2>Approval batch pertama</h2>"
    if "Pilot Resto Surabaya" in camp["nama"] and BATCH_FILE.exists():
        batch = json.loads(BATCH_FILE.read_text())
        isi += ("<p>Status: "
                + ("<span class='ok'>Disetujui — campaign jalan otomatis</span>"
                   if disetujui else "Belum disetujui")
                + f" — {len(batch['items'])} pesan ke {len(batch['items'])} penerima.</p>")
        if not disetujui:
            isi += (f"<form method='post' action='{dengan_token(f'/api/campaigns/{cid}/approve')}'>"
                    f"<button class='btn btn-primary' type='submit'>Setujui Batch Ini</button></form>")
        if not ringkas:
            isi += "<table><tr><th>No</th><th>Penerima</th><th>Channel</th><th>Pesan</th></tr>"
            ch_batch = (batch.get("channel")
                        or (camp.get("channels") or [camp.get("channel")])[0]
                        or "")
            # Sosial per telepon (satu kueri) untuk sebutan "+ IG" dkk.
            tels = [it.get("telepon") for it in batch["items"]
                    if it.get("telepon")]
            sosial_per_tel = {}
            if tels:
                for r in db.query(
                        "SELECT telepon, sosial FROM leads WHERE telepon IN (%s)"
                        % ", ".join(db.esc(t) for t in tels)):
                    sosial_per_tel[r["telepon"]] = r.get("sosial")
            for it in batch["items"][:20]:
                isi += (f"<tr><td>{it['no']}</td><td>{esc(it['nama'])}</td>"
                        f"<td>{_teks_channel(ch_batch, sosial_per_tel.get(it.get('telepon')))}</td>"
                        f"<td>{esc(it['pesan'])}</td></tr>")
            isi += "</table>"
            # Batch berikutnya hidup di DB (draf sesudah tombol Next
            # Batch) — batch pertama hidup di berkas, jadi draf DB di
            # sini selalu batch 2+. Tampil di bawah tabel batch pertama
            # supaya Patria melihatnya tanpa pindah halaman.
            draf_db = db.query(
                "SELECT m.*, l.nama AS lead_nama, l.sosial AS lead_sosial "
                "FROM messages m JOIN leads l ON l.id = m.lead_id "
                "WHERE m.campaign_id = %s AND m.arah = 'keluar' "
                "AND m.status = 'draf' ORDER BY m.waktu" % db.esc(cid))
            if draf_db:
                isi += (f"<h2>Batch berikutnya — draf</h2><p>Status: "
                        + ("<span class='ok'>Disetujui — campaign jalan otomatis</span>"
                           if disetujui else "Belum disetujui")
                        + f" — {len(draf_db)} draf pesan.</p>")
                isi += "<table><tr><th>No</th><th>Penerima</th><th>Channel</th><th>Pesan</th></tr>"
                for i, d in enumerate(draf_db[:20], 1):
                    isi += (f"<tr><td>{i}</td><td>{esc(d['lead_nama'])}</td>"
                            f"<td>{_teks_channel(d.get('channel'), d.get('lead_sosial'))}</td>"
                            f"<td>{esc(d['isi'])}</td></tr>")
                isi += "</table>"
                if len(draf_db) > 20:
                    isi += f"<p class='muted'>…dan {len(draf_db) - 20} draf lagi.</p>"
        return isi
    draf = db.query(
        "SELECT m.*, l.nama AS lead_nama, l.sosial AS lead_sosial "
        "FROM messages m "
        "JOIN leads l ON l.id = m.lead_id "
        "WHERE m.campaign_id = %s AND m.arah = 'keluar' AND m.status = 'draf' "
        "ORDER BY m.waktu" % db.esc(cid))
    isi += ("<p>Status: "
            + ("<span class='ok'>Disetujui — campaign jalan otomatis</span>"
               if disetujui else "Belum disetujui")
            + f" — {len(draf)} draf pesan.</p>")
    if not draf:
        isi += (f"<p class='muted'>Belum ada draf untuk campaign ini. "
                f"<a href='{dengan_token('/campaigns/' + cid + '/draf')}'>"
                f"Buat draf dulu</a>.</p>")
    if not disetujui and draf:
        isi += (f"<form method='post' action='{dengan_token(f'/api/campaigns/{cid}/approve')}'>"
                f"<button class='btn btn-primary' type='submit'>Setujui Batch Ini</button></form>")
    if draf and not ringkas:
        isi += "<table><tr><th>No</th><th>Penerima</th><th>Channel</th><th>Pesan</th></tr>"
        for i, d in enumerate(draf[:20], 1):
            isi += (f"<tr><td>{i}</td><td>{esc(d['lead_nama'])}</td>"
                    f"<td>{_teks_channel(d.get('channel'), d.get('lead_sosial'))}</td>"
                    f"<td>{esc(d['isi'])}</td></tr>")
        isi += "</table>"
        if len(draf) > 20:
            isi += f"<p class='muted'>…dan {len(draf) - 20} draf lagi.</p>"
    return isi


def buat_draf_campaign(cid: str) -> dict:
    """Buat draf follow-up untuk semua anggota segmen campaign yang belum
    punya draf di campaign ini (provider template — model terikat BINDER,
    R16; klien tidak memilih provider/model). Return {dibuat, sudah_ada}."""
    camp = db.query_one("SELECT * FROM campaigns WHERE id = %s" % db.esc(cid))
    if camp is None:
        raise ValueError(f"campaign tidak ditemukan: {cid}")
    chans = camp.get("channels") or [camp["channel"]]
    channel = chans[0] if chans else "whatsapp"
    if camp.get("segment_id"):
        leads = db.query(
            "SELECT l.id FROM leads l JOIN lead_segments ls "
            "ON ls.lead_id = l.id WHERE ls.segment_id = %s"
            % db.esc(camp["segment_id"]))
    else:
        leads = db.query("SELECT id FROM leads")
    dibuat = sudah = 0
    for lead in leads:
        ada = db.query_one(
            "SELECT id FROM messages WHERE lead_id = %s AND campaign_id = %s "
            "AND arah = 'keluar' AND status = 'draf'"
            % (db.esc(lead["id"]), db.esc(cid)))
        if ada:
            sudah += 1
            continue
        draft_mod.draft_followup(lead["id"], provider="template",
                                 channel=channel, campaign_id=cid)
        dibuat += 1
    return {"dibuat": dibuat, "sudah_ada": sudah}


UKURAN_BATCH = 20  # sama dengan batch pertama (20 penerima)


def buat_batch_berikutnya(cid: str, ukuran: int = UKURAN_BATCH) -> dict:
    """Buat batch berikutnya dari satu campaign (vonis Patria 5 Des 2026
    ~13:34 WIB, tombol "Next Batch").

    Batch berikutnya = `ukuran` penerima berikutnya dari segmen yang
    sama, diurutkan seperti runner (skor DESC), dengan penerima yang
    sudah tercakup dilewati: (a) lead yang sudah punya pesan keluar di
    campaign ini (terkirim/draf), (b) penerima batch pertama dari
    berkas batch-pertama-20.json (hanya campaign pilot — batch pertama
    hidup di berkas, bukan di DB). Lead Tunda dilewati seperti runner;
    untuk channel WhatsApp hanya nomor mobile (telepon '628...',
    seperti batch pertama). Nomor batch dihitung dari yang sudah
    tercakup (tercakup // ukuran + 1) — tanpa skema baru.
    Hasil SELALU draf (provider template, model terikat BINDER R16):
    TIDAK mengirim, TIDAK menyetujui, TIDAK menjalankan runner.
    Approval direset (aturan.batch_disetujui=false, hanya bila ada
    draf baru dibuat) supaya batch baru wajib disetujui Patria dulu
    seperti batch pertama — kalau tidak, tombol Jalankan akan mengirim
    dalam mode KIRIM NYATA atas persetujuan batch lama (aksi_start
    memakai flag itu). Nomor batch terakhir dicatat di aturan.
    Return {nomor_batch, dibuat, dilewati, penerima:[nama], tersisa}."""
    camp = db.query_one("SELECT * FROM campaigns WHERE id = %s" % db.esc(cid))
    if camp is None:
        raise ValueError(f"campaign tidak ditemukan: {cid}")
    chans = camp.get("channels") or [camp.get("channel")]
    channel = chans[0] if chans else "whatsapp"
    sudah = {r["lead_id"] for r in db.query(
        "SELECT DISTINCT lead_id FROM messages WHERE campaign_id = %s "
        "AND arah = 'keluar'" % db.esc(cid))}
    if "Pilot Resto Surabaya" in camp["nama"] and BATCH_FILE.exists():
        batch = json.loads(BATCH_FILE.read_text())
        tels = [it.get("telepon") for it in batch.get("items", [])
                if it.get("telepon")]
        if tels:
            for r in db.query(
                    "SELECT id FROM leads WHERE telepon IN (%s)"
                    % ", ".join(db.esc(t) for t in tels)):
                sudah.add(r["id"])
    nomor = len(sudah) // ukuran + 1
    if camp.get("segment_id"):
        leads = db.query(
            "SELECT l.id, l.nama, l.telepon FROM leads l "
            "JOIN lead_segments ls ON ls.lead_id = l.id "
            "WHERE ls.segment_id = %s ORDER BY l.skor DESC"
            % db.esc(camp["segment_id"]))
    else:
        leads = db.query(
            "SELECT id, nama, telepon FROM leads ORDER BY skor DESC")
    tahap = {r["lead_id"]: r["kategori"] for r in db.query(
        "SELECT lead_id, kategori FROM lead_stages")}
    dibuat, dilewati, penerima = 0, 0, []
    for lead in leads:
        if dibuat >= ukuran:
            break
        if lead["id"] in sudah:
            continue
        if tahap.get(lead["id"]) == "tunda":
            dilewati += 1
            continue
        if channel == "whatsapp" and not (lead.get("telepon") or "").startswith("628"):
            dilewati += 1
            continue
        draft_mod.draft_followup(lead["id"], provider="template",
                                 channel=channel, campaign_id=cid)
        sudah.add(lead["id"])
        dibuat += 1
        penerima.append(lead["nama"])
    tersisa = sum(1 for lead in leads
                  if lead["id"] not in sudah
                  and tahap.get(lead["id"]) != "tunda"
                  and (channel != "whatsapp"
                       or (lead.get("telepon") or "").startswith("628")))
    if dibuat:
        db.exec_sql(
            "UPDATE campaigns SET aturan = jsonb_set(jsonb_set("
            "COALESCE(aturan, '{}'::jsonb), '{batch_disetujui}', 'false'), "
            "'{batch_terakhir}', %s) WHERE id = %s"
            % (db.esc(nomor), db.esc(cid)))
    return {"nomor_batch": nomor, "dibuat": dibuat, "dilewati": dilewati,
            "penerima": penerima, "tersisa": tersisa}


def status_deepbrain() -> str:
    """Status sinkronisasi DeepBrain sebagai satu baris bahasa biasa (G2 Tahap 10)."""
    berkas = sorted((BASE / "data").glob("deepbrain-export-*.jsonl"))
    if not berkas:
        return ("Memori tersimpan di database — belum pernah diekspor ke DeepBrain.")
    terakhir = berkas[-1]
    mtime = datetime.fromtimestamp(terakhir.stat().st_mtime, WIB)
    return (f"Memori tersimpan di database — ekspor DeepBrain terakhir "
            f"{mtime:%d %b %Y %H:%M} ({terakhir.name}). "
            f"Sinkronisasi live DeepBrain belum terverifikasi — yang ada baru ekspor berkas.")


def parse_multipart(body: bytes, boundary: bytes) -> tuple[dict, dict]:
    """Parser multipart/form-data minimal (stdlib, tanpa cgi).

    Return (fields: {nama: nilai_teks}, files: {nama: (nama_file, byte)}).
    Batas ukuran ditegakkan pemanggil (cek panjang byte hasil)."""
    fields: dict[str, str] = {}
    files: dict[str, tuple[str, bytes]] = {}
    pemisah = b"--" + boundary
    for bagian in body.split(pemisah):
        if not bagian or bagian in (b"\r\n", b"--\r\n", b"--"):
            continue
        if b"\r\n\r\n" not in bagian:
            continue
        head, isi = bagian.split(b"\r\n\r\n", 1)
        if isi.endswith(b"\r\n"):
            isi = isi[:-2]
        head_txt = head.decode("utf-8", errors="replace")
        nama = None
        nama_file = None
        for baris in head_txt.split("\r\n"):
            if "Content-Disposition:" in baris:
                for potong in baris.split(";"):
                    potong = potong.strip()
                    if potong.startswith("name="):
                        nama = potong[5:].strip('"')
                    elif potong.startswith("filename="):
                        nama_file = potong[9:].strip('"')
        if not nama:
            continue
        if nama_file is not None:
            files[nama] = (nama_file, isi)
        else:
            fields[nama] = isi.decode("utf-8", errors="replace")
    return fields, files


# ---------------- halaman ----------------

def _dropdown(nama: str, opsi: list[str], terpilih: str, label_semua: str) -> str:
    out = f"<select name='{nama}'><option value=''>{esc(label_semua)}</option>"
    for o in opsi:
        sel = " selected" if o == terpilih else ""
        out += f"<option value='{esc(o)}'{sel}>{esc(o)}</option>"
    return out + "</select>"


# R22 (5 Des 2026): SATU filter tahapan untuk Database — menggantikan
# dua dropdown lama "Funnel" + "Status" (R21) yang saling tumpang tindih
# (Status hanya kenal cold/warm/hot, Funnel kenal tunda/blokir, dan
# keduanya memfilter kolom yang sama). Pilihan: Semua tahapan,
# Cold/Warm/Hot/Tunda/Blokir (tahapan funnel di lead_stages.kategori),
# plus "Tidak valid" (R21 — validitas nomor, sumbu berbeda).
TAHAPAN_OPSI = (("", "Semua tahapan"), ("cold", "Cold"),
                ("warm", "Warm"), ("hot", "Hot"), ("tunda", "Tunda"),
                ("blokir", "Blokir"), ("tidak_valid", "Tidak valid"))


def _dropdown_tahapan(terpilih: str) -> str:
    out = ("<label for='status'>Tahapan</label>"
           "<select name='status' id='status'>")
    for v, label in TAHAPAN_OPSI:
        sel = " selected" if v == terpilih else ""
        out += f"<option value='{v}'{sel}>{label}</option>"
    return out + "</select>"


def _dropdown_campaign(terpilih: str) -> str:
    """Filter Campaign di /database (R22, tambahan Patria 5 Des 2026
    ~11:09 WIB). Nilai option = id campaign (bukan nama — nama bisa
    sama); label = nama campaign. "Semua campaign" = tanpa filter."""
    out = ("<label for='campaign'>Campaign</label>"
           "<select name='campaign' id='campaign'>"
           "<option value=''>Semua campaign</option>")
    for c in db.query("SELECT id, nama FROM campaigns ORDER BY created_at"):
        sel = " selected" if str(c["id"]) == terpilih else ""
        out += (f"<option value='{esc(str(c['id']))}'{sel}>"
                f"{esc(c['nama'])}</option>")
    return out + "</select>"


def _tampil_sosial(sosial) -> str:
    """Akun sosial (JSONB {platform: handle}) jadi teks ringkas.

    Mis. {"instagram": "dk26resto", "tiktok": "dk26"} ->
    "instagram @dk26resto · tiktok @dk26". Kosong -> "—". Nilai yang
    bukan dict (data lama) ditampilkan apa adanya, tetap di-escape."""
    if isinstance(sosial, dict):
        isi = [f"{p} @{str(h).lstrip('@')}"
               for p, h in sorted(sosial.items()) if h]
        return esc(" · ".join(isi)) if isi else "—"
    if sosial:
        return esc(str(sosial))
    return "—"




def hal_database(q: dict | None = None) -> str:
    """Database sebagai funnel lengkap (R22, vonis Patria 5 Des 2026 ~11:02 WIB).

    Keluhan Patria: isi Dashboard dan Database berulang — kolom kiri
    Dashboard dan halaman ini menampilkan lead yang sama dengan filter
    yang sama. Perbaikan 5 Des ~10:41 WIB (halaman sendiri /database)
    menyelesaikan tautan rail, tapi isinya masih salinan kolom kiri.
    Kini /database adalah SATU-SATUNYA tampilan database lengkap:
    tanpa strip ringkasan (R34 — dihapus 5 Des 2026; angka yang sama
    tampil di grafik /funnel + kartu Status leads Dashboard),
    satu filter Tahapan (R22 — menggantikan dua dropdown "Funnel" +
    "Status" R21 yang tumpang tindih), lalu SATU tabel semua lead
    dengan tahapan + kolom lengkap (alamat, telp lain, email, website,
    sosial media). Tiga kolom Dashboard (R27) sudah dihapus — picker
    lead + window chat + menu campaign tidak lagi di Dashboard;
    filter lengkap HANYA di sini. Tabel per tahapan yang rinci tetap
    di /funnel (kolom per-tahapan: durasi, CTA, campaign) — bukan
    duplikat, itu tampilan kerja follow-up per tahap."""
    q = q or {}
    opsi = opsi_filter()
    rows, total = cari_lead(q, batas=500)
    status_pilih = (q.get("status") or [""])[0]
    # R34 (vonis Patria 5 Des 2026 ~16:17 WIB): strip "Ringkasan funnel"
    # DIHAPUS dari /database juga — strip yang sama muncul di tiga
    # tempat (Dashboard, /funnel, /database) dan angkanya sudah tampil
    # di grafik /funnel + kartu Status leads Dashboard. Yang dihapus
    # hanya stripnya; tabel + filter lengkap tetap di sini.
    isi = ""
    isi += ("<p><a class='btn btn-primary' href='"
            f"{dengan_token('/cari-lead')}'>Cari lead baru</a> "
            f"<a class='btn' href='{dengan_token('/segmen')}'>Segmen</a></p>")
    # R22c (vonis Patria 5 Des 2026 ~12:49 WIB): form filter grid 3
    # kolom — tiap pasangan label+field dibungkus .filter-field supaya
    # menjadi satu sel grid; baris tombol .filter-actions membentang
    # penuh. Fungsi filter tidak berubah, hanya tata letak.
    isi += ("<form class='filter filter-database' method='get' action='/database'>"
            "<div class='filter-field'><label for='q'>Cari nama / telepon</label>"
            f"<input type='text' id='q' name='q' value='{esc((q.get('q') or [''])[0])}'></div>"
            "<div class='filter-field'>" + _dropdown_tahapan(status_pilih) + "</div>"
            "<div class='filter-field'><label for='minat'>Interest (tag)</label>"
            + _dropdown("minat", opsi["minat"], (q.get("minat") or [""])[0], "Semua interest")
            + "</div>"
            "<div class='filter-field'><label for='tier'>Tier</label>"
            + _dropdown("tier", opsi["tier"], (q.get("tier") or [""])[0], "Semua tier")
            + "</div>"
            "<div class='filter-field'><label for='kategori'>Kategori</label>"
            + _dropdown("kategori", opsi["kategori"], (q.get("kategori") or [""])[0], "Semua kategori")
            + "</div>"
            "<div class='filter-field'><label for='kota'>Kota</label>"
            + _dropdown("kota", opsi["kota"], (q.get("kota") or [""])[0], "Semua kota")
            + "</div>"
            "<div class='filter-field'><label for='sumber'>Asal grup / sumber</label>"
            + _dropdown("sumber", opsi["sumber"], (q.get("sumber") or [""])[0], "Semua sumber")
            + "</div>"
            "<div class='filter-field'>" + _dropdown_campaign((q.get("campaign") or [""])[0]) + "</div>"
            "<p class='filter-actions'><button class='btn btn-primary' type='submit'>Terapkan Filter</button> "
            + "<a href='/database'>Reset</a></p></form>")
    isi += f"<p class='muted'>Menampilkan {len(rows)} dari {total} lead.</p>"
    # R24 (vonis Patria 5 Des 2026 ~15:02 WIB) + R36 (vonis 5 Des 2026
    # ~18:19 WIB): lebar kolom ditentukan lewat colgroup +
    # table-layout:fixed (CSS .tabel-database) supaya tabel muat window
    # DAN tiap judul header muat tanpa terputus hurufnya (diukur render
    # headless Chromium @1280px: kata terpanjang tiap judul + padding).
    # Sumber database 8% + Kemungkinan kebutuhan 11% (dilebarkan dari
    # 5%/7% — dulu "Sumbe/r/databa/se" dan "Kemungkin/an"); diambil dari
    # Website 11%->7% (URL dibungkus di td), Alamat 15%->9%, Nama
    # 10%->8%. Wadah .bungkus-tabel menampung scroll horizontal di
    # dalam tabel bila tetap tidak muat.
    isi += ("<div class='bungkus-tabel'><table class='tabel-database'>"
            "<colgroup><col style='width:8%'><col style='width:7%'>"
            "<col style='width:5%'><col style='width:9%'>"
            "<col style='width:6%'><col style='width:7%'>"
            "<col style='width:6%'><col style='width:5%'>"
            "<col style='width:8%'><col style='width:6%'>"
            "<col style='width:9%'><col style='width:5%'>"
            "<col style='width:8%'><col style='width:11%'></colgroup>"
            "<tr><th>Nama</th><th>Telepon</th><th>Telp lain</th>"
            "<th>Alamat</th><th>Email</th><th>Website</th><th>Sosial media</th>"
            "<th>Kota</th><th>Kategori</th><th>Status</th><th>Campaign</th>"
            "<th>Skor</th><th>Sumber database</th>"
            "<th>Kemungkinan kebutuhan</th></tr>")
    for r in rows:
        # R22b: campaign yang menangani lead ini (lead_stages.campaign_id);
        # tanpa campaign -> "Belum ada campaign", jangan dikarang.
        sel_campaign = (esc(r['campaign']) if r.get('campaign')
                        else "<span class='muted'>Belum ada campaign</span>")
        isi += (f"<tr><td><a href='{dengan_token('/leads/' + str(r['id']))}'>"
                f"{esc(r['nama'])}</a></td>"
                f"<td>{esc(r['telepon'] or '')}</td>"
                f"<td>{esc(r['telepon_lain'] or '—')}</td>"
                f"<td>{esc(r['alamat'] or '—')}</td>"
                f"<td>{esc(r['email'] or '—')}</td>"
                f"<td>{esc(r['website'] or '—')}</td>"
                f"<td>{_tampil_sosial(r.get('sosial'))}</td>"
                f"<td>{esc(r['kota'] or '')}</td>"
                f"<td>{esc(r['kategori'] or '')}</td>"
                f"<td><span class='stage stage-{esc(r['funnel'])}'>"
                f"{esc(r['funnel'])}</span></td>"
                f"<td>{sel_campaign}</td>"
                f"<td>{r['skor']}</td>"
                f"<td>{esc(_label_sumber_database(r.get('sumber'), r.get('asal_grup')))}</td>"
                f"<td>{_sel_kebutuhan(r)}</td></tr>")
    isi += "</table></div>"
    if not rows:
        isi += "<p class='muted'>Tidak ada lead yang cocok dengan filter ini.</p>"
    isi += ("<h2>Tambah database sendiri</h2>"
            f"<form method='post' action='{dengan_token('/api/import-csv')}' "
            "enctype='multipart/form-data'>"
            "<label for='csv'>Berkas CSV (maks 5 MB)</label>"
            "<input type='file' id='csv' name='csv' accept='.csv' required>"
            "<label for='sumber'>Nama sumber (asal grup)</label>"
            "<input type='text' id='sumber' name='sumber' value='csv'>"
            "<p><button class='btn btn-primary' type='submit'>Impor CSV</button></p></form>"
            f"<p><a href='{dengan_token('/api/export?scope=semua')}'>Unduh CSV (semua lead)</a></p>")
    return isi






# ---------------- lisensi tahunan (R19 L1–L3) ----------------

_BULAN_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli",
             "Agustus", "September", "Oktober", "November", "Desember"]


def _format_tanggal_id(d) -> str:
    """Tanggal -> '4 Desember 2026' (nama bulan Indonesia, tanpa locale)."""
    if d is None:
        return "-"
    try:
        return f"{d.day} {_BULAN_ID[d.month - 1]} {d.year}"
    except Exception:
        return str(d)


def _status_lisensi_akun(cookie_header: str | None) -> dict:
    """Status lisensi untuk sesi ini (owner bypass lewat nama akun)."""
    return lisensi_mod.status_lisensi(akun_sesi=_sesi_akun(cookie_header))


def _butuh_aktivasi(cookie_header: str | None) -> bool:
    """True bila Studio wajib menampilkan layar aktivasi (bukan halaman
    yang diminta). Gagal baca status apa pun -> jangan kunci Studio."""
    try:
        return lisensi_mod.halaman_aktivasi_perlu(
            _status_lisensi_akun(cookie_header))
    except Exception:
        return False


def _banner_lisensi(st: dict) -> str:
    """Banner dashboard soal lisensi: kedaluwarsa / pengingat H-30.
    Owner tidak kena banner."""
    if not st or st.get("alasan") == "owner":
        return ""
    if not st["aktif"] and st.get("alasan") == "kedaluwarsa":
        return ("<div class='card'><strong>"
                f"{esc(lisensi_mod.nama_lisensi(st.get('tier')))} kedaluwarsa "
                f"pada "
                f"{esc(_format_tanggal_id(st.get('kedaluwarsa')))} — "
                "perpanjang untuk memakai tool lagi.</strong> "
                "<a class='btn' href='/lisensi'>Perpanjang lisensi</a></div>")
    if (st["aktif"] and st.get("perlu_perpanjang")
            and st.get("sisa_hari") is not None):
        return ("<div class='card'><strong>Lisensi habis dalam "
                f"{st['sisa_hari']} hari — perpanjang sebelum "
                f"{esc(_format_tanggal_id(st.get('kedaluwarsa')))}.</strong> "
                "<a class='btn' href='/lisensi'>Perpanjang lisensi</a></div>")
    return ""


def _pesan_kode_gagal(teks_galat: str) -> str:
    """Galat simpan_kode -> pesan bahasa biasa (bukan traceback)."""
    if "dicabut" in teks_galat:
        return ("Kode itu sudah dicabut — hubungi kami lewat WhatsApp "
                "di bawah untuk kode baru.")
    if "palsu" in teks_galat:
        return ("Kode itu tidak cocok dengan catatan kami — periksa lagi "
                "tempelan kodenya, lalu coba lagi.")
    if "kunci" in teks_galat:
        return "Pemeriksaan lisensi belum siap — coba lagi nanti atau hubungi kami."
    return ("Kode itu tidak dikenal — periksa lagi tempelan kodenya, "
            "lalu coba lagi.")


def _akun_owner(cookie_header: str | None) -> bool:
    """True bila sesi ini milik akun owner (Patria).

    BATAS JUJUR (R42): Studio hanya mengenal NAMA akun BINDER dari
    sesi cookie — email akun TIDAK PERNAH lewat sini. Gate dashboard
    pembayaran ini membuktikan "akun owner", BUKAN "email
    wijaya.patria@gmail.com". Pembuktian email butuh Studio memvalidasi
    sesi BINDER ke auth-api BINDER dan membaca klaim email — plumbing
    itu belum ada (tindak lanjut R15).
    """
    akun = _sesi_akun(cookie_header)
    return bool(akun and akun.strip().lower()
                == lisensi_mod.owner_akun().lower())


def _format_waktu_id(iso: str | None) -> str:
    """ISO waktu WIB -> '6 Des 2026, 19:05 WIB' (tanpa locale)."""
    if not iso:
        return "-"
    try:
        dt = datetime.fromisoformat(iso)
        bulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu",
                 "Sep", "Okt", "Nov", "Des"][dt.month - 1]
        return f"{dt.day} {bulan} {dt.year}, {dt.hour:02d}:{dt.minute:02d} WIB"
    except Exception:
        return str(iso)


_PESAN_BUKAN_OWNER = ("<p>Halaman ini hanya untuk operator CRM Studio. "
                      "Masuk dulu dengan akun BINDER owner di "
                      "<a href='/masuk'>halaman Masuk</a>.</p>")


def _notifikasi_konfirmasi_bayar(rec: dict, isi_bukti: bytes | None,
                                 nama_bukti: str | None,
                                 kirim_teks=None,
                                 kirim_media=None) -> tuple[str, str]:
    """Kirim notifikasi WA otomatis ke Patria sesudah pengajuan bayar
    tersimpan (R42b, vonis 6 Des 2026 ~23:50 WIB): satu tombol
    "Kirim konfirmasi bayar" memicu kirim ini dari server lewat sesi
    WAHA crm-pilot. Pesan dikirim DARI akun operator CRM, bukan dari
    WhatsApp pembeli (halaman web tidak bisa mengirim dari WA pembeli
    tanpa sesinya) — kontak pembeli dicantumkan di isi pesan.
    Best-effort: TIDAK PERNAH menggagalkan pengajuan (pengajuan sudah
    tersimpan sebelum fungsi ini dipanggil). Return ("terkirim"|"gagal",
    info). Bila teks terkirim tapi media gagal, status tetap "gagal"
    (bukti belum sampai) supaya pembeli mendapat tautan cadangan."""
    kirim_teks = kirim_teks or channels_mod.kirim_teks_waha
    kirim_media = kirim_media or channels_mod.kirim_media_waha
    teks = bayar_mod.teks_notifikasi(rec)
    try:
        ok, info = kirim_teks(bayar_mod.NOMOR_WA_NOTIFIKASI, teks)
    except Exception as e:  # noqa: BLE001 — kegagalan jaringan = gagal
        ok, info = False, f"WAHA tidak bisa dihubungi: {e}"
    if not ok:
        bayar_mod.tandai_notif_wa(rec["ref"], "gagal")
        return "gagal", info
    if isi_bukti and nama_bukti:
        try:
            ok2, info2 = kirim_media(bayar_mod.NOMOR_WA_NOTIFIKASI,
                                      isi_bukti, nama_bukti, teks)
        except Exception as e:  # noqa: BLE001 — sama seperti di atas
            ok2, info2 = False, f"WAHA tidak bisa dihubungi: {e}"
        if not ok2:
            bayar_mod.tandai_notif_wa(rec["ref"], "gagal")
            return "gagal", info2
    bayar_mod.tandai_notif_wa(rec["ref"], "terkirim")
    return "terkirim", info


def hal_panggilan(q: dict | None = None) -> str:
    """Daftar panggilan suara (R48 Tahap 2): satu baris per percobaan
    telepon dari tabel `panggilan_suara`, terbaru dulu, filter hasil.
    Rekaman diputar lewat /rekaman-suara/<nama> (pemutar audio HTML5).
    Kolom: waktu, lead, jalur, status, hasil, durasi, ringkasan, rekaman.
    """
    q = q or {}
    hasil_pilih = (q.get("hasil") or [""])[0]
    opsi_hasil = ["", "janji_temu", "minat", "minta_telepon_balik",
                  "menolak", "tidak_dijawab", "gagal_teknis", "transfer"]
    where = ""
    if hasil_pilih:
        where = "WHERE p.hasil = %s" % db.esc(hasil_pilih)
    rows = db.query(
        "SELECT p.*, l.nama, l.kota FROM panggilan_suara p "
        "LEFT JOIN leads l ON l.id = p.lead_id %s "
        "ORDER BY p.dibuat DESC LIMIT 200" % where)
    isi = "<h2>Panggilan suara</h2>"
    isi += ("<form class='filter' method='get' action='/panggilan'>"
            "<label>Hasil "
            "<select name='hasil'>")
    for o in opsi_hasil:
        sel = " selected" if o == hasil_pilih else ""
        label = "Semua" if not o else o.replace("_", " ")
        isi += f"<option value='{o}'{sel}>{label}</option>"
    isi += ("</select></label> "
            "<button class='btn btn-primary' type='submit'>Tampilkan</button> "
            f"<a href='{dengan_token('/panggilan')}'>Reset</a></form>")
    isi += ("<p>%d panggilan (terbaru dulu).</p>" % len(rows))
    isi += ("<table><thead><tr><th>Waktu</th><th>Lead</th><th>Jalur</th>"
            "<th>Status</th><th>Hasil</th><th>Durasi</th><th>Ringkasan</th>"
            "<th>Rekaman</th></tr></thead><tbody>")
    for r in rows:
        nama_rekaman = ""
        if r.get("rekaman_path"):
            nama_rekaman = Path(r["rekaman_path"]).name
        rekaman_html = ""
        if nama_rekaman:
            rekaman_html = (
                f"<audio controls preload='none' "
                f"src='/rekaman-suara/{esc(nama_rekaman)}'></audio>")
        durasi = r.get("durasi_detik")
        isi += ("<tr><td>%s</td><td>%s<br><small>%s%s</small></td>"
                "<td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td>"
                "<td>%s</td></tr>"
                % (esc(str(r.get("dibuat") or "")[:19]),
                   esc(r.get("nama") or "-"),
                   esc(r.get("nomor") or ""),
                   (" — " + esc(r.get("kota"))) if r.get("kota") else "",
                   esc(r.get("jalur") or ""),
                   esc(r.get("status") or ""),
                   esc(r.get("hasil") or "-"),
                   ("%s dtk" % durasi) if durasi is not None else "-",
                   esc(r.get("ringkasan") or ""),
                   rekaman_html))
    isi += "</tbody></table>"
    return isi


def hal_lisensi(pesan: str | None = None, st: dict | None = None,
               ref_baru: str | None = None,
               info_kode: dict | None = None,
               wa_gagal: bool = False,
               tautan_wa: str | None = None) -> str:
    """Layar Aktivasi Lisensi (R19 L1 + R42): tiga kartu paket sesuai
    contoh lampiran (vonis Patria 6 Des 2026), kotak pembayaran,
    form Konfirmasi Pembayaran (paket + kontak + pesan + bukti),
    form tempel kode, dan form cek kode lewat nomor referensi.
    R42b: SATU tombol aksi di kotak konfirmasi ("Kirim konfirmasi
    bayar") — tombol WhatsApp terpisah DIHAPUS (vonis 6 Des 2026
    ~23:50 WIB); pengiriman WA kini otomatis dari server sesudah
    pengajuan tersimpan. `wa_gagal` + `tautan_wa`: bila notifikasi WA
    otomatis gagal, tampilkan pemberitahuan jujur + tautan wa.me
    cadangan (satu-satunya tempat tautan itu muncul)."""
    isi = ""
    if pesan:
        isi += f"<div class='card'><strong>{esc(pesan)}</strong></div>"
    if ref_baru:
        isi += ("<div class='card'><h2>Konfirmasi diterima</h2>"
                "<p>Simpan nomor referensi ini — dipakai untuk melihat "
                "kode lisensimu sesudah pembayaran terverifikasi:</p>"
                f"<p class='ref-besar'>{esc(ref_baru)}</p>"
                "<p>Kami periksa bukti pembayaranmu; kode lisensi tampil "
                "di bawah (Cek kode lisensi saya) sesudah terverifikasi."
                "</p>")
        if wa_gagal and tautan_wa:
            isi += ("<p><strong>Konfirmasi tersimpan, tapi notifikasi "
                    "WhatsApp ke kami gagal terkirim</strong> — pengajuanmu "
                    "sudah masuk dan tetap kami periksa. Bila mau, kamu "
                    "tetap bisa memberi tahu kami lewat tautan ini:</p>"
                    f"<p><a class='btn-wa' href='{esc(tautan_wa)}'>"
                    "Konfirmasi via WhatsApp (085743232808)</a></p>")
        isi += "</div>"
    if info_kode:
        isi += ("<div class='card'><h2>Kode lisensimu</h2>"
                f"<p>{esc(lisensi_mod.nama_lisensi(info_kode['tier']))} — "
                "berlaku sampai "
                f"{esc(_format_tanggal_id(info_kode['kedaluwarsa']))}.</p>"
                f"<p class='kode-lisensi'>{esc(info_kode['kode'])}</p>"
                "<p>Tempel kode itu di bawah (Tempel kode lisensi) untuk "
                "mengaktifkan Studio.</p></div>")
    if st is None:
        try:
            st = lisensi_mod.status_lisensi()
        except Exception:
            st = {"aktif": False, "tier": None, "alasan": "tidak-ada"}
    if st.get("aktif"):
        isi += "<div class='card'><strong>Lisensi aktif</strong> — "
        isi += esc(lisensi_mod.nama_lisensi(st.get("tier")))
        if st.get("kedaluwarsa"):
            isi += (", berlaku sampai "
                    + esc(_format_tanggal_id(st["kedaluwarsa"])))
        isi += ".</div>"
    elif st.get("alasan") == "kedaluwarsa":
        isi += ("<div class='card'><strong>"
                f"{esc(lisensi_mod.nama_lisensi(st.get('tier')))} kedaluwarsa "
                f"pada "
                f"{esc(_format_tanggal_id(st.get('kedaluwarsa')))} — "
                "perpanjang untuk memakai tool lagi.</strong></div>")
    # Judul hero (vonis Patria 6 Des 2026 ~23:55 WIB): Consumer Need
    # First — manfaat untuk pembeli dulu, di atas kartu paket.
    isi += ("<h2 class='judul-hero'>CRM Studio Cari Lead, Kirim "
            "Follow-up, Sampai Closing</h2>"
            "<p class='subjudul-hero'>Dapatkan leads dari Google Maps, dan "
            "Social Media lalu dikejar otomatis sampai closing.</p>")
    # --- Pilih paket (R42, contoh lampiran) ---
    isi += ("<form method='post' action='/lisensi' "
            "enctype='multipart/form-data'>"
            "<input type='hidden' name='aksi' value='konfirmasi_bayar'>"
            "<div class='card'><h2>Pilih Paket Lisensi Anda</h2>"
            "<div class='grid-paket'>")
    for tier in ("C", "B", "A"):
        harga = lisensi_mod.HARGA[tier]
        harga_teks = "Rp " + f"{harga:,}".replace(",", ".")
        batas = lisensi_mod.TIER_BATAS[tier]
        nama = lisensi_mod.nama_lisensi(tier)
        nama_paket = nama.replace("Lisensi ", "")
        dipilih = " checked" if tier == "B" else ""
        kelas = "paket-card paket-dipilih" if tier == "B" else "paket-card"
        lencana = ("<span class='lencana-best'>Best Price</span>"
                   if tier == "B" else "")
        isi += (f"<label class='{kelas}' data-tier='{tier}'>{lencana}"
                f"<input type='radio' name='tier' value='{tier}'{dipilih}>"
                f"<h3>{esc(nama)} - {harga_teks}/tahun</h3>"
                f"<p>{batas} akun untuk tiap channel.</p>"
                "<span class='paket-tombol'>Pilih ✓</span></label>")
    isi += "</div></div>"
    rekening = esc(lisensi_mod.REKENING_PEMBAYARAN).replace("\n", "<br>")
    pesan_default = {
        t: (f"Saya Memesan CRM Studio paket "
            f"{lisensi_mod.nama_lisensi(t).replace('Lisensi ', '')} "
            "berikut bukti pembayarannya.")
        for t in ("C", "B", "A")}
    # R42b: grid 2 kolom simetris (baris atas: Pembayaran + Konfirmasi).
    isi += ("<div class='grid-lisensi-bawah'>"
            "<div class='card seksi-campaign'><h2>Pembayaran</h2>"
            "<p>Transfer sesuai harga paket yang kamu pilih ke:</p>"
            f"<p><strong>{rekening}</strong></p></div>"
            "<div class='card seksi-campaign'><h2>Konfirmasi Pembayaran</h2>"
            "<label for='bukti_bayar'>Attach Bukti Pembayaran</label>"
            "<input type='file' id='bukti_bayar' name='bukti' "
            "accept='image/*,.pdf' required>"
            "<label for='kontak_bayar'>Nomor Whatsapp Aktif</label>"
            "<input type='text' id='kontak_bayar' name='kontak' "
            "placeholder='contoh: 0812xxxx atau nama@email.com' required>"
            "<label for='pesan_bayar'>Pesan</label>"
            f"<textarea id='pesan_bayar' name='pesan' rows='3'>{esc(pesan_default['B'])}</textarea>"
            "<p><button class='btn btn-primary' type='submit'>"
            "Kirim konfirmasi bayar</button></p>"
            "</div></div></form>")
    isi += ("""
<script>
(function(){var radios=document.querySelectorAll("input[name='tier']");
var pesan={C:%s,B:%s,A:%s};
function terap(){var t='B';radios.forEach(function(r){if(r.checked)t=r.value;
var kartu=r.closest('.paket-card');if(kartu){kartu.classList.toggle('paket-dipilih',r.checked);}});
var area=document.getElementById('pesan_bayar');if(area){area.value=pesan[t];}}
radios.forEach(function(r){r.addEventListener('change',terap);});})();
</script>""" % (json.dumps(pesan_default["C"]), json.dumps(pesan_default["B"]),
                 json.dumps(pesan_default["A"])))
    # R42b: baris bawah grid 2 kolom — Tempel kode | Cek kode.
    isi += ("<div class='grid-lisensi-bawah'>"
            "<div class='card'><h2>Tempel kode lisensi</h2>"
            "<form method='post' action='/lisensi'>"
            "<label for='kode_lisensi'>Kode lisensi</label>"
            "<input type='text' id='kode_lisensi' name='kode' "
            "placeholder='CRM-A-...' required>"
            "<p><button class='btn btn-primary' type='submit'>"
            "Aktifkan lisensi</button></p></form></div>"
            "<div class='card'><h2>Cek kode lisensi saya</h2>"
            "<p>Sudah bayar dan sudah diverifikasi? Masukkan nomor "
            "referensi dari konfirmasimu + kontak yang sama untuk "
            "melihat kode lisensimu.</p>"
            "<form method='post' action='/lisensi'>"
            "<input type='hidden' name='aksi' value='cek_kode'>"
            "<label for='ref_cek'>Nomor referensi</label>"
            "<input type='text' id='ref_cek' name='ref' "
            "placeholder='PB-20261206-XXXX' required>"
            "<label for='kontak_cek'>Nomor WhatsApp atau email</label>"
            "<input type='text' id='kontak_cek' name='kontak' required>"
            "<p><button class='btn btn-primary' type='submit'>"
            "Lihat kode saya</button></p></form></div></div>")
    return isi


def hal_pembayaran(pesan: str | None = None) -> str:
    """Dashboard Pembayaran (R42, khusus owner): daftar pengajuan,
    lihat bukti, tombol Verifikasi (terbitkan kode) + Tolak."""
    semua = bayar_mod.daftar_pengajuan()
    menunggu = sum(1 for d in semua if d.get("status") == "menunggu")
    terverifikasi = sum(1 for d in semua
                        if d.get("status") == "terverifikasi")
    ditolak = sum(1 for d in semua if d.get("status") == "ditolak")
    isi = ""
    if pesan:
        isi += f"<div class='card'><strong>{esc(pesan)}</strong></div>"
    isi += (f"<p>{menunggu} menunggu · {terverifikasi} terverifikasi · "
            f"{ditolak} ditolak.</p>")
    isi += ("<p>Tekan Verifikasi untuk menerbitkan kode lisensi "
            "(Ed25519, format CRM-&lt;TIER&gt;-...) sesuai paket yang "
            "dibeli. Kode tampil di baris pengajuan dan bisa dilihat "
            "pembeli lewat nomor referensinya.</p>")
    if not semua:
        isi += "<div class='card'><p>Belum ada pengajuan pembayaran.</p></div>"
        return isi
    for d in semua:
        nama = lisensi_mod.nama_lisensi(d.get("tier"))
        harga_teks = "Rp " + f"{lisensi_mod.HARGA.get(d.get('tier'), 0):,}".replace(",", ".")
        status = d.get("status") or "menunggu"
        kelas = {"menunggu": "badge-menunggu",
                 "terverifikasi": "badge-terverifikasi",
                 "ditolak": "badge-ditolak"}.get(status, "badge-menunggu")
        isi += (f"<div class='card'><h2>{esc(d.get('ref'))} — {esc(nama)}"
                f" <span class='badge-status {kelas}'>{esc(status)}</span></h2>"
                f"<p>{esc(_format_waktu_id(d.get('waktu')))} · {harga_teks} / tahun"
                f" · kontak: {esc(d.get('kontak'))}</p>")
        if d.get("pesan"):
            isi += f"<p>Pesan: {esc(d.get('pesan'))}</p>"
        if d.get("notif_wa") == "gagal":
            isi += ("<p><strong>Notifikasi WA gagal</strong> — konfirmasi "
                    "tersimpan tapi pesan otomatis ke Patria tidak "
                    "terkirim; pembeli diberi tautan wa.me cadangan.</p>")
        if d.get("bukti"):
            isi += (f"<p>Bukti: <a href='/pembayaran/bukti/{esc(d.get('ref'))}' "
                    f"target='_blank'>{esc(d.get('bukti_asli') or d.get('bukti'))}</a></p>")
        if status == "terverifikasi" and d.get("kode"):
            isi += (f"<p>Kode: <span class='kode-lisensi'>{esc(d.get('kode'))}</span></p>")
            if d.get("kedaluwarsa"):
                isi += ("<p>Berlaku sampai "
                        f"{esc(_format_tanggal_id(datetime.fromisoformat(d['kedaluwarsa']).date()))}.</p>")
        if status == "ditolak" and d.get("alasan_tolak"):
            isi += f"<p>Alasan tolak: {esc(d.get('alasan_tolak'))}</p>"
        if status == "menunggu":
            isi += (f"<form method='post' action='/api/pembayaran/verifikasi'>"
                    f"<input type='hidden' name='ref' value='{esc(d.get('ref'))}'>"
                    "<p><button class='btn btn-primary' type='submit'>"
                    "Verifikasi + terbitkan kode</button></p></form>"
                    f"<form method='post' action='/api/pembayaran/tolak'>"
                    f"<input type='hidden' name='ref' value='{esc(d.get('ref'))}'>"
                    "<label for='alasan-" + esc(d.get("ref")) + "'>Alasan tolak (opsional)</label>"
                    f"<input type='text' id='alasan-{esc(d.get('ref'))}' name='alasan'>"
                    "<p><button class='btn' type='submit'>Tolak</button></p></form>")
        isi += "</div>"
    return isi


def hal_dashboard(q: dict | None = None, akun_sesi: str | None = None) -> str:
    """Dashboard = grafik visual (R25/R27, vonis Patria 5 Des 2026).

    R27 (~15:54 WIB): tiga kolom workspace (Database picker, Window
    chat + Balasan masuk, Campaign) DIHAPUS dari Dashboard — ketiganya
    sudah punya menu sendiri (/database, /funnel + /inbox + /leads,
    /campaigns) dan rail menautkannya langsung. R34 (~16:17 WIB):
    strip ringkasan funnel juga DIHAPUS — angkanya sudah tampil di
    kartu grafik. Yang tersisa: empat grafik visual, lalu tabel
    Kinerja campaign + CTA (ringkasan, tautan ke detail campaign).
    Banner lisensi (R19): kedaluwarsa / pengingat H-30 tampil di atas."""
    q = q or {}
    onb = baca_onboarding()
    banner_lisensi = ""
    try:
        banner_lisensi = _banner_lisensi(
            lisensi_mod.status_lisensi(akun_sesi=akun_sesi))
    except Exception:
        banner_lisensi = ""
    banner = ""
    if not onb.get("selesai"):
        banner = ("<div class='card'><strong>Selamat datang di CRM Studio</strong> — "
                  "selesaikan Pengaturan Profile 3 langkah dulu: sambungkan WhatsApp, "
                  "ceritakan usahamu, lalu dapatkan lead pertamamu. "
                  "<a class='btn btn-primary' href='/onboarding'>Mulai Pengaturan Profile</a></div>")
    # R34 (vonis Patria 5 Des 2026 ~16:17 WIB): strip "Ringkasan funnel"
    # DIHAPUS dari Dashboard — varian berpersentase + tautan "Lihat
    # tabel funnel lengkap" ikut hilang bersama stripnya. Angkanya
    # tetap tampil di kartu grafik (Status leads, Outreach, Jumlah
    # dan asal database); tombol "Lihat database" di kartu Jumlah
    # dan asal database tetap ada.
    isi = banner_lisensi + banner
    isi += grafik_dashboard()
    isi += "<h2>Kinerja campaign + CTA</h2><table><tr><th>Campaign</th><th>Channel</th>" \
           "<th>Status</th><th class='num'>Terkirim</th><th class='num'>Dibalas</th>" \
           "<th class='num'>Warm</th><th class='num'>Hot</th></tr>"
    for r in kinerja_campaign():
        isi += (f"<tr><td><a href=\"{dengan_token('/campaigns/' + r['id'])}\">{esc(r['nama'])}</a></td>"
                f"<td>{esc(r['channel'])}</td><td>{esc(r['status'])}</td>"
                f"<td class='num'>{r['terkirim']}</td><td class='num'>{r['dibalas']}</td>"
                f"<td class='num'>{r['warm']}</td><td class='num'>{r['hot']}</td></tr>")
    isi += "</table>"
    cta = kinerja_cta()
    if cta:
        isi += "<h2>CTA yang paling mengubah stage</h2><table><tr><th>CTA</th>" \
               "<th>Stage</th><th class='num'>Lead</th></tr>"
        for r in cta:
            isi += (f"<tr><td>{esc(r['cta'])}</td><td>{esc(r['kategori'])}</td>"
                    f"<td class='num'>{r['j']}</td></tr>")
        isi += "</table>"
    return isi

def hal_campaigns() -> str:
    isi = (f"<p class='muted'>Campaign dibuat dari halaman "
           f"<a href='{dengan_token('/segmen')}'>Segmen</a> "
           f"(tombol “Buat campaign dari segmen ini”).</p>"
           "<table><tr><th>Campaign</th><th>Segmen</th><th>Channel</th>" \
           "<th>Status</th><th>Approval batch</th></tr>")
    for c in daftar_campaign():
        aturan = c.get("aturan") or {}
        appr = "Ya" if aturan.get("batch_disetujui") else "Belum"
        chans = ", ".join(c.get("channels") or [c["channel"]])
        isi += (f"<tr><td><a href=\"/campaigns/{c['id']}\">{esc(c['nama'])}</a></td>"
                f"<td>{esc(c.get('segmen') or '')}</td><td>{esc(chans)}</td>"
                f"<td>{esc(c['status'])}</td><td>{appr}</td></tr>")
    isi += "</table>"
    return isi


def hal_campaign_detail(cid: str) -> str:
    c = db.query_one("SELECT c.*, s.nama AS segmen FROM campaigns c "
                     "LEFT JOIN segments s ON s.id = c.segment_id "
                     "WHERE c.id = %s" % db.esc(cid))
    if c is None:
        return "<p>Campaign tidak ditemukan.</p>"
    aturan = c.get("aturan") or {}
    disetujui = bool(aturan.get("batch_disetujui"))
    pid = pid_runner(cid)
    isi = (f"<p>Segmen: {esc(c.get('segmen') or '-')} | Channel: "
           f"{esc(', '.join(c.get('channels') or [c['channel']]))} | "
           f"Status: <strong>{esc(c['status'])}</strong> | "
           f"Runner: {'jalan (PID ' + str(pid) + ')' if pid else 'tidak jalan'}</p>")
    # G3 — pengirim: dropdown akun channel ini + rotasi otomatis + caps per akun.
    akun_channel = channels_mod.daftar_akun(c["channel"])
    akun_terpilih = c.get("akun_operator_id")
    # Grid 2 kolom (vonis Patria 5 Des 2026 ~13:30 WIB): Pengirim +
    # Arahan berdampingan; Approval membentang penuh (tabel 20 pesan
    # butuh lebar); Kendali + Draf berdampingan; kedua log berdampingan.
    isi += "<div class='grid-campaign'>"
    isi += ("<div class='seksi-campaign'><h2>Pengirim</h2>"
            f"<form method='post' action='/api/campaigns/{cid}/pengirim'>"
            f"<label for='akun_pengirim'>Kirim dari akun</label>"
            f"<select id='akun_pengirim' name='akun_operator_id'>"
            f"<option value=''>Default channel "
            f"({esc((channels_mod.akun_default(c['channel']) or {}).get('handle', '-'))})</option>")
    for a in akun_channel:
        sel = " selected" if akun_terpilih == a["id"] else ""
        isi += (f"<option value='{a['id']}'{sel}>{esc(a.get('nama_tampilan') or a['handle'])} "
                f"— {esc(a['handle'])} ({esc(a['status'])})</option>")
    isi += ("</select>"
            "<label><input type='checkbox' name='rotasi' value='on'"
            + (" checked" if c.get("rotasi_akun") else "")
            + "> Rotasi otomatis antar akun (akun yang cap hariannya tercapai dilewati)</label>"
            "<p><button class='btn btn-primary' type='submit'>Simpan pengirim</button></p>"
            "</form>")
    if akun_channel:
        isi += "<p>Caps hari ini per akun: " + ", ".join(
            f"{esc(a.get('nama_tampilan') or a['handle'])}: "
            f"{cap.get('terpakai', '-')}/{cap.get('cap', '-')}"
            for a, cap in ((a, next((x for x in caps_mod.caps_per_akun(c['channel'])
                                     if x['id'] == a['id']), {}))
                           for a in akun_channel)) + "</p>"
    isi += "</div>"
    isi += ("<div class='seksi-campaign'><h2>Arahan Campaign</h2><form method='post' "
            f"action='/api/campaigns/{cid}/arahan'>"
            f"<label for='arahan'>Arahan umum untuk campaign ini "
            f"(brief bagi penyusun draf)</label>"
            f"<textarea id='arahan' name='arahan'>{esc(c.get('arahan') or '')}</textarea>"
            f"<p><button class='btn btn-primary' type='submit'>Simpan Arahan</button></p></form></div>")
    isi += "<div class='seksi-campaign span-2'>" + kartu_approval(cid, c) + "</div>"
    mode = "kirim nyata" if disetujui else "dry-run (batch belum disetujui)"
    isi += (f"<div class='seksi-campaign'><h2>Kendali</h2><p>Mode Jalankan saat ini: <strong>{mode}</strong></p>"
            f"<form method='post' action='/api/campaigns/{cid}/start' "
            f"style='display:inline'>"
            f"<button class='btn btn-primary' type='submit'>Jalankan</button></form> "
            f"<form method='post' action='/api/campaigns/{cid}/stop' "
            f"style='display:inline'>"
            f"<button class='btn btn-danger' type='submit'>Berhenti</button></form> "
            f"<form method='post' action='/api/campaigns/{cid}/batch-berikutnya' "
            f"style='display:inline'>"
            f"<button class='btn' type='submit'>Next Batch</button></form> "
            f"<a class='btn' href='{dengan_token('/cari-lead')}'>Add Database</a>"
            f"<p class='muted'>Next Batch membuat {UKURAN_BATCH} draf berikutnya "
            f"(status draf — wajib disetujui dulu). Add Database membuka "
            f"Cari lead baru; lead baru masuk database dan perlu masuk "
            f"segmen supaya ikut batch berikutnya.</p></div>")
    isi += (f"<div class='seksi-campaign'><h2>Draf</h2>"
            f"<p>Draf pesan batch pertama — lihat isi draf atau buat draf baru.</p>"
            f"<p><a class='btn' href='{dengan_token('/campaigns/' + cid + '/draf')}'>"
            f"Lihat / Buat Draf</a></p></div>")
    # R27 (vonis Patria 5 Des 2026 ~15:54 WIB): seksi Media pindah ke
    # sini dari kolom kanan Dashboard yang dihapus — unggah + daftar +
    # hapus media tetap ada di menu Campaign sendiri, bukan duplikat
    # Dashboard. `next` kembali ke halaman detail ini.
    media = daftar_media(cid)
    isi += "<div class='seksi-campaign'><h2>Media yang akan disebarkan</h2>"
    if not media:
        isi += "<p class='muted'>Belum ada media untuk campaign ini.</p>"
    for m in media:
        url_media = dengan_token("/media/" + cid + "/" + quote(m["nama_file"]))
        url_hapus = dengan_token("/api/media/" + m["id"] + "/delete")
        isi += (f"<p>{esc(m['jenis'])} — <a href='{url_media}'>"
                f"{esc(m['nama_file'])}</a> "
                f"<span class='muted'>({m['ukuran']} byte, {fmt_waktu(m['dibuat'])})</span> "
                f"<form method='post' action='{url_hapus}' "
                f"style='display:inline'>"
                f"<input type='hidden' name='next' value='{dengan_token('/campaigns/' + cid)}'>"
                f"<button class='btn' type='submit'>Hapus</button></form></p>")
    isi += (f"<form method='post' action='{dengan_token(f'/api/campaigns/{cid}/media')}' "
            "enctype='multipart/form-data'>"
            "<label for='media'>Unggah media (gambar/video/dokumen, maks 10 MB)</label>"
            "<input type='file' id='media' name='media' required>"
            f"<input type='hidden' name='next' value='{dengan_token('/campaigns/' + cid)}'>"
            "<p><button class='btn btn-primary' type='submit'>Unggah Media</button></p></form>"
            "<p class='muted'>Catatan: runner saat ini mengirim teks saja — "
            "pengiriman media (gambar/dokumen) lewat WAHA masih backlog, "
            "bukan diklaim sudah jalan.</p></div>")
    slug = "".join(ch if ch.isalnum() else "-" for ch in c["nama"].lower())
    isi += ("<div class='seksi-campaign'><details><summary>Lihat log runner</summary><pre>" +
            esc(ekor_log(BASE / "data" / f"studio-runner-{slug}.log")) + "</pre></details></div>")
    isi += ("<div class='seksi-campaign'><details><summary>Lihat log kirim</summary><pre>" +
            esc(ekor_log(runner_mod.log_path(c["nama"]))) + "</pre></details></div>")
    isi += "</div>"
    return isi


def hal_cari_lead() -> str:
    """Tahap 1 — Cari lead baru (G2). Kartu per sumber; hanya sumber yang
    lolos spike yang punya formulir. Pencarian jalan di latar (job) supaya
    UI tidak menggantung; progres dipolling dari halaman job."""
    isi = ("<p>Cari akun / tempat usaha PUBLIK, bukan pengikut sendiri. "
           "Hasil tampil dulu sebagai pratinjau — yang dicentang saja yang "
           "disimpan ke database. Pencarian berjalan di latar; halaman job "
           "menampilkan progresnya.</p>")
    # Fase 4 B-9: tujuan + alat ekspor dari onboarding dipakai sebagai
    # default — saran kata kunci mengikuti kategori usaha klien.
    onb = baca_onboarding()
    saran_kunci = {"Kuliner": "resto", "Retail": "toko",
                   "Klinik": "klinik", "Hotel": "hotel"}.get(
                       onb.get("kategori") or "", "resto")
    if onb.get("tujuan"):
        isi += (f"<p class='muted'>Tujuanmu: {esc(onb['tujuan'])} — "
                f"saran pencarian pertama: “{saran_kunci} "
                f"{esc(onb.get('kota') or 'Surabaya')}”. "
                f"Alat ekspor: {esc(onb.get('alat_ekspor') or 'CSV')}.</p>")
    # Fase 4 B-7: katalog flow — pasang satu klik.
    flows = flows_mod.daftar_flow()
    if flows:
        isi += "<h2>Flow siap pakai</h2>"
        for f in flows:
            isi += (f"<div class='card'><h2>{esc(f['nama'])}</h2>"
                    f"<p>{esc(f.get('deskripsi') or '')}</p>"
                    f"<p class='muted'>Sumber: {esc(f['sumber'])} · "
                    f"Kata kunci: {esc((f.get('parameter') or {}).get('keyword', ''))} · "
                    f"Kota: {esc((f.get('parameter') or {}).get('kota', ''))}</p>"
                    f"<form method='post' action='{dengan_token('/api/flow/pasang')}'>"
                    f"<input type='hidden' name='nama' value='{esc(f['nama'])}'>"
                    "<p><button class='btn btn-primary' type='submit'>"
                    "Pasang flow ini</button></p></form></div>")
    isi += ("<p><a class='btn' href='/enrichment'>Perkaya lead "
            "(preset Hemat / Resto lengkap)</a></p>")
    # R40: kartu Grup Telegram hidup bila sesi wizard terhubung (dropdown
    # grup + form scrape); bila belum, kartu menautkan ke wizard.
    tg_terhubung = tg_mod.status_wizard().get("terhubung")
    kartu = [
        ("maps", "Google Maps", "Cari tempat usaha dari Google Maps.",
         True, "kata kunci", "kota"),
        ("instagram", "Instagram",
         "Cari akun publik dari Instagram (akun sendiri dipakai untuk mencari).",
         True, "kata kunci / niche", "kota"),
        ("threads", "Threads",
         "Cari postingan publik dari Threads, lalu ambil penulisnya.",
         True, "kata kunci / niche", "kota"),
        ("tiktok", "TikTok",
         "Baca profil publik TikTok dari daftar username — TikTok tidak "
         "punya pencarian kata kunci tanpa login, jadi tulis username yang "
         "sudah dikenal (mis. dari Instagram/Threads).",
         True, "username (pisah koma, maks 10)", "kota"),
        ("fb_group", "Grup Facebook",
         "Tarik penulis + komentator postingan grup Facebook yang kamu kelola "
         "(hanya lingkaran sendiri). Mereka memberi nama + profil Facebook "
         "saja — tanpa telepon, jadi belum bisa disimpan sebagai lead "
         "sebelum ada nomor.",
         True, "grup", "jumlah postingan (maks 10)"),
        ("wa_group", "Grup WhatsApp",
         "Tarik peserta grup WhatsApp sesi operator crm-pilot. Peserta hanya "
         "memberi nomor (nama tidak tersedia dari WAHA); nomor yang sudah "
         "ada di database melengkapi lead itu, bukan duplikat (R20).",
         True, "grup", "jumlah peserta (maks 100)"),
        ("tg_group" if tg_terhubung else None, "Grup Telegram",
         "Tarik peserta grup Telegram sesi yang terhubung. Anggota umumnya "
         "tidak menampilkan nomor telepon (privasi Telegram) — yang "
         "terkumpul nama + username Telegram; baris tanpa nomor dicatat, "
         "belum bisa disimpan sebagai lead sebelum ada nomor."
         if tg_terhubung else
         "Belum disiapkan — buka wizard Telegram untuk menyambungkan akun "
         "(pindai kode QR atau masuk dengan kode login).",
         bool(tg_terhubung), "grup", "jumlah peserta (maks 100)"),
        (None, "Impor CSV",
         "Sudah tersedia — impor lewat kolom Database di Dashboard.",
         False, "", ""),
    ]
    for sumber, nama, ket, ada_form, lbl_kunci, lbl_kota in kartu:
        isi += f"<div class='card'><h2>{nama}</h2><p>{ket}</p>"
        if ada_form and sumber == "tiktok":
            isi += (f"<form method='post' action='{dengan_token('/api/cari-lead/mulai')}'>"
                    "<input type='hidden' name='sumber' value='tiktok'>"
                    f"<label for='usernames-tiktok'>{lbl_kunci}</label>"
                    "<input type='text' id='usernames-tiktok' name='usernames' "
                    "placeholder='gojekindonesia, kulinersurabaya' required>"
                    f"<label for='kota-tiktok'>{lbl_kota}</label>"
                    "<input type='text' id='kota-tiktok' name='kota' value='Surabaya'>"
                    "<p><button class='btn btn-primary' type='submit'>Cari lead</button></p></form>")
        elif ada_form and sumber in ("wa_group", "fb_group", "tg_group"):
            # R38/R40: dropdown grup dari sumber live (WAHA / facebook-cli /
            # Telethon); bila sumber tidak menjawab, tampilkan pesan, bukan
            # daftar kosong.
            try:
                daftar = (jobs_mod.daftar_grup_wa() if sumber == "wa_group"
                          else jobs_mod.daftar_grup_fb()
                          if sumber == "fb_group"
                          else jobs_mod.daftar_grup_tg())
            except SystemExit:
                daftar = []
            if daftar:
                opsi = "".join(
                    f"<option value='{esc(str(g['id']))}'>{esc(g['nama'])}"
                    f" ({g.get('jumlah') or '?'} anggota)</option>"
                    for g in daftar)
                isi += (f"<form method='post' action='{dengan_token('/api/cari-lead/mulai')}'>"
                        f"<input type='hidden' name='sumber' value='{sumber}'>"
                        f"<label for='grup-{sumber}'>Pilih grup</label>"
                        f"<select id='grup-{sumber}' name='group_id'>{opsi}</select>"
                        f"<label for='jml-{sumber}'>{lbl_kota}</label>"
                        f"<input type='text' id='jml-{sumber}' name='jumlah' "
                        f"value='{'50' if sumber in ('wa_group', 'tg_group') else '5'}'>"
                        f"<p><button class='btn btn-primary' type='submit'>Cari lead</button></p></form>")
                # R39e: daftar WA dari cache (belum 30 menit) — tombol
                # paksa satu fetch live, kembali ke halaman ini.
                if sumber == "wa_group":
                    isi += (f"<form method='post' action='{dengan_token('/api/grup/muat-ulang')}'>"
                            "<input type='hidden' name='sumber' value='wa_group'>"
                            "<input type='hidden' name='kembali' value='/cari-lead'>"
                            "<p><button class='btn' type='submit'>Muat ulang daftar grup</button></p></form>")
            else:
                isi += ("<p class='muted'>Daftar grup tidak bisa dimuat "
                        "sekarang — coba lagi nanti.</p>")
                if sumber == "wa_group":
                    isi += (f"<form method='post' action='{dengan_token('/api/grup/muat-ulang')}'>"
                            "<input type='hidden' name='sumber' value='wa_group'>"
                            "<input type='hidden' name='kembali' value='/cari-lead'>"
                            "<p><button class='btn' type='submit'>Muat ulang daftar grup</button></p></form>")
        elif ada_form:
            maks = 50 if sumber == "maps" else 10
            isi += (f"<form method='post' action='{dengan_token('/api/cari-lead/mulai')}'>"
                    f"<input type='hidden' name='sumber' value='{sumber}'>"
                    f"<label for='kw-{sumber}'>{lbl_kunci}</label>"
                    f"<input type='text' id='kw-{sumber}' name='keyword' "
                    f"value='{esc(saran_kunci) if sumber == 'maps' else ''}' required>"
                    f"<label for='kota-{sumber}'>{lbl_kota}</label>"
                    f"<input type='text' id='kota-{sumber}' name='kota' value='Surabaya'>"
                    f"<label for='jml-{sumber}'>Jumlah hasil (maks {maks})</label>"
                    f"<input type='text' id='jml-{sumber}' name='jumlah' value='{maks}'>"
                    f"<p><button class='btn btn-primary' type='submit'>Cari lead</button></p></form>")
        elif nama == "Impor CSV":
            isi += (f"<p><a class='btn' href='{dengan_token('/')}'>"
                    f"Ke Dashboard — impor CSV</a></p>")
        elif nama == "Grup Telegram":
            # R40: sesi belum terhubung — tautkan ke wizard, bukan blocker.
            isi += (f"<p><a class='btn-primary' href='{dengan_token('/telegram-wizard')}'>"
                    f"Buka wizard Telegram</a></p>")
        else:
            isi += "<p class='muted'>Belum bisa dipakai di fase ini.</p>"
        isi += "</div>"
    # R44: Custom Scrape — satu form per channel (target niche / @akun /
    # pengikut sendiri / lingkaran sendiri / grup FB) + filter kontak +
    # cap. Dijalankan sebagai job DB sumber "custom" (simpan otomatis);
    # anti-ban: akun tertaut sendiri, jeda 2-5 dtk, cap 200/job, volume
    # >50 wajib konfirmasi, jam aktif 08:00-21:00 WIB.
    isi += ("<h2>Custom Scrape</h2>"
            "<p>Scrape untuk akun tertentu — berdasarkan niche, follower "
            "atau interaksi dari sebuah akun, pengikut sendiri, atau "
            "lingkaran sendiri. Kontak (email/nomor) HANYA bisa didapat "
            "lewat enrichment sesudah scrape — filter di bawah bekerja "
            "sesudah enrichment, bukan saat scrape. Baris tanpa nomor "
            "telepon tetap tidak bisa jadi lead baru (aturan R20).</p>")
    for channel, nama_channel, opsi_target in (
            ("instagram", "Instagram",
             (("niche", "Niche (kata kunci)"),
              ("akun", "@akun — liker + komentator postingannya"),
              ("pengikut_sendiri", "Pengikut akun sendiri"))),
            ("threads", "Threads",
             (("niche", "Niche (kata kunci)"),
              ("akun", "@akun — liker + komentator postingannya"),
              ("pengikut_sendiri", "Pengikut akun sendiri"))),
            ("facebook", "Facebook",
             (("lingkaran", "Lingkaran sendiri (teman Facebook)"),
              ("grup", "Grup Facebook yang dikelola")))):
        opsi = "".join(
            f"<option value='{esc(v)}'>{esc(t)}</option>"
            for v, t in opsi_target)
        extra_grup = ""
        if channel == "facebook":
            # R44: target grup FB butuh group_id — dropdown grup yang
            # dikelola (sama seperti kartu Grup Facebook di atas).
            try:
                grup_fb = jobs_mod.daftar_grup_fb()
            except SystemExit:
                grup_fb = []
            if grup_fb:
                opsi_g = "".join(
                    f"<option value='{esc(str(g['id']))}'>{esc(g['nama'])}</option>"
                    for g in grup_fb)
                extra_grup = (f"<label for='grup-{channel}'>Grup Facebook "
                              "(untuk target grup)</label>"
                              f"<select id='grup-{channel}' name='group_id'>{opsi_g}</select>")
        isi += (f"<div class='card'><h2>{nama_channel}</h2>"
                f"<form method='post' action='{dengan_token('/api/cari-lead/mulai')}'>"
                "<input type='hidden' name='sumber' value='custom'>"
                f"<input type='hidden' name='channel' value='{channel}'>"
                f"<label for='target-{channel}'>Target</label>"
                f"<select id='target-{channel}' name='target_jenis'>{opsi}</select>"
                f"<label for='kw-{channel}'>Kata kunci niche / @akun target</label>"
                f"<input type='text' id='kw-{channel}' name='keyword' "
                "placeholder='resto Surabaya / @akun'>"
                f"{extra_grup}"
                f"<label for='kota-{channel}'>Kota</label>"
                f"<input type='text' id='kota-{channel}' name='kota' value='Surabaya'>"
                f"<label for='jml-{channel}'>Jumlah (maks 200)</label>"
                f"<input type='text' id='jml-{channel}' name='jumlah' value='10'>"
                "<p><label><input type='checkbox' name='hanya_email' value='1'> "
                "Hanya simpan yang punya email</label><br>"
                "<label><input type='checkbox' name='hanya_nomor' value='1'> "
                "Hanya simpan yang punya nomor WhatsApp</label><br>"
                "<label><input type='checkbox' name='konfirmasi_volume' value='1'> "
                "Saya sadar ini volume besar (wajib bila jumlah di atas 50)</label></p>"
                "<p class='muted'>Hanya jam 08:00–21:00 WIB. Jeda antar "
                "profil 2–5 detik. Bila platform membatasi akun, job "
                "berhenti — bukan retry membabi buta.</p>"
                "<p><button class='btn btn-primary' type='submit'>Mulai custom scrape</button></p></form></div>")
    # R44: LinkedIn — Studio TIDAK PERNAH me-request linkedin.com.
    # Form membangun URL pencarian dan membukanya di tab baru (sesi login
    # LinkedIn milik user); impor satu per satu via bookmarklet / tempel.
    isi += ("<h2>LinkedIn — cari di LinkedIn, impor satu per satu</h2>"
            "<p>Studio tidak mengakses LinkedIn sama sekali di sini: "
            "pencarian dibuka di tab LinkedIn milikmu sendiri, dan tiap "
            "profil masuk karena kamu sendiri yang memilih dan mengkliknya. "
            "Tidak ada scrape follower, tidak ada crawl daftar hasil — "
            "nol risiko banned dari sisi ini.</p>"
            "<div class='card'><h2>Cari di LinkedIn</h2>"
            f"<form method='post' action='{dengan_token('/api/linkedin/cari')}' target='_blank'>"
            "<label for='li-keywords'>Kata kunci niche / jabatan</label>"
            "<input type='text' id='li-keywords' name='keywords' "
            "placeholder='resto Surabaya' required>"
            "<label for='li-jabatan'>Jabatan (opsional — filter title)</label>"
            "<input type='text' id='li-jabatan' name='jabatan' "
            "placeholder='Owner'>"
            "<label for='li-lokasi'>Lokasi (opsional — dimasukkan ke kata kunci)</label>"
            "<input type='text' id='li-lokasi' name='lokasi' "
            "placeholder='Surabaya'>"
            "<p class='muted'>URL pencarian yang dibangun ditampilkan di "
            "tab LinkedIn yang terbuka — periksa sebelum memakai filter "
            "LinkedIn di sana.</p>"
            "<p><button class='btn btn-primary' type='submit'>Buka pencarian di LinkedIn</button></p></form></div>"
            "<div class='card'><h2>Impor satu profil (bookmarklet)</h2>"
            "<p>Pasang sekali: seret tautan di bawah ini ke bilah bookmark "
            "browsermu. Di halaman profil LinkedIn yang sedang kamu lihat, "
            "klik bookmark itu — tab Studio terbuka dengan data profil "
            "terisi; periksa, lalu tekan “Simpan lead”. Satu klik = satu lead.</p>"
            f"<p><a class='btn' href=\"{esc(li_mod.bookmarklet_js('http://127.0.0.1:3300'))}\">Impor ke CRM Studio</a></p>"
            "<p class='muted'>Bookmarklet hanya membaca data yang sudah "
            "tampil di halaman profil itu (nama, headline, lokasi). Bila "
            "Studio-mu bukan di 127.0.0.1:3300, ganti alamat dasarnya di "
            "tautan ini.</p></div>"
            "<div class='card'><h2>Impor manual (tempel URL profil)</h2>"
            f"<form method='post' action='{dengan_token('/api/import/linkedin')}'>"
            "<label for='li-url'>URL profil LinkedIn</label>"
            "<input type='text' id='li-url' name='url' "
            "placeholder='https://www.linkedin.com/in/nama-profil' required>"
            "<label for='li-nama'>Nama</label>"
            "<input type='text' id='li-nama' name='nama' required>"
            "<label for='li-headline'>Headline / jabatan</label>"
            "<input type='text' id='li-headline' name='headline'>"
            "<label for='li-perusahaan'>Perusahaan saat ini</label>"
            "<input type='text' id='li-perusahaan' name='perusahaan'>"
            "<label for='li-lokasi2'>Lokasi</label>"
            "<input type='text' id='li-lokasi2' name='lokasi'>"
            "<label for='li-website'>Website (opsional — untuk enrichment)</label>"
            "<input type='text' id='li-website' name='website'>"
            "<p><label><input type='checkbox' name='hanya_email' value='1'> "
            "Hanya simpan bila punya email</label><br>"
            "<label><input type='checkbox' name='hanya_nomor' value='1'> "
            "Hanya simpan bila punya nomor WhatsApp</label></p>"
            "<p><button class='btn btn-primary' type='submit'>Simpan lead</button></p></form></div>")
    # R39: tautan ke menu browse grup (daftar + scrape per grup / semua).
    isi += (f"<p><a class='btn' href='{dengan_token('/grup')}'>"
            f"Browse grup WhatsApp / Facebook / Telegram →</a></p>")
    # Fase 4 B-1: daftar job DB (baru) + job berkas G2 (lama).
    jobs_db = jobs_mod.daftar_job_db(batas=10)
    jobs = jobs_db + jobs_mod.daftar_job()
    if jobs:
        isi += "<h2>Pencarian terakhir</h2><table><tr><th>Job</th><th>Sumber</th>" \
               "<th>Status</th><th>Hasil</th><th>Biaya/kontak</th></tr>"
        for j in jobs:
            hasil_n = len(j.get("hasil") or j.get("baris") or [])
            bpk = j.get("biaya_per_kontak")
            bpk_txt = (f"${float(bpk):.4f}" if bpk is not None else "—")
            isi += (f"<tr><td><a href='{dengan_token('/cari-lead/' + j['id'])}'>{esc(j['id'])}</a></td>"
                    f"<td>{esc(j['sumber'])}</td><td>{esc(j['status'])}</td>"
                    f"<td>{hasil_n}</td><td>{bpk_txt}</td></tr>")
        isi += "</table>"
    return isi


def _baris_job_grup(job: dict) -> str:
    """Satu baris ringkasan job grup: nama grup, status, hasil simpan."""
    job_id = str(job["id"])
    params = job.get("parameter") or {}
    progres = job.get("progres") or {}
    status = job.get("status") or ""
    nama = params.get("nama_grup") or job.get("sumber") or ""
    d = progres.get("disimpan") or {}
    if d:
        hasil = (f"{d.get('baru', 0)} baru, {d.get('dilengkapi', 0)} dilengkapi, "
                 f"{d.get('ganda', 0)} ganda, {d.get('tanpa_telepon', 0)} tanpa telepon")
    elif status == "gagal":
        hasil = f"Gagal: {esc(job.get('galat') or 'tidak diketahui')}"
    else:
        hasil = (f"{progres.get('terkumpul', 0)}/"
                 f"{progres.get('target', params.get('jumlah') or 0)} terkumpul")
    return (f"<tr><td>{esc(nama)}</td><td>{esc(status)}</td><td>{hasil}</td>"
            f"<td><a href='{dengan_token('/cari-lead/' + job_id)}'>Lihat job</a></td></tr>")


# R40 (vonis Patria 6 Des 2026 ~00:56 WIB): wizard penyiapan Telegram —
# sambungkan akun Telegram operator (sesi Telethon) dalam 5 langkah
# supaya grup Telegram bisa di-scrape dari menu Grup, tanpa user awam
# berpindah-pindah aplikasi. Dua perpindahan TIDAK BISA dihilangkan dan
# ditulis jujur di langkah 1 + 3: (a) login my.telegram.org memakai akun
# Telegram Patria sendiri; (b) membaca kode login di aplikasi Telegram.
# Kode login / password 2FA / api_hash TIDAK PERNAH diminta lewat chat
# dan TIDAK PERNAH ditampilkan kembali — hanya lewat field wizard.
_LANGKAH_WIZARD = [
    ("Pindai kode QR", "Scan QR dengan aplikasi Telegram"),
    ("Nomor telepon", "Nomor akun Telegram operator"),
    ("Kode login", "Kode dari aplikasi Telegram"),
    ("Verifikasi 2 langkah", "Password 2 langkah (bila aktif)"),
    ("Selesai", "Sesi tersimpan + terverifikasi"),
]


def hal_telegram_wizard(q: dict | None = None) -> str:
    """Halaman wizard Telegram 5 langkah (R40)."""
    q = q or {}
    st = tg_mod.status_wizard()
    langkah_state = int(st.get("langkah") or 1)
    try:
        minta = int((q.get("langkah") or [str(langkah_state)])[0])
    except (ValueError, TypeError):
        minta = langkah_state
    langkah = max(1, min(5, minta))
    if langkah > langkah_state:
        langkah = langkah_state
    if st.get("terhubung"):
        langkah = 5
    nama_langkah, ket_langkah = _LANGKAH_WIZARD[langkah - 1]
    if st.get("kredensial_tersimpan"):
        isi = ("<h2>Wizard Telegram</h2>"
               "<p>Sambungkan akun Telegram supaya grup Telegram bisa "
               "di-scrape dari menu Grup. Cara termudah: pindai kode QR di "
               "bawah dengan aplikasi Telegram di HP kamu — tidak perlu "
               "mengetik apa pun. Bila QR tidak bisa dipakai, masuk dengan "
               "kode login seperti biasa (langkah 2–4).</p>")
    else:
        isi = ("<h2>Wizard Telegram</h2>"
               "<p>Sambungkan akun Telegram supaya grup Telegram bisa "
               "di-scrape dari menu Grup. Penyiapan sekali oleh operator: "
               "isi api_id + api_hash aplikasi Telegram di bawah (langkah "
               "1); sesudah itu pengguna cukup memindai kode QR — atau "
               "masuk dengan kode login seperti biasa (langkah 2–4).</p>")
    isi += "<p>" + " → ".join(
        (f"<strong>{i + 1}. {nama}</strong>" if i + 1 == langkah
         else f"<span class='muted'>{i + 1}. {nama}</span>")
        for i, (nama, _ket) in enumerate(_LANGKAH_WIZARD)) + "</p>"
    isi += (f"<p><strong>Langkah {langkah} dari 5: {nama_langkah}</strong> — "
            f"{esc(ket_langkah)}</p>")
    if st.get("galat"):
        isi += f"<p><strong>{esc(st['galat'])}</strong></p>"
    if langkah == 1:
        qr = st.get("qr") or {}
        if not st.get("kredensial_tersimpan"):
            # R43: kredensial aplikasi belum diisi — diisi SEKALI oleh
            # operator (bukan oleh pengguna akhir); sesudah itu pengguna
            # cukup pindai QR.
            isi += (
                "<p><strong>Penyiapan sekali oleh operator:</strong> "
                "kredensial aplikasi Telegram (api_id + api_hash) belum "
                "tersimpan di server. Operator mengisinya sekali dari "
                "<a href='https://my.telegram.org/apps' target='_blank' "
                "rel='noopener'>my.telegram.org → API development tools</a> "
                "(login memakai akun Telegram operator, buat aplikasi "
                "dengan nama bebas mis. 'CRM Studio', lalu tempel api_id + "
                "api_hash di bawah ini). Sesudah tersimpan, pengguna cukup "
                "memindai kode QR — tidak perlu membuka situs itu lagi.</p>"
                "<form method='post' action='/api/telegram-wizard/simpan-kredensial'>"
                "<p><label>api_id<br><input type='text' name='api_id' "
                "inputmode='numeric' autocomplete='off' required></label></p>"
                "<p><label>api_hash<br><input type='password' name='api_hash' "
                "autocomplete='off' required></label></p>"
                "<p><button class='btn-primary' type='submit'>Simpan &amp; lanjut"
                "</button></p></form>"
                "<p class='muted'>api_id + api_hash disimpan di code/.env.telegram "
                "(mode 600) dan tidak pernah ditampilkan lagi di mana pun.</p>")
        elif qr.get("aktif") and qr.get("url_ada"):
            sisa = int(qr.get("sisa_detik") or 0)
            isi += (
                "<p>Pindai kode QR ini dengan aplikasi Telegram di HP kamu"
                + (f" (berlaku sekitar {sisa // 60 + 1} menit lagi)"
                   if sisa else "")
                + ":</p>"
                "<p><img src='/api/telegram-wizard/qr.png' "
                "alt='Kode QR login Telegram' "
                "style='max-width:280px;border-radius:16px'></p>")
            if qr.get("galat"):
                isi += f"<p><strong>{esc(qr['galat'])}</strong></p>"
            isi += (
                "<form method='post' action='/api/telegram-wizard/periksa-qr'>"
                "<p><button class='btn-primary' type='submit'>Saya sudah "
                "scan — periksa</button></p></form>"
                "<form method='post' action='/api/telegram-wizard/qr-baru'>"
                "<p><button type='submit'>Buat QR baru</button></p></form>"
                "<p><a href='/telegram-wizard?langkah=2'>Masuk dengan kode "
                "login saja (cara manual)</a></p>")
        else:
            if qr.get("galat"):
                isi += f"<p><strong>{esc(qr['galat'])}</strong></p>"
            isi += (
                "<p>Kredensial aplikasi sudah tersimpan — login cukup "
                "dengan memindai kode QR.</p>"
                "<form method='post' action='/api/telegram-wizard/mulai-qr'>"
                "<p><button class='btn-primary' type='submit'>Tampilkan "
                "kode QR</button></p></form>"
                "<p><a href='/telegram-wizard?langkah=2'>Masuk dengan kode "
                "login saja (cara manual)</a> · "
                "<a href='/telegram-wizard?langkah=1'>Ganti api_id + "
                "api_hash</a></p>")
    elif langkah == 2:
        isi += (
            "<p>Masukkan nomor akun Telegram yang dipakai scrape (bukan "
            "nomor bot). Telegram mengirim kode login ke aplikasi Telegram "
            "di HP kamu — bukan SMS.</p>"
            "<form method='post' action='/api/telegram-wizard/kirim-kode'>"
            f"<p><label>Nomor akun Telegram<br><input type='tel' name='nomor' "
            f"value='{esc(st.get('nomor') or KONTAK_WA_LISENSI)}' "
            "required></label></p>"
            "<p><button class='btn-primary' type='submit'>Kirim kode login"
            "</button></p></form>"
            "<p><a href='/telegram-wizard?langkah=1'>← Kembali ke langkah 1"
            "</a></p>")
    elif langkah == 3:
        isi += (
            "<p>Buka aplikasi Telegram di HP kamu — kode login ada di pesan "
            "dari Telegram. Masukkan kode itu di bawah ini. Kode hanya "
            "dipakai sekali dan tidak disimpan di mana pun.</p>"
            "<form method='post' action='/api/telegram-wizard/verifikasi-kode'>"
            "<p><label>Kode login<br><input type='text' name='kode' "
            "inputmode='numeric' autocomplete='one-time-code' "
            "required></label></p>"
            "<p><button class='btn-primary' type='submit'>Verifikasi kode"
            "</button></p></form>")
        if int(st.get("tunggu_detik") or 0) > 0:
            isi += (f"<p>Telegram meminta jeda — coba lagi sesudah "
                    f"{int(st['tunggu_detik'] // 60) + 1} menit.</p>")
        elif st.get("bisa_kirim_ulang"):
            isi += (
                "<form method='post' action='/api/telegram-wizard/kirim-ulang-kode'>"
                "<p><button type='submit'>Kirim ulang kode (1×)</button></p>"
                "</form>")
        else:
            isi += ("<p class='muted'>Kode sudah dikirim ulang 1× — tunggu "
                    "kode itu, atau ganti nomor dari langkah 2.</p>")
        isi += ("<p><a href='/telegram-wizard?langkah=2'>← Ganti nomor</a> · "
                "<a href='/grup?channel=tg'>Batal — kembali ke Grup</a></p>")
    elif langkah == 4:
        isi += (
            "<p>Akun ini memakai verifikasi 2 langkah. Masukkan password "
            "2 langkah Telegram kamu. Password ini tidak disimpan.</p>"
            "<form method='post' action='/api/telegram-wizard/verifikasi-2fa'>"
            "<p><label>Password verifikasi 2 langkah<br>"
            "<input type='password' name='password' autocomplete='off' "
            "required></label></p>"
            "<p><button class='btn-primary' type='submit'>Verifikasi password"
            "</button></p></form>"
            "<p><a href='/telegram-wizard?langkah=2'>← Mulai ulang dari "
            "langkah 2</a></p>")
    else:
        akun = st.get("akun") or {}
        nama = akun.get("nama") or "akun Telegram"
        uname = f" (@{akun['username']})" if akun.get("username") else ""
        isi += (
            f"<p><strong>Terhubung sebagai {esc(nama)}{esc(uname)}</strong>"
            + (f" — {esc(akun['telepon'])}" if akun.get("telepon") else "")
            + ".</p>"
            "<p>Grup Telegram kini bisa di-scrape dari menu Grup.</p>"
            "<p><a class='btn-primary' href='/grup?channel=tg'>"
            "Lihat grup Telegram</a></p>"
            "<form method='post' action='/api/telegram-wizard/putuskan'>"
            "<p><button type='submit'>Putuskan sesi &amp; mulai ulang"
            "</button></p></form>"
            "<p class='muted'>Sesi tersimpan di code/.telegram.session-string "
            "(mode 600). Jangan hapus berkas itu — sesi akan hilang dan "
            "wizard harus diulang dari langkah 1.</p>")
    return isi


def hal_grup(q: dict | None = None) -> str:
    """Menu browse grup (R39, vonis Patria 5 Des 2026 ~22:51 WIB): satu
    halaman, tiga tab (WhatsApp / Facebook / Telegram) mengikuti pola tab
    channel /pengaturan. Tiap baris grup: nama, jumlah anggota, tombol
    scrape per grup; tiap channel punya tombol "Scrape semua grup".
    Klik scrape = perintah menjalankan: job B-1 dibuat dengan
    simpan_otomatis (hasil langsung ditulis ke DB mengikuti R20) dan
    ringkasannya tampil di halaman ini. Telegram (R40): daftar grup +
    scrape memakai sesi Telethon dari wizard /telegram-wizard; bila sesi
    belum terhubung, tabnya menampilkan kartu wizard, bukan blocker buntu.
    Anggota grup Telegram umumnya tanpa nomor telepon (privasi Telegram)
    — baris tanpa telepon dihitung, belum bisa disimpan sebagai lead
    sebelum ada nomor (sama seperti FB, R38)."""
    q = q or {}
    channel = (q.get("channel") or ["wa"])[0]
    if channel not in ("wa", "fb", "tg"):
        channel = "wa"
    # (Kalimat pembuka penjelas dihapus atas vonis Patria 6 Des 2026
    # ~00:33 WIB — judul + tab + daftar + tombol tetap utuh.)
    isi = ""
    # Ringkasan job yang baru dibuat (?job= satu, ?jobs= banyak).
    job_tayang: list[dict] = []
    satu = (q.get("job") or [""])[0]
    if satu:
        j = jobs_mod.baca_job_db(satu)
        if j is not None:
            job_tayang.append(j)
    banyak = (q.get("jobs") or [""])[0]
    if banyak:
        for jid in banyak.split(","):
            jid = jid.strip()
            if not jid:
                continue
            j = jobs_mod.baca_job_db(jid)
            if j is not None:
                job_tayang.append(j)
    if job_tayang:
        masih_jalan = any((j.get("status") or "") in ("antre", "berjalan", "jeda")
                          for j in job_tayang)
        if masih_jalan:
            isi = ('<meta http-equiv="refresh" content="5">' + isi
                   + "<p class='muted'>Scrape berjalan… halaman ini memuat "
                     "ulang otomatis tiap 5 detik.</p>")
        isi += ("<h2>Hasil scrape</h2><table><tr><th>Grup</th><th>Status</th>"
                "<th>Hasil</th><th>Job</th></tr>")
        for j in job_tayang:
            isi += _baris_job_grup(j)
        isi += "</table>"
    # R39b: grup yang dilewati scrape-semua / scrape tunggal karena sudah
    # berhasil di-scrape (?dilewati=nama1,nama2 — tiap nama di-quote).
    dilewati = (q.get("dilewati") or [""])[0]
    if dilewati:
        nama_dilewati = [unquote(n) for n in dilewati.split(",") if n.strip()]
        if nama_dilewati:
            isi += ("<p class='muted'>Dilewati (sudah di-scrape): "
                    + esc(", ".join(nama_dilewati)) + ".</p>")
    # Tab channel (pola /pengaturan): tab aktif <span>, bukan tautan.
    isi += "<div class='tab-channel'>"
    for ch, label in (("wa", "WhatsApp"), ("fb", "Facebook"), ("tg", "Telegram")):
        if ch == channel:
            isi += (f"<span class='tab aktif' aria-current='true'>"
                    f"{esc(label)}</span>")
        else:
            isi += (f"<a class='tab' href='{dengan_token('/grup?channel=' + ch)}'>"
                    f"{esc(label)}</a>")
    isi += "</div>"
    if channel == "tg" and not tg_mod.status_wizard().get("terhubung"):
        # R40: sesi Telegram belum terhubung -> kartu wizard (bukan
        # blocker buntu); daftar grup hanya tampil sesudah wizard selesai.
        isi += (f"<div class='card'><h2>Grup Telegram — belum disiapkan</h2>"
                "<p>Scrape grup Telegram butuh sesi Telethon (api_id + "
                "api_hash + nomor + kode login). Buka wizard Telegram — "
                "sistem memandu 5 langkah, tanpa berpindah-pindah "
                "aplikasi.</p>"
                f"<p><a class='btn-primary' href='{dengan_token('/telegram-wizard')}'>"
                "Buka wizard Telegram</a></p></div>")
        isi += (f"<p><a class='btn' href='{dengan_token('/cari-lead')}'>"
                f"Kembali ke Cari lead</a></p>")
        return isi
    sumber = {"wa": "wa_group", "fb": "fb_group",
              "tg": "tg_group"}[channel]
    label_channel = {"wa": "WhatsApp", "fb": "Facebook",
                     "tg": "Telegram"}[channel]
    galat_tg = ""
    try:
        daftar = (jobs_mod.daftar_grup_wa() if channel == "wa"
                  else jobs_mod.daftar_grup_fb() if channel == "fb"
                  else jobs_mod.daftar_grup_tg())
    except SystemExit as e:
        daftar = []
        galat_tg = str(e)
    # R39b: grup yang tombolnya mati grey = ada job (sumber + group_id)
    # berstatus selesai (lihat grup_sudah_di_scrape di scrape_jobs.py).
    try:
        selesai_ids = {str(g["id"]) for g in daftar
                       if jobs_mod.grup_sudah_di_scrape(sumber, str(g["id"]))}
    except Exception:
        selesai_ids = set()
    # R39d/R39e: bila daftar WA berasal dari cache, tampilkan catatan
    # jujur + waktu pembaruan di atas tabel. "Segar" = dari cache tanpa
    # memanggil live (belum 30 menit); tanpa "segar" = fallback sesudah
    # live gagal (WAHA rate-limit). R39e: hasil "Muat ulang daftar"
    # (?muat_ulang=ok/gagal) + tombol paksa satu fetch live.
    if channel == "wa":
        muat_ulang = (q.get("muat_ulang") or [""])[0]
        if muat_ulang == "ok":
            isi += ("<p class='muted'>Daftar grup berhasil dimuat ulang "
                    "dari WhatsApp.</p>")
        elif muat_ulang == "gagal":
            isi += ("<p class='muted'>Muat ulang live gagal (WAHA "
                    "rate-limit) — menampilkan daftar terakhir.</p>")
        if daftar:
            info_cache = jobs_mod.info_cache_grup_wa()
            if info_cache.get("dipakai"):
                if info_cache.get("segar"):
                    isi += (f"<p class='muted'>Daftar terakhir diperbarui "
                            f"{fmt_waktu(info_cache.get('diperbarui'))} WIB — "
                            "daftar dari cache (belum 30 menit). Tekan "
                            "'Muat ulang daftar' untuk data terbaru.</p>")
                else:
                    isi += (f"<p class='muted'>Daftar terakhir diperbarui "
                            f"{fmt_waktu(info_cache.get('diperbarui'))} WIB — "
                            "gagal memuat live (WAHA rate-limit), memakai daftar "
                            "terakhir.</p>")
        isi += (f"<form method='post' action='{dengan_token('/api/grup/muat-ulang')}'>"
                f"<input type='hidden' name='sumber' value='wa_group'>"
                f"<input type='hidden' name='kembali' value='/grup?channel=wa'>"
                f"<p><button class='btn' type='submit'>Muat ulang daftar</button></p></form>")
    if channel == "fb":
        isi += ("<p class='muted'>Grup Facebook hanya memberi penulis + "
                "komentator postingan (tanpa telepon) — baris tanpa telepon "
                "dihitung, belum bisa disimpan sebagai lead sebelum ada "
                "nomor (R38).</p>")
    if channel == "tg":
        isi += ("<p class='muted'>Anggota grup Telegram umumnya tidak "
                "menampilkan nomor telepon (privasi Telegram) — baris tanpa "
                "telepon dihitung, belum bisa disimpan sebagai lead sebelum "
                "ada nomor (R40).</p>")
    if not daftar:
        if galat_tg:
            isi += (f"<p class='muted'>Daftar grup tidak bisa dimuat "
                    f"sekarang — {esc(galat_tg)}</p>")
        else:
            isi += ("<p class='muted'>Daftar grup tidak bisa dimuat sekarang — "
                    "coba lagi nanti.</p>")
    else:
        # R39b: tombol scrape-semua mati grey bila SEMUA grup channel ini
        # sudah berhasil di-scrape; kalau tidak, tetap hidup (grup yang
        # sudah di-scrape dilewati di handler, bukan dibuatkan job ulang).
        if len(selesai_ids) == len(daftar):
            isi += (f"<p><button class='btn btn-nonaktif' type='button' disabled "
                    f"title='Semua grup sudah di-scrape'>Scrape semua grup "
                    f"{label_channel} ({len(daftar)} grup)</button></p>")
        else:
            isi += (f"<form method='post' action='{dengan_token('/api/grup/scrape-semua')}'>"
                    f"<input type='hidden' name='sumber' value='{sumber}'>"
                    f"<p><button class='btn btn-primary' type='submit'>Scrape semua grup "
                    f"{label_channel} ({len(daftar)} grup)</button></p></form>")
        isi += ("<table><tr><th>Grup</th><th>Anggota</th><th>Scrape</th></tr>")
        for g in daftar:
            # R39b: label "Scrape Grup"; grup yang sudah berhasil di-scrape
            # tombolnya mati grey (disabled + .btn-nonaktif).
            if str(g["id"]) in selesai_ids:
                tombol = ("<button class='btn btn-nonaktif' type='submit' disabled "
                          "title='Sudah di-scrape'>Scrape Grup</button>")
            else:
                tombol = "<button class='btn' type='submit'>Scrape Grup</button>"
            isi += (f"<tr><td>{esc(g.get('nama') or '')}</td>"
                    f"<td>{esc(g.get('jumlah') if g.get('jumlah') is not None else '?')}</td>"
                    f"<td><form method='post' action='{dengan_token('/api/grup/scrape')}'>"
                    f"<input type='hidden' name='sumber' value='{sumber}'>"
                    f"<input type='hidden' name='group_id' value='{esc(str(g['id']))}'>"
                    f"{tombol}"
                    f"</form></td></tr>")
        isi += "</table>"
    # Job grup terakhir (B-1) — jejak yang sudah jalan dari menu ini.
    try:
        semua_job = jobs_mod.daftar_job_db(batas=10)
    except Exception:
        semua_job = []
    tayang_ids = {str(x.get("id")) for x in job_tayang}
    grup_job = [j for j in semua_job
                if j.get("sumber") in ("wa_group", "fb_group", "tg_group")
                and str(j.get("id")) not in tayang_ids][:5]
    if grup_job:
        isi += ("<h2>Job grup terakhir</h2><table><tr><th>Grup</th><th>Status</th>"
                "<th>Hasil</th><th>Job</th></tr>")
        for j in grup_job:
            isi += _baris_job_grup(j)
        isi += "</table>"
    isi += (f"<p><a class='btn' href='{dengan_token('/cari-lead')}'>"
            f"Kembali ke Cari lead</a></p>")
    return isi


def hal_cari_lead_job_db(job: dict) -> str:
    """Status + hasil satu job DATABASE Fase 4 (B-1/B-4/B-8/B-10)."""
    job_id = str(job["id"])
    params = job.get("parameter") or {}
    progres = job.get("progres") or {}
    status = job.get("status") or ""
    isi = (f"<p>Jenis: <strong>{esc(job.get('job_jenis') or '')}</strong> · "
           f"Sumber: <strong>{esc(job.get('sumber') or '')}</strong> · "
           f"Mode: {esc(job.get('mode') or '')} · "
           f"Dimulai: {fmt_waktu(job.get('mulai') or job.get('dibuat'))} · "
           f"Status: <strong>{esc(status)}</strong></p>")
    if params.get("keyword"):
        isi += (f"<p>Kata kunci: {esc(params['keyword'])} · "
                f"Kota: {esc(params.get('kota') or '')}</p>")
    if params.get("usernames"):
        isi += f"<p>Username: {esc(', '.join(params['usernames']))}</p>"
    if params.get("preset"):
        isi += f"<p>Preset enrichment: <strong>{esc(params['preset'])}</strong></p>"
    terkumpul = progres.get("terkumpul", 0)
    target = progres.get("target", params.get("jumlah") or 0)
    if status in ("berjalan", "jeda", "antre"):
        isi = ('<meta http-equiv="refresh" content="5">' + isi
               + f"<p class='muted'>Mengumpulkan… {terkumpul}/{target} "
               "terkumpul. Halaman ini memuat ulang otomatis tiap 5 detik.</p>")
        if status == "berjalan":
            isi += (f"<form method='post' action='{dengan_token(f'/api/cari-lead/{job_id}/jeda')}'>"
                    "<button class='btn' type='submit'>Jeda</button></form> ")
        if status == "jeda":
            isi += (f"<p class='muted'>Job dijeda — worker menunggu, tidak "
                    "mengumpulkan.</p>"
                    f"<form method='post' action='{dengan_token(f'/api/cari-lead/{job_id}/lanjut')}'>"
                    "<button class='btn btn-primary' type='submit'>Lanjut</button></form> ")
        isi += (f"<form method='post' action='{dengan_token(f'/api/cari-lead/{job_id}/berhenti')}'>"
                "<button class='btn btn-danger' type='submit'>Berhenti</button></form>"
                f"<p><a href='{dengan_token('/cari-lead/' + job_id)}'>Muat ulang</a></p>")
        return isi
    if status == "gagal":
        isi += (f"<p class='warn'>Pencarian gagal: {esc(job.get('galat') or 'tidak diketahui')}</p>"
                f"<p><a href='{dengan_token('/cari-lead')}'>Coba lagi</a></p>")
        return isi
    if status == "dibatalkan":
        isi += "<p class='muted'>Pencarian dibatalkan.</p>"
        return isi
    # Selesai: metering (B-4) + kesiapan kirim (B-10) + mutu sumber (B-8).
    meter = progres.get("metering") or {}
    isi += ("<h2>Biaya job</h2>"
            f"<p>Kontak ketemu (pemakaian terukur): "
            f"<strong>{job.get('pemakaian_terukur') or 0}</strong> dari "
            f"{len(job.get('hasil') or [])} profil · "
            f"Biaya: <strong>${float(job.get('biaya_usd') or 0):.4f}</strong> · "
            f"Biaya per kontak: <strong>${float(job.get('biaya_per_kontak') or 0):.4f}</strong></p>"
            f"<p class='muted'>{esc(meter.get('penjelasan') or '')}</p>")
    try:
        siap = channels_mod.kesiapan_kirim("whatsapp")
        if siap["siap"]:
            isi += (f"<div class='card'><h2>Kesiapan kirim</h2>"
                    f"<p class='ok'>WhatsApp siap kirim — {esc(siap['detail'])}</p></div>")
        else:
            isi += (f"<div class='card'><h2>Kesiapan kirim</h2>"
                    f"<p class='warn'>{esc(siap['alasan'])}. "
                    f"{esc(siap['langkah_selanjutnya'])}</p></div>")
    except Exception:
        pass
    try:
        mutu = scrape_mod.laporan_mutu_sumber(sumber=job.get("sumber"),
                                              mode=job.get("mode"))
        if mutu["total_balasan"]:
            isi += ("<h2>Mutu sumber (dari balasan)</h2><p>"
                    + " · ".join(f"{esc(k)}: {v}"
                                 for k, v in mutu["ringkasan"].items())
                    + f" — total {mutu['total_balasan']} balasan.</p>")
        else:
            isi += ("<p class='muted'>Belum ada balasan untuk sumber ini — "
                    "laporan mutu sumber muncul sesudah ada balasan.</p>")
        if mutu.get("dilengkapi"):
            isi += (f"<p>Dilengkapi dari sumber ini: <strong>{mutu['dilengkapi']}</strong> "
                    f"lead — data channel ini melengkapi lead yang sudah ada, "
                    f"bukan menambah duplikat (R20).</p>")
    except Exception:
        pass
    if job.get("job_jenis") == "enrichment":
        diterapkan = progres.get("diterapkan", job.get("pemakaian_terukur") or 0)
        isi += (f"<p>Enrichment selesai — <strong>{diterapkan}</strong> lead "
                f"berubah (preset {esc(params.get('preset') or '')}).</p>"
                f"<p><a href='{dengan_token('/cari-lead')}'>Kembali</a></p>")
        return isi
    if progres.get("disimpan"):
        d = progres["disimpan"]
        isi += (f"<p class='ok'>Tersimpan: {d.get('baru', 0)} baru, "
                f"{d.get('dilengkapi', 0)} dilengkapi, {d.get('ganda', 0)} ganda, "
                f"{d.get('tanpa_telepon', 0)} tanpa telepon ({fmt_waktu(d['waktu'])}).</p>")
        for r in (d.get("dilengkapi_rincian") or [])[:20]:
            isi += (f"<p class='muted'>Dilengkapi: {esc(r.get('nama') or '')} "
                    f"({esc(r.get('telepon') or '')}) — bertambah: "
                    f"{esc(', '.join(r.get('field_baru') or []))}.</p>")
    baris = job.get("hasil") or []
    if not baris:
        isi += ("<p class='muted'>Tidak ada hasil untuk kata kunci ini.</p>"
                f"<p><a href='{dengan_token('/cari-lead')}'>Cari lagi</a></p>")
        return isi
    isi += (f"<p>Menampilkan {len(baris)} hasil. Centang baris yang mau disimpan "
            f"(hanya baris bertelepon yang bisa disimpan).</p>"
            f"<form method='post' action='{dengan_token(f'/api/cari-lead/{job_id}/simpan')}'>"
            f"<table><tr><th>Simpan</th><th>Nama</th><th>Kontak</th>"
            f"<th>Kota</th><th>Info</th></tr>")
    for i, b in enumerate(baris):
        bisa = bool(b.get("telepon"))
        kontak = esc(b.get("telepon") or "— tanpa telepon —")
        if b.get("email"):
            kontak += f"<br>{esc(b['email'])}"
        info = esc(b.get("kategori") or "")
        if b.get("handle"):
            info += f"<br>@{esc(b['handle'])}"
        for plat, hdl in (b.get("sosial") or {}).items():
            info += f"<br>{esc(plat)} @{esc(hdl)}"
        if b.get("pengikut"):
            info += f" · {b['pengikut']} pengikut"
        if b.get("bio"):
            info += f"<br><span class='muted'>{esc(b['bio'][:120])}</span>"
        cek = (f"<input type='checkbox' name='pilih_{i}' value='1' checked>"
               if bisa else "<span class='muted'>—</span>")
        isi += (f"<tr><td>{cek}</td><td>{esc(b.get('nama') or '')}</td>"
                f"<td>{kontak}</td><td>{esc(b.get('kota') or '')}</td>"
                f"<td>{info}</td></tr>")
    isi += ("</table><p><button class='btn btn-primary' type='submit'>"
            "Simpan ke database</button></p></form>")
    return isi


def hal_cari_lead_job(job_id: str) -> str:
    """Status + hasil satu job cari lead (polling via refresh otomatis)."""
    job_db = jobs_mod.baca_job_db(job_id)
    if job_db is not None:
        return hal_cari_lead_job_db(job_db)
    job = jobs_mod.baca_job(job_id)
    if job is None:
        return "<p>Job tidak ditemukan.</p>"
    params = job.get("params") or {}
    isi = (f"<p>Sumber: <strong>{esc(job['sumber'])}</strong> · "
           f"Kata kunci: {esc(params.get('keyword', ''))} · "
           f"Kota: {esc(params.get('kota', ''))} · "
           f"Dimulai: {fmt_waktu(job.get('dimulai'))} · "
           f"Status: <strong>{esc(job['status'])}</strong></p>")
    if job["status"] == "berjalan":
        isi = ('<meta http-equiv="refresh" content="5">' + isi
               + "<p class='muted'>Mengumpulkan lead… halaman ini memuat ulang "
               "otomatis tiap 5 detik.</p>"
               + f"<form method='post' action='{dengan_token(f'/api/cari-lead/{job_id}/berhenti')}'>"
               f"<button class='btn btn-danger' type='submit'>Berhenti</button></form>"
               f"<p><a href='{dengan_token('/cari-lead/' + job_id)}'>Muat ulang</a></p>")
        return isi
    if job["status"] == "gagal":
        isi += (f"<p class='warn'>Pencarian gagal: {esc(job.get('error') or 'tidak diketahui')}</p>"
                f"<p><a href='{dengan_token('/cari-lead')}'>Coba lagi</a></p>")
        return isi
    if job["status"] == "dibatalkan":
        isi += "<p class='muted'>Pencarian dibatalkan.</p>"
    baris = job.get("baris") or []
    if job.get("disimpan"):
        d = job["disimpan"]
        isi += (f"<p class='ok'>Tersimpan: {d.get('baru', 0)} baru, "
                f"{d.get('dilengkapi', 0)} dilengkapi, {d.get('ganda', 0)} ganda, "
                f"{d.get('tanpa_telepon', 0)} tanpa telepon ({fmt_waktu(d['waktu'])}).</p>")
        for r in (d.get("dilengkapi_rincian") or [])[:20]:
            isi += (f"<p class='muted'>Dilengkapi: {esc(r.get('nama') or '')} "
                    f"({esc(r.get('telepon') or '')}) — bertambah: "
                    f"{esc(', '.join(r.get('field_baru') or []))}.</p>")
    if not baris:
        isi += ("<p class='muted'>Tidak ada hasil untuk kata kunci ini.</p>"
                f"<p><a href='{dengan_token('/cari-lead')}'>Cari lagi</a></p>")
        return isi
    isi += (f"<p>Menampilkan {len(baris)} hasil. Centang baris yang mau disimpan "
            f"(hanya baris bertelepon yang bisa disimpan).</p>"
            f"<form method='post' action='{dengan_token(f'/api/cari-lead/{job_id}/simpan')}'>"
            f"<table><tr><th>Simpan</th><th>Nama</th><th>Kontak</th>"
            f"<th>Kota</th><th>Info</th></tr>")
    for i, b in enumerate(baris):
        bisa = bool(b.get("telepon"))
        kontak = esc(b.get("telepon") or "— tanpa telepon —")
        if b.get("email"):
            kontak += f"<br>{esc(b['email'])}"
        info = esc(b.get("kategori") or "")
        if b.get("handle"):
            info += f"<br>@{esc(b['handle'])}"
        for plat, hdl in (b.get("sosial") or {}).items():
            info += f"<br>{esc(plat)} @{esc(hdl)}"
        if b.get("pengikut"):
            info += f" · {b['pengikut']} pengikut"
        if b.get("bio"):
            info += f"<br><span class='muted'>{esc(b['bio'][:120])}</span>"
        cek = (f"<input type='checkbox' name='pilih_{i}' value='1' checked>"
               if bisa else "<span class='muted'>—</span>")
        isi += (f"<tr><td>{cek}</td><td>{esc(b.get('nama') or '')}</td>"
                f"<td>{kontak}</td><td>{esc(b.get('kota') or '')}</td>"
                f"<td>{info}</td></tr>")
    isi += ("</table><p><button class='btn btn-primary' type='submit'>"
            "Simpan ke database</button></p></form>")
    return isi


def hal_enrichment() -> str:
    """Perkaya lead — preset + pratinjau 5 lead (Fase 4 B-3)."""
    isi = ("<p>Enrichment mengisi kontak yang kosong: baca bio, rayapi "
           "website, verifikasi email, tebak nama. Pratinjau dulu pada "
           "5 lead contoh — yang disetujui saja yang diterapkan.</p>")
    try:
        presets = enrich_mod.daftar_preset()
    except Exception:
        presets = []
    for p in presets:
        langkah = ", ".join(p.get("langkah") or [])
        isi += (f"<div class='card'><h2>{esc(p['nama'])}</h2>"
                f"<p class='muted'>{esc(langkah)}</p>"
                f"<form method='post' action='{dengan_token('/api/enrichment/pratinjau')}'>"
                f"<input type='hidden' name='preset' value='{esc(p['nama'])}'>"
                "<label for='sumber-prev'>Sumber lead</label>"
                "<select id='sumber-prev' name='sumber'>"
                "<option value='maps'>Google Maps</option>"
                "<option value='instagram'>Instagram</option>"
                "<option value='threads'>Threads</option>"
                "<option value='tiktok'>TikTok</option>"
                "<option value='csv'>CSV</option></select>"
                "<p><button class='btn btn-primary' type='submit'>"
                "Pratinjau 5 lead</button></p></form></div>")
    jobs = jobs_mod.daftar_job_db(batas=10, job_jenis="enrichment")
    if jobs:
        isi += "<h2>Job enrichment terakhir</h2><table><tr><th>Job</th><th>Preset</th>" \
               "<th>Status</th><th>Berubah</th></tr>"
        for j in jobs:
            isi += (f"<tr><td><a href='{dengan_token('/cari-lead/' + str(j['id']))}'>"
                    f"{esc(str(j['id'])[:8])}…</a></td>"
                    f"<td>{esc((j.get('parameter') or {}).get('preset') or '')}</td>"
                    f"<td>{esc(j['status'])}</td>"
                    f"<td>{j.get('pemakaian_terukur') or 0}</td></tr>")
        isi += "</table>"
    return isi


def hal_segmen() -> str:
    """Tahap 3 — Daftar segmen + buat segmen dari dropdown (G2)."""
    segmen = db.query(
        "SELECT s.*, (SELECT count(*) FROM lead_segments ls "
        "WHERE ls.segment_id = s.id) AS anggota FROM segments s "
        "ORDER BY s.nama")
    opsi = opsi_filter()
    jenis = [("kopi-kedai", "Kopi / Kedai"), ("seafood", "Seafood"),
             ("masakan-indonesia", "Masakan Indonesia"), ("jepang", "Jepang"),
             ("steak-barat", "Steak / Barat"), ("restoran-umum", "Restoran umum")]
    isi = ("<div class='card'><h2>Buat segmen</h2>"
           "<p>Pilih jenis usaha, kota, dan minat — sistem yang menghitung anggotanya.</p>"
           f"<form method='post' action='{dengan_token('/api/segmen/buat')}'>"
           "<label for='jenis'>Jenis usaha</label><select id='jenis' name='jenis'>")
    for nilai, label in jenis:
        isi += f"<option value='{nilai}'>{label}</option>"
    isi += "</select><label for='kota'>Kota</label><select id='kota' name='kota'>"
    isi += "<option value=''>Semua kota</option>"
    for k in opsi["kota"]:
        isi += f"<option value='{esc(k)}'>{esc(k)}</option>"
    isi += "</select><label for='minat'>Minat</label><select id='minat' name='minat'>"
    isi += "<option value=''>Semua minat</option>"
    for m in opsi["minat"]:
        isi += f"<option value='{esc(m)}'>{esc(m)}</option>"
    isi += ("</select><p><button class='btn btn-primary' type='submit'>"
            "Buat segmen</button></p></form></div>")
    isi += "<h2>Segmen yang ada</h2>"
    for s in segmen:
        contoh = db.query(
            "SELECT l.nama, l.skor FROM leads l JOIN lead_segments ls "
            "ON ls.lead_id = l.id WHERE ls.segment_id = %s "
            "ORDER BY l.skor DESC LIMIT 3" % db.esc(s["id"]))
        rerata = db.query_scalar(
            "SELECT COALESCE(round(avg(l.skor)), 0) FROM leads l "
            "JOIN lead_segments ls ON ls.lead_id = l.id WHERE ls.segment_id = %s"
            % db.esc(s["id"]))
        try:
            label = segment_mod.label_skor(int(rerata))
        except (TypeError, ValueError):
            label = "Belum dinilai"
        isi += (f"<div class='card'><h2><a href='{dengan_token('/segmen/' + s['id'])}'>"
                f"{esc(s['nama'])}</a></h2>"
                f"<p>{s['anggota']} lead · skor rata-rata: {label}</p>")
        if contoh:
            isi += "<p class='muted'>Contoh: " + ", ".join(
                esc(c["nama"]) for c in contoh) + "</p>"
        isi += "</div>"
    if not segmen:
        isi += "<p class='muted'>Belum ada segmen.</p>"
    return isi


def hal_segmen_detail(sid: str) -> str:
    """Detail segmen: daftar lead + buat campaign dari segmen ini (G2)."""
    s = db.query_one("SELECT * FROM segments WHERE id = %s" % db.esc(sid))
    if s is None:
        return "<p>Segmen tidak ditemukan.</p>"
    rerata = db.query_scalar(
        "SELECT COALESCE(round(avg(l.skor)), 0) FROM leads l "
        "JOIN lead_segments ls ON ls.lead_id = l.id WHERE ls.segment_id = %s"
        % db.esc(sid))
    try:
        label_rerata = segment_mod.label_skor(int(rerata))
    except (TypeError, ValueError):
        label_rerata = "Belum dinilai"
    anggota = db.query(
        "SELECT l.id, l.nama, l.telepon, l.kota, l.kategori, l.skor "
        "FROM leads l JOIN lead_segments ls ON ls.lead_id = l.id "
        "WHERE ls.segment_id = %s ORDER BY l.skor DESC LIMIT 50"
        % db.esc(sid))
    total = int(db.query_scalar(
        "SELECT count(*) FROM lead_segments WHERE segment_id = %s"
        % db.esc(sid)))
    isi = (f"<p>{total} lead · skor rata-rata: {label_rerata}</p>"
           f"<div class='card'><h2>Buat campaign dari segmen ini</h2>"
           f"<form method='post' action='{dengan_token('/api/campaigns/buat')}'>"
           f"<input type='hidden' name='segment_id' value='{esc(sid)}'>"
           f"<label for='nama-campaign'>Nama campaign</label>"
           f"<input type='text' id='nama-campaign' name='nama' "
           f"value='Campaign {esc(s['nama'])}' required>"
           f"<label for='channel-campaign'>Channel kirim</label>"
           f"<select id='channel-campaign' name='channel'>"
           f"<option value='whatsapp'>WhatsApp</option>"
           f"<option value='telegram'>Telegram</option>"
           f"<option value='messenger'>Messenger</option></select>"
           f"<p><button class='btn btn-primary' type='submit'>Buat campaign</button></p>"
           f"</form></div>")
    isi += "<h2>Anggota segmen</h2>"
    if not anggota:
        isi += "<p class='muted'>Segmen ini belum punya anggota.</p>"
    else:
        isi += ("<table><tr><th>Nama</th><th>Telepon</th><th>Kota</th>"
                "<th>Kategori</th><th>Skor</th></tr>")
        for a in anggota:
            isi += (f"<tr><td><a href='{dengan_token('/leads/' + a['id'])}'>"
                    f"{esc(a['nama'])}</a></td><td>{esc(a['telepon'] or '')}</td>"
                    f"<td>{esc(a['kota'] or '')}</td><td>{esc(a['kategori'] or '')}</td>"
                    f"<td>{segment_mod.label_skor(a['skor'])}</td></tr>")
        isi += "</table>"
        if total > len(anggota):
            isi += f"<p class='muted'>Menampilkan {len(anggota)} dari {total} anggota.</p>"
    return isi


def hal_draf(cid: str) -> str:
    """Tahap 4 — Daftar draf per campaign + tombol Buat draf (G2)."""
    c = db.query_one("SELECT * FROM campaigns WHERE id = %s" % db.esc(cid))
    if c is None:
        return "<p>Campaign tidak ditemukan.</p>"
    draf = db.query(
        "SELECT m.*, l.nama AS lead_nama FROM messages m "
        "JOIN leads l ON l.id = m.lead_id "
        "WHERE m.campaign_id = %s AND m.arah = 'keluar' AND m.status = 'draf' "
        "ORDER BY m.waktu" % db.esc(cid))
    isi = (f"<p>Campaign: <strong>{esc(c['nama'])}</strong> · "
           f"{len(draf)} draf · "
           f"<a href='{dengan_token('/campaigns/' + cid)}'>Kembali ke detail campaign</a></p>"
           f"<form method='post' action='{dengan_token(f'/api/campaigns/{cid}/draf/buat')}'>"
           f"<p><button class='btn btn-primary' type='submit'>Buat draf</button></p></form>"
           f"<p class='muted'>Draf disusun sistem dari riwayat lead + Arahan Campaign. "
           f"Draf yang diedit tetap masuk approval batch pertama.</p>")
    if not draf:
        isi += "<p class='muted'>Belum ada draf. Tekan “Buat draf”.</p>"
        return isi
    for d in draf:
        url_edit = dengan_token(f"/api/draf/{d['id']}/edit")
        isi += (f"<div class='card'><p><strong>{esc(d['lead_nama'])}</strong> · "
                f"{lencana(d['channel'])} · {fmt_waktu(d['waktu'])}</p>"
                f"<form method='post' action='{url_edit}'>"
                f"<label for='isi-{d['id']}'>Isi draf</label>"
                f"<textarea id='isi-{d['id']}' name='isi'>{esc(d['isi'])}</textarea>"
                f"<input type='hidden' name='next' value='{esc(dengan_token('/campaigns/' + cid + '/draf'))}'>"
                f"<p><button class='btn btn-primary' type='submit'>Simpan perubahan</button></p></form></div>")
    return isi


def hal_funnel() -> str:
    """Tahap 9 — Funnel: grafik funnel + 3 tabel + Daftar Blokir (G2).

    R31 (vonis Patria 5 Des 2026 ~16:02 WIB): grafik batang per tahapan
    di atas tabel — Cold, Warm, Hot, Tunda, Blokir, Tidak valid (R21) —
    dengan angka dari DB nyata dan warna batang mengikuti warna funnel.
    Tabel per tahapan tetap ada di bawah grafik (tampilan kerja follow-up).
    R34 (vonis Patria 5 Des 2026 ~16:17 WIB): strip "Ringkasan funnel"
    DIHAPUS dari /funnel — varian tanpa persentase + tautan "Lihat
    database lengkap →" ikut hilang bersama stripnya. Angkanya tetap
    tampil di grafik funnel di atas tabel."""
    f = funnel()
    isi = ""
    # R31: grafik funnel — batang per tahapan + Tidak valid (R21),
    # warna batang = warna funnel (sama seperti kartu Status leads
    # di Dashboard); angka dari DB nyata.
    tidak_valid = int(db.query_scalar(
        "SELECT count(*) FROM leads WHERE telepon IS NULL OR telepon = '' "
        "OR telepon !~ '^62[0-9]{8,13}$'"))
    status_rows = [("Cold", f["cold"], "var(--openbot-crm-stage-cold,#8fb8e8)"), ("Warm", f["warm"], "var(--openbot-crm-stage-warm,#f2c48d)"),
                   ("Hot", f["hot"], "var(--openbot-crm-stage-hot,#e8a0a0)"),
                   ("Tunda", f["tunda"], "var(--openbot-text-muted)"),
                   ("Blokir", f["blokir"], "var(--openbot-crm-stage-blokir,#9a9a9a)"),
                   ("Tidak valid", tidak_valid, "var(--openbot-danger)")]
    maks_s = max(f["total"], 1)
    bar_funnel = "".join(_baris_grafik(lbl, n, maks_s, warna)
                         for lbl, n, warna in status_rows)
    isi += ("<div class='kartu-grafik'><h3>Grafik funnel</h3>"
            f"<div class='angka-besar'>{f['total']} lead</div>"
            f"{bar_funnel}</div>")
    # Tabel Cold — identitas, interest, sumber, flag atensi, tanggal masuk.
    rows, total = tabel_funnel_detail("cold")
    isi += f"<h2>Tabel Cold Prospect ({total})</h2>"
    if not rows:
        isi += "<p class='muted'>Tidak ada lead Cold.</p>"
    else:
        isi += ("<table><tr><th>Nama</th><th>Interest</th><th>Sumber</th>"
                "<th>Butuh interest berbeda</th><th>Masuk</th></tr>")
        for r in rows:
            flag = "Ya" if r["flag_atensi"] else "Tidak"
            if r["flag_atensi"] and r.get("interest_dicoba"):
                flag += " (" + ", ".join(r["interest_dicoba"]) + " sudah dicoba)"
            isi += (f"<tr><td><a href='{dengan_token('/leads/' + r['id'])}'>{esc(r['nama'])}</a></td>"
                    f"<td>{esc(', '.join(r['minat'] or []) or (r['jenis'] or ''))}</td>"
                    f"<td>{esc(r['sumber'] or '')}</td><td>{esc(flag)}</td>"
                    f"<td>{fmt_waktu(r['created_at'])}</td></tr>")
        isi += "</table>"
        if total > len(rows):
            isi += f"<p class='muted'>Menampilkan {len(rows)} dari {total}.</p>"
    # Tabel Warm — tahap, durasi, jam, campaign, CTA.
    rows, total = tabel_funnel_detail("warm")
    isi += f"<h2>Tabel Warm Prospect ({total})</h2>"
    if not rows:
        isi += "<p class='muted'>Tidak ada lead Warm.</p>"
    else:
        isi += ("<table><tr><th>Nama</th><th>Tahap</th><th>Durasi</th>"
                "<th>Jam</th><th>Campaign</th><th>CTA</th></tr>")
        for r in rows:
            dur = f"{r['durasi_detik']} dtk" if r.get("durasi_detik") is not None else "—"
            isi += (f"<tr><td><a href='{dengan_token('/leads/' + r['id'])}'>{esc(r['nama'])}</a></td>"
                    f"<td class='num'>{r['tahap_percakapan'] or 0}</td>"
                    f"<td>{dur}</td><td>{fmt_waktu(r['jam'])}</td>"
                    f"<td>{esc(r.get('campaign') or '—')}</td>"
                    f"<td>{esc(r.get('cta') or '—')}</td></tr>")
        isi += "</table>"
        if total > len(rows):
            isi += f"<p class='muted'>Menampilkan {len(rows)} dari {total}.</p>"
    # Tabel Hot — kapan, berapa banyak, campaign, CTA.
    rows, total = tabel_funnel_detail("hot")
    isi += f"<h2>Tabel Hot Prospect ({total})</h2>"
    if not rows:
        isi += "<p class='muted'>Tidak ada lead Hot.</p>"
    else:
        isi += ("<table><tr><th>Nama</th><th>Menjadi Hot</th>"
                "<th>Transaksi</th><th>Campaign</th><th>CTA</th></tr>")
        for r in rows:
            isi += (f"<tr><td><a href='{dengan_token('/leads/' + r['id'])}'>{esc(r['nama'])}</a></td>"
                    f"<td>{fmt_waktu(r['updated_at'])}</td><td>—</td>"
                    f"<td>{esc(r.get('campaign') or '—')}</td>"
                    f"<td>{esc(r.get('cta') or '—')}</td></tr>")
        isi += "</table>"
        if total > len(rows):
            isi += f"<p class='muted'>Menampilkan {len(rows)} dari {total}.</p>"
    # Tabel Tunda — sedang tidak di tempat (out_of_office, V11); tidak
    # dikirimi follow-up sampai kembali aktif atau sesudah jeda (sweep).
    rows, total = tabel_funnel_detail("tunda")
    isi += f"<h2>Tabel Tunda Prospect ({total})</h2>"
    if not rows:
        isi += "<p class='muted'>Tidak ada lead Tunda.</p>"
    else:
        isi += ("<table><tr><th>Nama</th><th>Ditunda sejak</th>"
                "<th>Alasan</th><th>Campaign</th></tr>")
        for r in rows:
            isi += (f"<tr><td><a href='{dengan_token('/leads/' + r['id'])}'>{esc(r['nama'])}</a></td>"
                    f"<td>{fmt_waktu(r['updated_at'])}</td>"
                    f"<td>{esc(r.get('alasan') or '—')}</td>"
                    f"<td>{esc(r.get('campaign') or '—')}</td></tr>")
        isi += "</table>"
        if total > len(rows):
            isi += f"<p class='muted'>Menampilkan {len(rows)} dari {total}.</p>"
    # Daftar Blokir — siapa, kapan, alasan + hubungi lagi (nomor baru).
    rows, total = tabel_funnel_detail("blokir")
    isi += f"<h2>Daftar Blokir ({total})</h2>"
    if not rows:
        isi += "<p class='muted'>Tidak ada lead yang diblokir.</p>"
    else:
        isi += ("<table><tr><th>Nama</th><th>Diblokir</th><th>Alasan</th>"
                "<th>Hubungi lagi</th></tr>")
        for r in rows:
            url_recontact = dengan_token(f"/api/leads/{r['id']}/recontact")
            isi += (f"<tr><td><a href='{dengan_token('/leads/' + r['id'])}'>{esc(r['nama'])}</a></td>"
                    f"<td>{fmt_waktu(r['updated_at'])}</td>"
                    f"<td>{esc(r.get('alasan') or '—')}</td>"
                    f"<td><form method='post' action='{url_recontact}'>"
                    f"<label for='tel-{r['id']}'>Nomor baru</label>"
                    f"<input type='text' id='tel-{r['id']}' name='telepon_baru' "
                    f"placeholder='62xxxxxxxxxx' required> "
                    f"<button class='btn' type='submit'>Hubungi lagi dengan akun/nomor baru</button>"
                    f"</form></td></tr>")
        isi += "</table>"
        if total > len(rows):
            isi += f"<p class='muted'>Menampilkan {len(rows)} dari {total}.</p>"
    return isi


def _mode_lead_ai(lead_id: str) -> str:
    """Mode otonomi AI satu lead (R48 Tahap 1). Tanpa baris = ai_aktif."""
    try:
        row = db.query_one(
            "SELECT mode FROM mode_lead_ai WHERE lead_id = %s"
            % db.esc(lead_id))
    except SystemExit:
        return "ai_aktif"
    return (row or {}).get("mode") or "ai_aktif"


def _label_mode(mode: str) -> str:
    return {"ai_aktif": "AI aktif",
            "jeda_manusia": "Dijeda — kembali ke AI sesudah 24 jam",
            "manusia_saja": "Manusia saja (AI berhenti)"}.get(mode, mode)


def _set_mode_lead_ai(lead_id: str, mode: str, alasan: str) -> None:
    """Ubah mode otonomi AI satu lead + audit ke memories (upsert — lead
    baru belum tentu punya baris mode)."""
    db.exec_sql(
        "INSERT INTO mode_lead_ai (lead_id, mode, diubah_oleh, diubah_waktu, alasan) "
        "VALUES (%s, %s, 'operator', now(), %s) "
        "ON CONFLICT (lead_id) DO UPDATE SET mode = EXCLUDED.mode, "
        "diubah_oleh = 'operator', diubah_waktu = now(), alasan = EXCLUDED.alasan"
        % (db.esc(lead_id), db.esc(mode), db.esc(alasan)))
    db.exec_sql(
        "INSERT INTO memories (lead_id, ringkasan) VALUES (%s, %s)"
        % (db.esc(lead_id),
           db.esc(f"Mode AI -> {mode} (operator): {alasan}")))


def _panel_takeover(lead_id: str) -> str:
    """Panel balas manual + takeover di halaman lead (R48 Tahap 1).
    Balas manual juga menjeda AI 24 jam (operator sedang aktif — worker
    mengalah pada chat live, R48-K14)."""
    mode = _mode_lead_ai(lead_id)
    try:
        lead = db.query_one(
            "SELECT telepon, telegram_chat_id, messenger_psid FROM leads "
            "WHERE id = %s" % db.esc(lead_id))
    except SystemExit:
        lead = None
    lead = lead or {}
    isi = (f"<h2>Balasan manual + takeover AI</h2>"
           f"<p>Mode AI saat ini: <strong>{esc(_label_mode(mode))}</strong></p>")
    if mode == "ai_aktif":
        isi += (f"<form method='post' action='{dengan_token('/api/inbox/ambil-alih')}'>"
                f"<input type='hidden' name='lead_id' value='{esc(lead_id)}'>"
                f"<input type='hidden' name='kembali' value='/leads/{esc(lead_id)}'>"
                f"<p><button class='btn btn-primary' type='submit'>Ambil alih</button> "
                f"— AI berhenti membalas lead ini, kembali otomatis sesudah 24 jam.</p></form>")
        isi += (f"<form method='post' action='{dengan_token('/api/inbox/hentikan-ai')}'>"
                f"<input type='hidden' name='lead_id' value='{esc(lead_id)}'>"
                f"<input type='hidden' name='kembali' value='/leads/{esc(lead_id)}'>"
                f"<p><button class='btn btn-primary' type='submit'>Hentikan AI</button> "
                f"— AI berhenti sampai operator menyerahkan kembali.</p></form>")
    else:
        isi += (f"<form method='post' action='{dengan_token('/api/inbox/serahkan-ai')}'>"
                f"<input type='hidden' name='lead_id' value='{esc(lead_id)}'>"
                f"<input type='hidden' name='kembali' value='/leads/{esc(lead_id)}'>"
                f"<p><button class='btn btn-primary' type='submit'>Serahkan ke AI</button> "
                f"— AI kembali membalas lead ini.</p></form>")
    pilihan = []
    if lead.get("telepon"):
        pilihan.append(("whatsapp", "WhatsApp"))
    if lead.get("telegram_chat_id"):
        pilihan.append(("telegram", "Telegram"))
    if lead.get("messenger_psid"):
        pilihan.append(("messenger", "Messenger"))
    if pilihan:
        isi += (f"<form method='post' action='{dengan_token('/api/inbox/balas')}'>"
                f"<input type='hidden' name='lead_id' value='{esc(lead_id)}'>"
                f"<input type='hidden' name='kembali' value='/leads/{esc(lead_id)}'>"
                f"<label for='channel-balas'>Channel</label><select id='channel-balas' name='channel'>")
        for nilai, label in pilihan:
            isi += f"<option value='{nilai}'>{label}</option>"
        isi += ("</select><label for='isi-balas'>Balasan manual</label>"
                "<textarea id='isi-balas' name='isi' rows='3'></textarea>"
                "<p><button class='btn btn-primary' type='submit'>Kirim balasan</button> "
                "— balasan manual menjeda AI 24 jam.</p></form>")
    else:
        isi += "<p class='muted'>Lead ini belum punya identitas channel — tidak bisa dibalas.</p>"
    return isi


def hal_lead(lid: str) -> str:
    try:
        h = __import__("memory").get_lead_history(lid)
    except ValueError:
        return "<p>Lead tidak ditemukan.</p>"
    lead, stage = h["lead"], h["stage"] or {}
    isi = (f"<p><strong>{esc(lead['nama'])}</strong> — "
           f"{esc(lead.get('kota') or '')} | {esc(lead.get('kategori') or '')} | "
           f"rating {lead.get('rating')} | skor {lead.get('skor')} | "
           f"telepon {esc(lead.get('telepon') or '-')} | "
           f"Telegram {esc(lead.get('telegram_chat_id') or '-')} | "
           f"Messenger {esc(lead.get('messenger_psid') or '-')}</p>"
           f"<p>Stage: <strong>{esc(stage.get('kategori', '?'))}</strong> | "
           f"tahap {stage.get('tahap_percakapan', 0)} | "
           f"CTA {esc(stage.get('cta') or '-')} | "
           f"flag atensi {'Ya' if stage.get('flag_atensi') else 'Tidak'}</p>")
    isi += _panel_takeover(lid)
    isi += "<h2>Timeline</h2><table><tr><th>Waktu</th><th>Arah</th>" \
           "<th>Channel</th><th>Intent</th><th>Isi</th></tr>"
    for p in h["pesan"]:
        isi += (f"<tr><td>{fmt_waktu(p['waktu'])}</td><td>{esc(p['arah'])}</td>"
                f"<td>{lencana(p['channel'])}</td><td>{esc(p.get('intent') or '')}</td>"
                f"<td>{esc(p['isi'])}</td></tr>")
    isi += "</table><h2>Memori</h2>"
    isi += (f"<p class='muted'>{esc(status_deepbrain())}</p>"
            f"<form method='post' action='{dengan_token(f'/api/leads/{lid}/ringkasan')}'>"
            f"<p><button class='btn btn-primary' type='submit'>Perbarui ringkasan</button></p></form>")
    for m in h["memori"]:
        isi += f"<p>{fmt_waktu(m['created_at'])} — {esc(m['ringkasan'])}</p>"
    return isi


def _panel_tinjauan_balasan() -> str:
    """Panel tinjauan balasan AI 7 hari terakhir (R48 Tahap 1, rencana 1.4):
    keputusan worker + draf model + eskalasi, dengan aksi tandai ditinjau."""
    try:
        rows = db.query(
            "SELECT b.id, b.waktu, b.lead_id, l.nama, b.channel, "
            "b.intent_masuk, b.keputusan, b.alasan, b.draf_teks, b.ditinjau, "
            "b.model FROM balasan_ai b JOIN leads l ON l.id = b.lead_id "
            "WHERE b.waktu >= now() - interval '7 days' "
            "ORDER BY b.waktu DESC LIMIT 50")
    except SystemExit:
        return "<p class='muted'>Panel tinjauan belum tersedia.</p>"
    belum = sum(1 for r in rows if not r.get("ditinjau"))
    isi = (f"<h2>Tinjauan balasan AI (7 hari terakhir)</h2>"
           f"<p>{len(rows)} balasan — {belum} belum ditinjau.</p>")
    if not rows:
        return isi + "<p class='muted'>Belum ada balasan AI.</p>"
    isi += ("<table><tr><th>Waktu</th><th>Lead</th><th>Channel</th>"
            "<th>Intent</th><th>Keputusan</th><th>Alasan</th>"
            "<th>Draf untuk operator</th><th></th></tr>")
    for r in rows:
        aksi = ""
        if not r.get("ditinjau"):
            aksi = (f"<form method='post' action='{dengan_token('/api/inbox/tinjau')}'>"
                    f"<input type='hidden' name='balasan_id' value='{esc(r['id'])}'>"
                    f"<p><button class='btn btn-primary' type='submit'>Tandai ditinjau</button></p></form>")
        else:
            aksi = "Ditinjau"
        isi += (f"<tr><td>{fmt_waktu(r['waktu'])}</td>"
                f"<td><a href=\"/leads/{r['lead_id']}\">{esc(r['nama'])}</a></td>"
                f"<td>{lencana(r['channel'])}</td>"
                f"<td>{esc(r.get('intent_masuk') or '')}</td>"
                f"<td>{esc(r['keputusan'])}</td>"
                f"<td>{esc(r.get('alasan') or '')}</td>"
                f"<td>{esc(r.get('draf_teks') or '')}</td><td>{aksi}</td></tr>")
    return isi + "</table>"


def hal_inbox(q: dict | None = None) -> str:
    q = q or {}
    akun_filter = (q.get("akun") or [""])[0] or None
    channel_filter = (q.get("channel") or [""])[0] or None
    rows = inbox_mod.inbox_terbaru(limit=50, akun_operator_id=akun_filter,
                                   channel=channel_filter)
    ring = inbox_mod.ringkasan_inbox()
    isi = f"<p>Total balasan masuk: {ring['total_masuk']} — per channel: " + \
          ", ".join(f"{k}: {v}" for k, v in ring["per_channel"].items()) + "</p>"
    if ring.get("per_akun"):
        isi += "<p>Per akun penerima: " + \
            ", ".join(f"{k}: {v}" for k, v in ring["per_akun"].items()) + "</p>"
    isi += ("<p>Balasan manual + takeover tersedia di halaman tiap lead "
            "(klik nama lead) — tombol Ambil alih juga ada di tiap baris "
            "di bawah. Balasan yang masuk tetap tercatat di bawah ini.</p>")
    isi += _panel_tinjauan_balasan()
    # Filter per akun (G3).
    semua_akun = channels_mod.daftar_akun()
    isi += ("<form method='get' action='/inbox'><label for='akun'>Filter per akun</label>"
            "<select id='akun' name='akun'><option value=''>Semua akun</option>")
    for a in semua_akun:
        sel = " selected" if akun_filter == a["id"] else ""
        isi += (f"<option value='{a['id']}'{sel}>{esc(a['channel'])} — "
                f"{esc(a.get('nama_tampilan') or a['handle'])} "
                f"({esc(a['status'])})</option>")
    isi += "</select><p><button class='btn btn-primary' type='submit'>Terapkan filter</button></p></form>"
    isi += ("<table><tr><th>Waktu</th><th>Lead</th><th>Channel</th>"
            "<th>Akun penerima</th>"
            "<th>Intent</th><th>Stage</th><th>Isi</th><th>Takeover</th></tr>")
    mode_per_lead: dict[str, str] = {}
    lead_ids = sorted({r["lead_id"] for r in rows})
    if lead_ids:
        ids_sql = ", ".join(db.esc(x) for x in lead_ids)
        try:
            for m in db.query(
                    "SELECT lead_id, mode FROM mode_lead_ai "
                    f"WHERE lead_id IN ({ids_sql})"):
                mode_per_lead[m["lead_id"]] = m["mode"]
        except SystemExit:
            mode_per_lead = {}
    for r in rows:
        akun_txt = esc(r.get("akun_nama") or r.get("akun_handle") or "(akun lama)")
        mode = mode_per_lead.get(r["lead_id"], "ai_aktif")
        if mode == "ai_aktif":
            takeover = (f"<form method='post' action='{dengan_token('/api/inbox/ambil-alih')}'>"
                        f"<input type='hidden' name='lead_id' value='{esc(r['lead_id'])}'>"
                        f"<input type='hidden' name='kembali' value='/inbox'>"
                        f"<p><button class='btn btn-primary' type='submit'>Ambil alih</button></p></form>")
        else:
            takeover = esc(_label_mode(mode))
        isi += (f"<tr><td>{fmt_waktu(r['waktu'])}</td>"
                f"<td><a href=\"/leads/{r['lead_id']}\">{esc(r['nama'])}</a></td>"
                f"<td>{lencana(r['channel'])}</td><td>{akun_txt}</td>"
                f"<td>{esc(r.get('intent') or '')}</td>"
                f"<td>{esc(r.get('stage') or '')}</td><td>{esc(r['isi'])}</td>"
                f"<td>{takeover}</td></tr>")
    isi += "</table>"
    return isi


def _kartu_channel(st: dict, batas_akun: int | None = None,
                   jumlah_channel: int = 0, tier: str | None = None) -> str:
    """Satu kartu channel di Pengaturan (G3 §4 Tahap 7).

    Cap lisensi (R19 L2, vonis 5 Des 2026): batas berlaku PER CHANNEL —
    bila jumlah akun tertaut channel ini sudah mencapai batas lisensi,
    form 'Tambah akun' disembunyikan dan diganti teks bahasa biasa.
    Kode universal tampil sebagai Lisensi Premium (setara Tier A,
    batas 10 per channel). Bagian 'Tambah akun' SERAGAM di semua tab
    channel (vonis 5 Des 2026): tampil selama jumlah akun channel itu
    di bawah batas lisensinya — termasuk Telegram/Messenger (penautan
    tetap diurus operator) dan channel 'segera hadir'.

    Form "Tambah akun" tersembunyi di balik tombol "Tambah Akun"
    (details/summary, vonis 5 Des 2026) — tidak tampil kosong di
    tampilan default; di batas lisensi tombol tidak tampil dan form
    tidak bisa dibuka."""
    ch, label = st["channel"], st["label"]
    cap_penuh = batas_akun is not None and jumlah_channel >= batas_akun
    if cap_penuh and tier:
        teks_cap = (f"{lisensi_mod.nama_lisensi(tier)} mengizinkan "
                    f"{batas_akun} akun operator per channel — channel ini "
                    f"sudah ada {jumlah_channel} akun tertaut, naikkan "
                    "lisensi untuk menambah akun")
    elif cap_penuh:
        teks_cap = ("Batas akun operator channel ini tercapai — naikkan "
                    "lisensi untuk menambah akun")
    else:
        teks_cap = ""
    pil = ("<span class='badge'>Terhubung</span>" if st["terhubung"]
           else "<span class='badge'>Segera hadir</span>" if st.get("segera_hadir")
           else "<span class='badge'>Belum terhubung</span>")
    isi = f"<div class='card kartu-channel'><h2>{esc(label)} {pil}</h2>"
    akun = st.get("akun") or []
    # Detail tidak ditampilkan bila sudah terwakili baris akun di tabel
    # (vonis 5 Des 2026): "Terhubung sebagai X (nomor)" + baris tabel yang
    # sama membuat satu akun tampil dua kali. Detail yang tidak menyebut
    # akun (mis. 'segera hadir', WAHA tidak menjawab) tetap tampil.
    detail = st.get("detail") or ""
    for a in akun:
        h = a.get("handle") or ""
        n = a.get("nama_tampilan") or ""
        if (h and h in detail) or (n and n in detail):
            detail = ""
            break
    if detail:
        isi += f"<p>{esc(detail)}</p>"
    caps = {a["id"]: a for a in caps_mod.caps_per_akun(ch)}
    if akun:
        isi += "<table><tr><th>Akun</th><th>Status</th><th>Caps hari ini</th><th></th></tr>"
        for a in akun:
            c = caps.get(a["id"], {})
            terpakai = c.get("terpakai", "-")
            cap = c.get("cap", "-")
            isi += (f"<tr><td>{esc(a.get('nama_tampilan') or a['handle'])}"
                    f"<br><span class='muted'>{esc(a['handle'])}</span>"
                    + (" <strong>(default)</strong>" if a.get("default_akun") else "")
                    + f"</td><td>{esc(a['status'])}</td>"
                    f"<td class='num'>{terpakai}/{cap}</td><td>")
            if not a.get("default_akun"):
                isi += (f"<form method='post' action='/api/akun/{a['id']}/default' "
                        f"style='display:inline'><button class='btn' type='submit'>"
                        f"Jadikan default</button></form> ")
            isi += (f"<form method='post' action='/api/akun/{a['id']}/putuskan' "
                    f"style='display:inline'><button class='btn' type='submit'>"
                    f"Putuskan</button></form></td></tr>")
        isi += "</table>"
    if st.get("segera_hadir"):
        isi += ("<p><button class='btn' type='button' disabled>"
                "Beri tahu saya bila tersedia</button></p>")
    if ch == "whatsapp":
        sesi = channels_mod._waha_sesi()
        status = ((sesi or {}).get("status") or "").upper()
        if status == "SCAN_QR_CODE":
            isi += ("<p>Pindai kode QR ini dengan WhatsApp di HP kamu:</p>"
                    "<p><img src='/api/wa-qr' alt='Kode QR WhatsApp' "
                    "style='max-width:280px;border-radius:16px'></p>")
        if st["terhubung"]:
            # Vonis 5 Des 2026: akun sudah terhubung → status "Terhubung"
            # (tombol nonaktif), bukan tombol konfirmasi scan.
            isi += ("<p><button class='btn btn-primary' type='button' "
                    "disabled>Terhubung</button></p>")
        else:
            isi += ("<form method='post' action='/api/onboarding/langkah1'>"
                    "<input type='hidden' name='aksi' value='scan'>"
                    "<button class='btn btn-primary' type='submit'>Saya sudah scan</button>"
                    "</form>")
    elif ch == "telegram":
        # R43: penautan Telegram lewat wizard — pindai QR (1 menit)
        # atau masuk dengan kode login.
        isi += ("<p class='muted'>Penautan Telegram lewat wizard — pindai "
                "kode QR dengan aplikasi Telegram (1 menit), atau masuk "
                "dengan kode login.</p>"
                "<p><a class='btn btn-primary' href='/telegram-wizard'>"
                "Buka wizard Telegram</a></p>")
    elif ch in ("messenger", "instagram"):
        # R43: Meta OAuth 1 klik — Facebook Login → pilih Page → Page
        # token tersimpan server-side; IG Business yang tertaut ke Page
        # ikut terhubung untuk DM. Kirim DM IG lewat campaign BELUM
        # dibangun (jalur kirim menyusul).
        if not oauth_mod.konfigurasi_tersedia("meta"):
            isi += ("<p class='muted'>Penautan Facebook belum disiapkan — "
                    "operator perlu menyimpan app secret aplikasi Meta "
                    "CRM Studio di code/.env.messenger (sekali saja).</p>")
        else:
            isi += ("<p><a class='btn btn-primary' "
                    "href='/api/oauth/meta/mulai'>Hubungkan Page "
                    "Facebook</a></p>")
        rec_meta = oauth_mod.baca_akun("meta") or {}
        if rec_meta.get("page_nama"):
            teks_ig = (f" — Instagram Business @{esc(rec_meta.get('ig_username'))}"
                       if rec_meta.get("ig_username") else "")
            isi += (f"<p>Page tertaut: <strong>{esc(rec_meta.get('page_nama'))}"
                    f"</strong>{teks_ig}.</p>")
    elif ch in ("threads", "linkedin", "tiktok"):
        # R43: OAuth identitas 1 klik — kirim DM otomatis TIDAK dibangun
        # untuk ketiga channel ini (kebijakan platform); pengiriman
        # tetap manual.
        if not oauth_mod.konfigurasi_tersedia(ch):
            isi += (f"<p class='muted'>Penautan {esc(label)} belum "
                    f"disiapkan — kredensial developer (App ID + secret) "
                    f"belum diisi operator di server (code/.env.{ch}). "
                    f"Minta operator mengisinya sekali via Secure Vault, "
                    f"lalu coba lagi.</p>")
        else:
            isi += (f"<p><a class='btn btn-primary' "
                    f"href='/api/oauth/{ch}/mulai'>Masuk dengan "
                    f"{esc(label)}</a></p>")
            if ch == "tiktok":
                isi += ("<p class='muted'>Catatan: TikTok Web mewajibkan "
                        "redirect https — bila Studio hanya di localhost "
                        "http, penautan TikTok tidak bisa jalan sampai ada "
                        "callback HTTPS publik.</p>")
        if ch == "linkedin":
            # R44: pencarian + impor manual LinkedIn hidup di
            # /cari-lead (Studio tidak pernah me-request linkedin.com).
            # Di luar cabang konfigurasi OAuth di atas — impor manual
            # TIDAK butuh kredensial developer sama sekali.
            isi += (f"<p><a class='btn' href='{dengan_token('/cari-lead')}'>"
                    "Cari di LinkedIn + impor satu per satu →</a></p>"
                    "<p class='muted'>Scrape follower LinkedIn TIDAK "
                    "dibangun (ToS §8.2, risiko banned) — yang ada: "
                    "buka pencarian LinkedIn di tab sendiri, lalu "
                    "impor profil satu per satu lewat bookmarklet.</p>")
    # Bagian tambah akun SERAGAM di semua tab channel (vonis 5 Des 2026):
    # tampil selama jumlah akun channel itu < batas per channel.
    if cap_penuh:
        isi += f"<p>{esc(teks_cap)}</p>"
    else:
        if ch == "whatsapp":
            isi += ("<h2>Tambah akun WhatsApp</h2>"
                    "<details class='tambah-akun'>"
                    "<summary class='btn btn-primary'>Tambah Akun</summary>"
                    "<form method='post' action='/api/akun/tautkan'>"
                    "<input type='hidden' name='channel' value='whatsapp'>"
                    "<label for='wa-handle'>Nomor (diawali 62)</label>"
                    "<input type='text' id='wa-handle' name='handle' "
                    "placeholder='628000000000'>"
                    "<label for='wa-nama'>Nama yang tampil</label>"
                    "<input type='text' id='wa-nama' name='nama' "
                    "placeholder='Nomor usaha kedua'>"
                    "<p><button class='btn btn-primary' type='submit'>Tautkan akun</button></p>"
                    "</form></details>")
        else:
            isi += (f"<h2>Tambah akun {esc(label)}</h2>"
                    f"<details class='tambah-akun'>"
                    f"<summary class='btn btn-primary'>Tambah Akun</summary>"
                    f"<form method='post' action='/api/akun/tautkan'>"
                    f"<input type='hidden' name='channel' value='{ch}'>"
                    f"<label for='{ch}-handle'>Nama akun / handle</label>"
                    f"<input type='text' id='{ch}-handle' name='handle' "
                    f"placeholder='@namakamu'>"
                    f"<label for='{ch}-nama'>Nama yang tampil</label>"
                    f"<input type='text' id='{ch}-nama' name='nama' "
                    f"placeholder='Akun usaha'>"
                    f"<p><button class='btn btn-primary' type='submit'>Tautkan akun</button></p>"
                    f"</form></details>")
            if ch in ("instagram", "threads", "linkedin", "tiktok"):
                isi += ("<p class='muted'>Penautan lewat OAuth 1 klik (R43) "
                        "di atas — kirim DM otomatis TIDAK dibangun untuk "
                        "channel ini (kebijakan platform); pengiriman tetap "
                        "manual. Form tambah akun manual di sini tetap ada "
                        "sebagai catatan.</p>")
    isi += "</div>"
    return isi


def hal_pengaturan(q: dict | None = None,
                   akun_sesi: str | None = None) -> str:
    """Layar Pengaturan → Channel (G3 §4 Tahap 7, vonis 5 Des 2026):
    7 channel sebagai menu/tab bergantian — satu channel tampil per
    waktu, sisanya tersembunyi sampai tabnya dipilih (?channel=...).
    Tab default = channel pertama yang punya akun default, atau channel
    pertama bila belum ada akun default. Kartu ringkas lisensi (R19)
    di atas + cap tier per channel diserahkan ke _kartu_channel."""
    q = q or {}
    # Vonis 5 Des 2026: kalimat pembuka "Sambungkan akunmu sendiri ..."
    # dihapus dari halaman Pengaturan.
    isi = ""
    # R35 — vonis Patria 5 Des 2026 ~17:00 WIB: pengaturan Tema pindah
    # dari header (teks "Tema: Sistem · crm_studio" dihapus) ke seksi
    # sendiri di sini. Pilihan mengikuti BINDER: Sistem (ikut sistem
    # operasi — perilaku yang sudah ada), Terang, Gelap; default Sistem.
    # Disimpan di localStorage per browser (kunci 'crm-studio-tema'):
    # preferensi tampilan, bukan data tenant — tanpa skema DB baru.
    # Skrip tema di SHELL membacanya di semua halaman sebelum halaman
    # tampil; radio di bawah menandai pilihan tersimpan dan menyimpan
    # pilihan baru lewat window.__crmTemaSet.
    isi += ("<div class='card'><h2>Tema</h2>"
            "<p>Pilih tampilan Studio. Sistem mengikuti pengaturan "
            "sistem operasi perangkat ini.</p>"
            "<div class='tema-pilihan' role='radiogroup' aria-label='Tema'>"
            "<label><input type='radio' name='tema' value='sistem'> Sistem</label>"
            "<label><input type='radio' name='tema' value='terang'> Terang</label>"
            "<label><input type='radio' name='tema' value='gelap'> Gelap</label>"
            "</div>"
            "<script>try{var b=window.__crmTema?window.__crmTema():'sistem';"
            "var r=document.querySelectorAll(\"input[name='tema']\");"
            "for(var i=0;i<r.length;i++){if(r[i].value===b)r[i].checked=true;"
            "r[i].addEventListener('change',function(){"
            "if(window.__crmTemaSet)window.__crmTemaSet(this.value)})}}"
            "catch(e){}</script></div>")
    try:
        st_lis = lisensi_mod.status_lisensi(akun_sesi=akun_sesi)
    except Exception:
        st_lis = {"aktif": False, "tier": None, "batas_akun": None,
                  "alasan": "tidak-ada", "kedaluwarsa": None,
                  "sisa_hari": None}
    if st_lis.get("aktif"):
        kartu_lis = ("<div class='card'><h2>Lisensi</h2><p>"
                     f"{esc(lisensi_mod.nama_lisensi(st_lis.get('tier')))}")
        if st_lis.get("kedaluwarsa"):
            kartu_lis += (", berlaku sampai "
                          + esc(_format_tanggal_id(st_lis["kedaluwarsa"])))
        kartu_lis += (".</p><p><a class='btn' href='/lisensi'>"
                      "Buka Aktivasi Lisensi</a></p></div>")
        isi += kartu_lis
    try:
        semua = channels_mod.status_semua_channel()
    except Exception as e:  # noqa: BLE001
        return ("<p>Ada yang tidak beres saat memeriksa channel — coba muat "
                f"ulang halaman ini.</p><details><summary>Detail teknis</summary>"
                f"<pre>{esc(type(e).__name__)}: {esc(e)}</pre></details>")
    kanal = [st["channel"] for st in semua]
    dipilih = (q.get("channel") or [""])[0]
    if dipilih not in kanal:
        dipilih = None
        for st in semua:
            akun = st.get("akun") or []
            if any(a.get("default_akun") for a in akun):
                dipilih = st["channel"]
                break
        if dipilih is None:
            dipilih = kanal[0] if kanal else "whatsapp"
    # Vonis 5 Des 2026 ~10:37 WIB: tab channel sebagai notch yang
    # menyatu dengan kartu setting di bawahnya — dulu tautan teks
    # berjajar dipisah "·", terpisah dari kartu. Tab aktif <span>
    # (bukan tautan — klik tidak perlu memuat ulang halaman yang sama).
    isi += "<div class='tab-channel'>"
    for st in semua:
        label = st["label"]
        if st["channel"] == dipilih:
            isi += (f"<span class='tab aktif' aria-current='true'>"
                    f"{esc(label)}</span>")
        else:
            isi += (f"<a class='tab' href='/pengaturan?channel={st['channel']}'>"
                    f"{esc(label)}</a>")
    isi += "</div>"
    for st in semua:
        if st["channel"] != dipilih:
            continue
        try:
            jumlah = channels_mod.jumlah_akun_channel(st["channel"])
        except Exception:
            jumlah = len(st.get("akun") or [])
        isi += _kartu_channel(st, batas_akun=st_lis.get("batas_akun"),
                              jumlah_channel=jumlah,
                              tier=st_lis.get("tier"))
    onb = baca_onboarding()
    # Vonis 5 Des 2026: Profile yang sudah lengkap berbunyi
    # "Profile Lengkap", bukan "Langkah Pengaturan Profile: 3 dari 3
    # — selesai."; bila belum lengkap, progres langkahnya tetap tampil.
    if onb.get("selesai"):
        teks_profile = "Profile Lengkap"
    else:
        teks_profile = (f"Langkah Pengaturan Profile: {esc(str(onb.get('langkah', 1)))} dari 3 — "
                        "belum selesai.")
    isi += ("<div class='card'><h2>Pengaturan Profile</h2>"
            f"<p>{teks_profile}</p>"
            "<p><a class='btn btn-primary' href='/onboarding'>Profile</a></p></div>")
    # R40: tautan wizard Telegram — sambungkan akun Telegram supaya grup
    # Telegram bisa di-scrape dari menu Grup.
    st_w = tg_mod.status_wizard()
    if st_w.get("terhubung"):
        akun_w = st_w.get("akun") or {}
        ket_w = ("Telegram terhubung sebagai "
                 f"{esc(akun_w.get('nama') or 'akun Telegram')}"
                 + (f" (@{esc(akun_w['username'])})"
                    if akun_w.get("username") else "")
                 + " — grup Telegram bisa di-scrape dari menu Grup.")
    else:
        ket_w = ("Telegram belum disiapkan — buka wizard dan pindai kode "
                 "QR (1 menit), atau masuk dengan kode login, supaya grup "
                 "Telegram bisa di-scrape dari menu Grup.")
    isi += ("<div class='card'><h2>Telegram — scrape grup</h2>"
            f"<p>{ket_w}</p>"
            "<p><a class='btn' href='/telegram-wizard'>"
            "Buka wizard Telegram</a></p></div>")
    return isi


def hal_masuk() -> str:
    """Login akun BINDER (G3/R15) — gerbang masuk Studio, menggantikan token URL."""
    isi = ("<p>Masuk memakai akun BINDER kamu. Tidak ada akun Studio yang "
           "terpisah — Studio hanya untuk BINDER.</p>"
           "<form method='post' action='/api/masuk'>"
           "<label for='akun_binder'>Nama akun BINDER</label>"
           "<input type='text' id='akun_binder' name='akun_binder' "
           "placeholder='nama akun BINDER kamu' required>"
           "<label for='kode'>Kode akses</label>"
           "<input type='text' id='kode' name='kode' "
           "placeholder='kode akses dari BINDER' required>"
           "<p class='muted'>Kode akses diterbitkan BINDER saat Studio "
           "dihubungkan (satu klik dari BINDER). Kode tidak pernah tampil "
           "di alamat web dan tidak pernah dikirim lewat chat.</p>"
           "<p><button class='btn btn-primary' type='submit'>Masuk</button></p>"
           "</form>")
    if not STUDIO_TOKEN:
        isi += ("<p class='muted'>Catatan: Studio berjalan tanpa kode akses "
                "(mode terbuka) — masuk apa pun diterima.</p>")
    return isi


def hal_onboarding(q: dict | None = None) -> str:
    """Onboarding 3 langkah (G3 §5)."""
    q = q or {}
    onb = baca_onboarding()
    try:
        langkah = int((q.get("langkah") or [str(onb.get("langkah", 1))])[0])
    except ValueError:
        langkah = 1
    langkah = max(1, min(3, langkah))
    if onb.get("selesai"):
        isi = ("<p>Pengaturan Profile sudah selesai. Kamu bisa mengulang langkah mana "
               "pun di bawah ini.</p>")
    else:
        isi = ""
    if langkah == 1:
        st = channels_mod.status_channel("whatsapp")
        isi += "<h2>Langkah 1 dari 3 — Sambungkan WhatsApp</h2>"
        if st["terhubung"]:
            isi += (f"<p>{esc(st['detail'])}</p>"
                    "<p>WhatsApp kamu sudah tersambung — lanjut ke langkah "
                    "berikutnya.</p>")
        else:
            isi += f"<p>{esc(st['detail'])}</p>"
            if ((channels_mod._waha_sesi() or {}).get("status") or "").upper() == "SCAN_QR_CODE":
                isi += ("<p>Pindai kode QR ini dengan WhatsApp di HP kamu:</p>"
                        "<p><img src='/api/wa-qr' alt='Kode QR WhatsApp' "
                        "style='max-width:280px;border-radius:16px'></p>")
        # Vonis 5 Des 2026: akun sudah terhubung → tombol berbunyi
        # "Terhubung", bukan "Saya sudah scan". Tombol tetap submit agar
        # langkah 1 bisa dicatat terhubung dan lanjut ke langkah 2 —
        # "Nanti saja" mencatatnya sebagai dilewati, jadi bukan jalan
        # maju yang benar untuk akun yang sudah terhubung.
        label_scan = "Terhubung" if st["terhubung"] else "Saya sudah scan"
        isi += ("<form method='post' action='/api/onboarding/langkah1' "
                "style='display:inline'>"
                "<input type='hidden' name='aksi' value='scan'>"
                f"<button class='btn btn-primary' type='submit'>{label_scan}</button>"
                "</form> "
                "<form method='post' action='/api/onboarding/langkah1' "
                "style='display:inline'>"
                "<input type='hidden' name='aksi' value='nanti'>"
                "<button class='btn' type='submit'>Nanti saja</button></form>"
                "<p class='muted'>Tanpa WhatsApp, campaign tidak bisa jalan — "
                "kamu tetap bisa lanjut dan menyambungkannya nanti dari "
                "Pengaturan.</p>")
        return isi
    if langkah == 2:
        isi += "<h2>Langkah 2 dari 3 — Usahamu apa?</h2>"
        isi += ("<form method='post' action='/api/onboarding/langkah2'>"
                "<label for='nama_usaha'>Nama usaha</label>"
                "<input type='text' id='nama_usaha' name='nama_usaha' "
                f"value='{esc(onb.get('nama_usaha') or '')}' "
                "placeholder='Nama usahamu' required>"
                "<label for='kategori'>Kategori usaha</label>"
                "<select id='kategori' name='kategori'>")
        for kat in ("Kuliner", "Retail", "Klinik", "Hotel", "Lainnya"):
            sel = " selected" if onb.get("kategori") == kat else ""
            isi += f"<option{sel}>{kat}</option>"
        isi += ("</select>"
                "<label for='kota'>Kota</label>"
                "<input type='text' id='kota' name='kota' "
                f"value='{esc(onb.get('kota') or 'Surabaya')}' required>"
                "<label for='tujuan'>Tujuanmu memakai Studio</label>"
                "<select id='tujuan' name='tujuan'>")
        for nilai, label in (("cari pelanggan baru", "Cari pelanggan baru"),
                             ("follow-up pelanggan lama", "Follow-up pelanggan lama"),
                             ("isi database", "Isi database")):
            sel = " selected" if onb.get("tujuan") == nilai else ""
            isi += f"<option value='{nilai}'{sel}>{label}</option>"
        isi += ("</select>"
                "<label for='alat_ekspor'>Hasilnya nanti mau dipakai ke mana?</label>"
                "<select id='alat_ekspor' name='alat_ekspor'>")
        for nilai, label in (("CSV", "Unduh sebagai CSV"),
                             ("kirim ke campaign", "Kirim ke campaign"),
                             ("custom audience", "Custom audience (lewat CSV)")):
            sel = " selected" if onb.get("alat_ekspor") == nilai else ""
            isi += f"<option value='{nilai}'{sel}>{label}</option>"
        isi += ("</select>"
                "<p class='muted'>Dua pilihan ini dipakai sebagai default: "
                "tujuan mengusulkan pencarian pertama, alat ekspor menjadi "
                "tujuan akhir hasil scrape.</p>"
                "<p><button class='btn btn-primary' type='submit'>Lanjut</button></p>"
                "</form>")
        return isi
    # Langkah 3.
    isi += "<h2>Langkah 3 dari 3 — Lead pertamamu</h2>"
    isi += ("<p>Pilih satu cara untuk mendapatkan lead pertama:</p>"
            "<p><a class='btn btn-primary' href='/cari-lead'>Cari di Google Maps</a> "
            "<a class='btn' href='/'>Impor CSV</a></p>")
    total_lead = int(db.query_scalar("SELECT count(*) FROM leads"))
    isi += f"<p>Total lead di database sekarang: <strong>{total_lead}</strong>.</p>"
    usulan = usulan_campaign_pertama()
    if usulan:
        isi += (f"<div class='card'><h2>Usulan campaign pertamamu</h2>"
                f"<p>Kami menemukan {usulan['jumlah']} lead di segmen "
                f"<strong>{esc(usulan['nama'])}</strong> — buat campaign "
                f"pertamamu dari segmen ini?</p>"
                f"<form method='post' action='/api/campaigns/buat'>"
                f"<input type='hidden' name='segment_id' value='{usulan['segment_id']}'>"
                f"<label for='nama-campaign'>Nama campaign</label>"
                f"<input type='text' id='nama-campaign' name='nama' "
                f"value='Campaign pertama — {esc(usulan['nama'])}' required>"
                f"<input type='hidden' name='channel' value='whatsapp'>"
                f"<p><button class='btn btn-primary' type='submit'>Buat campaign</button></p>"
                f"</form></div>")
    else:
        isi += ("<p class='muted'>Belum ada lead — cari lead atau impor CSV "
                "dulu, nanti usulan segmen + campaign muncul di sini.</p>")
    isi += ("<form method='post' action='/api/onboarding/selesai'>"
            "<button class='btn btn-primary' type='submit'>Selesai — ke Dashboard</button></form>")
    return isi


def peta_rows():
    """Baris lead berkoordinat — dipakai /peta (SVG fallback + GeoJSON)."""
    return db.query(
        "SELECT l.id, l.nama, l.kota, l.latitude, l.longitude, "
        "ls.kategori FROM leads l JOIN lead_stages ls ON ls.lead_id = l.id "
        "WHERE l.latitude IS NOT NULL AND l.longitude IS NOT NULL")


def hal_peta() -> str:
    """Peta sebaran lead — Leaflet + tile OpenStreetMap, fallback SVG.

    Repo market-heatmap tidak ada di VM; peta ini hanya menampilkan titik
    dari koordinat nyata hasil scrape (resto-surabaya.csv). Lead tanpa
    koordinat dicatat jumlahnya, bukan dikarang posisinya. Leaflet
    di-vendor di code/static/ (bukan CDN, R2); bila Leaflet/data/tile
    gagal, SVG di #peta-fallback tetap tampil (logika di static/peta.js).
    """
    rows = peta_rows()
    total = int(db.query_scalar("SELECT count(*) FROM leads"))
    tanpa = total - len(rows)
    if not rows:
        return ("<p class='muted'>Belum ada lead berkoordinat.</p>"
                f"<p>Total lead: {total} (tanpa koordinat: {tanpa}).</p>")
    lats = [float(r["latitude"]) for r in rows]
    lngs = [float(r["longitude"]) for r in rows]
    lat_min, lat_max = min(lats), max(lats)
    lng_min, lng_max = min(lngs), max(lngs)
    # Padding 5% supaya titik tepi tidak menempel bingkai.
    pad_lat = max((lat_max - lat_min) * 0.05, 0.001)
    pad_lng = max((lng_max - lng_min) * 0.05, 0.001)
    lat_min -= pad_lat
    lat_max += pad_lat
    lng_min -= pad_lng
    lng_max += pad_lng
    W, H = 1000, 560
    # Vonis 5 Des 2026 ~10:32 WIB (warna penanda /peta): hot = maroon
    # #800000 (bukan lagi hijau), blokir = dark grey #444444 (bukan
    # lagi abu-abu sedang). Cold biru + warm orange tidak berubah.
    # Maroon/dark-grey dipakai sebagai WARNA ISI (fill) — teks murni
    # #800000/#444444 tidak terbaca di permukaan gelap, jadi lencana
    # .stage-hot/.stage-blokir di bawah memakai fill + teks putih.
    WARNA = {"cold": "#8fb8e8", "warm": "#f2c48d", "hot": "#e8a0a0",
             "blokir": "#9a9a9a"}
    titik = []
    for r in rows:
        x = (float(r["longitude"]) - lng_min) / (lng_max - lng_min) * W
        y = H - (float(r["latitude"]) - lat_min) / (lat_max - lat_min) * H
        warna = WARNA.get(r["kategori"], "#9a9a9a")
        titik.append(
            f'<a href="/leads/{r["id"]}"><circle cx="{x:.0f}" cy="{y:.0f}" '
            f'r="7" fill="{warna}"><title>{esc(r["nama"])} — '
            f'{esc(r["kota"] or "")} ({esc(r["kategori"])})</title>'
            f'</circle></a>')
    per_kota = db.query(
        "SELECT kota, count(*) AS j FROM leads "
        "WHERE latitude IS NOT NULL GROUP BY kota ORDER BY j DESC")
    # Vonis 5 Des 2026 (lebar kolom): SVG fallback peta dibuat fluid
    # (viewBox + width:100%) — dulu lebarnya kaku 1000px sehingga di
    # window lebar berhenti sebelum tepi kartu, seperti main dulu.
    svg = (f"<svg viewBox='0 0 {W} {H}' style='width:100%;height:auto;"
           f"max-width:100%;border:1px solid var(--openbot-border-strong);"
           f"border-radius:16px;background:var(--openbot-bg-surface-raised)'>"
           + "".join(titik) + "</svg>")
    isi = (f"<p>{len(rows)} lead berkoordinat dari {total} total "
           f"(tanpa koordinat: {tanpa} — tidak tampil di peta). "
           f"Rentang: lat {lat_min:.4f}–{lat_max:.4f}, "
           f"lng {lng_min:.4f}–{lng_max:.4f}.</p>"
           "<p><span style='color:#8fb8e8'>●</span> Cold "
           "<span style='color:#f2c48d'>●</span> Warm "
           "<span style='color:#e8a0a0'>●</span> Hot "
           "<span style='color:#9a9a9a'>●</span> Blokir "
           "(klik titik untuk membuka lead)</p>"
           "<link rel='stylesheet' href='/static/leaflet/leaflet.css'>"
           "<link rel='stylesheet' href='/static/markercluster/MarkerCluster.css'>"
           "<link rel='stylesheet' href='/static/markercluster/MarkerCluster.Default.css'>"
           "<div id='peta-leaflet' style='display:none;height:clamp(360px,55vh,640px);"
           "border:1px solid var(--openbot-border-strong);border-radius:16px'></div>"
           "<div id='peta-fallback'>"
           "<p id='peta-fallback-catatan' class='muted'></p>"
           + svg + "</div>"
           "<script src='/static/leaflet/leaflet.js'></script>"
           "<script src='/static/markercluster/leaflet.markercluster.js'></script>"
           "<script src='/static/peta.js'></script>")
    isi += "<h2>Per kota</h2><table><tr><th>Kota</th><th class='num'>Lead</th></tr>"
    for r in per_kota:
        isi += (f"<tr><td>{esc(r['kota'] or '(tanpa kota)')}</td>"
                f"<td class='num'>{r['j']}</td></tr>")
    isi += "</table>"
    return isi


def hal_monitor() -> str:
    """Status layanan + alert terbaru (dari monitor.py, Fase 5)."""
    status = {}
    if MONITOR_STATUS.exists():
        try:
            status = json.loads(MONITOR_STATUS.read_text())
        except Exception:
            status = {}
    komp = (status or {}).get("komponen", {})
    isi = f"<p>Pemeriksaan terakhir: {esc((status or {}).get('waktu', '-'))} WIB</p>"
    if not komp:
        isi += ("<p class='muted'>Belum ada hasil monitor — jalankan "
                "`python3 code/monitor.py --check`.</p>")
    else:
        isi += ("<table><tr><th>Komponen</th><th>Status</th><th>Detail</th></tr>")
        for nama, cek in komp.items():
            isi += (f"<tr><td>{esc(nama)}</td><td>{esc(cek.get('level', ''))}</td>"
                    f"<td>{esc(cek.get('detail', ''))}</td></tr>")
        isi += "</table>"
    alert = []
    if ALERTS_PATH.exists():
        lines = ALERTS_PATH.read_text(encoding="utf-8",
                                      errors="replace").splitlines()
        for line in reversed(lines[-20:]):
            try:
                alert.append(json.loads(line))
            except Exception:
                continue
    isi += "<h2>Alert terbaru</h2>"
    if not alert:
        isi += "<p class='muted'>Belum ada alert.</p>"
    else:
        isi += ("<table><tr><th>Waktu</th><th>Level</th><th>Komponen</th>"
                "<th>Detail</th></tr>")
        for a in alert:
            isi += (f"<tr><td>{esc(a.get('waktu', ''))}</td>"
                    f"<td>{esc(a.get('level', ''))}</td>"
                    f"<td>{esc(a.get('komponen', ''))}</td>"
                    f"<td>{esc(a.get('detail', ''))}</td></tr>")
        isi += "</table>"
    return isi


def ekspor_csv(scope: str) -> tuple[str, str]:
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(["nama", "telepon", "email", "website", "kota", "alamat", "kategori",
                "rating", "jumlah_ulasan", "sumber", "asal_grup", "minat", "skor",
                "status_email", "funnel", "campaign_terakhir", "cta_terakhir",
                "flag_atensi", "kemungkinan_kebutuhan"])
    where = ""
    if scope in ("cold", "warm", "hot", "blokir"):
        where = "WHERE ls.kategori = %s" % db.esc(scope)
    elif scope.startswith("segment:"):
        nama = scope.split(":", 1)[1]
        where = ("WHERE l.id IN (SELECT lead_id FROM lead_segments ls2 "
                 "JOIN segments s ON s.id = ls2.segment_id WHERE s.nama = %s)"
                 % db.esc(nama))
    rows = db.query(
        "SELECT l.nama, l.telepon, l.email, l.website, l.kota, l.alamat, "
        "l.kategori, l.rating, l.jumlah_ulasan, l.sumber, l.asal_grup, l.minat, "
        "l.skor, l.status_email, ls.kategori AS funnel, "
        "(SELECT c.nama FROM campaigns c WHERE c.id = ls.campaign_id) AS campaign, "
        "ls.cta, ls.flag_atensi FROM leads l "
        "JOIN lead_stages ls ON ls.lead_id = l.id " + where + " ORDER BY l.nama")
    for r in rows:
        # R23: kemungkinan kebutuhan (label + alasan) sebagai satu sel.
        label_butuh, alasan_butuh = segment_mod.kemungkinan_kebutuhan(r)
        w.writerow([r["nama"], r["telepon"], r["email"], r["website"], r["kota"],
                    r["alamat"], r["kategori"], r["rating"], r["jumlah_ulasan"],
                    r["sumber"], r["asal_grup"], ",".join(r["minat"] or []),
                    r["skor"], r["status_email"], r["funnel"], r["campaign"],
                    r["cta"], "ya" if r["flag_atensi"] else "tidak",
                    f"{label_butuh} ({alasan_butuh})"])
    return f"crm-studio-{scope}.csv", out.getvalue()


# ---------------- aksi ----------------

def _slug(nama: str) -> str:
    return "".join(c if c.isalnum() else "-" for c in nama.lower())


def aksi_start(cid: str) -> str:
    c = db.query_one("SELECT * FROM campaigns WHERE id = %s" % db.esc(cid))
    if c is None:
        return "campaign tidak ditemukan"
    if pid_runner(cid):
        return "runner sudah jalan untuk campaign ini"
    aturan = c.get("aturan") or {}
    kirim_nyata = bool(aturan.get("batch_disetujui"))
    if kirim_nyata:
        db.exec_sql("UPDATE campaigns SET status = 'berjalan' WHERE id = %s"
                    % db.esc(cid))
        runner_mod.stop_path(cid).unlink(missing_ok=True)
    logf = open(BASE / "data" / f"studio-runner-{_slug(c['nama'])}.log",
                "a", encoding="utf-8")
    env = dict(os.environ)
    proc = subprocess.Popen(
        [sys.executable, str(BASE / "campaign_runner.py"),
         "--campaign", c["nama"], "--send" if kirim_nyata else "--dry-run"],
        stdout=logf, stderr=subprocess.STDOUT, start_new_session=True, env=env)
    (BASE / "data" / f"runner-{cid}.pid").write_text(str(proc.pid))
    return (f"runner dimulai (PID {proc.pid}, "
            f"mode {'KIRIM NYATA' if kirim_nyata else 'DRY-RUN — batch belum disetujui'})")


def aksi_stop(cid: str) -> str:
    runner_mod.minta_berhenti(cid)
    pid = pid_runner(cid)
    if pid:
        try:
            os.kill(pid, signal.SIGTERM)
        except OSError:
            pass
        (BASE / "data" / f"runner-{cid}.pid").unlink(missing_ok=True)
        return f"campaign dihentikan (runner PID {pid} dimatikan)"
    return "campaign dihentikan (tidak ada runner yang jalan)"


# ---------------- server ----------------

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def _html(self, kode: int, judul: str, isi: str) -> None:
        akun = _sesi_akun(self.headers.get("Cookie"))
        if akun:
            peringatan = (f' <span>Masuk sebagai {esc(akun)} (BINDER) · '
                          f"<a href='/masuk'>Ganti akun</a></span>")
        elif STUDIO_TOKEN:
            peringatan = (' <span class="warn">belum masuk — '
                          "<a href='/masuk'>Masuk dengan akun BINDER</a></span>")
        else:
            peringatan = (' <span class="warn">tanpa auth — hanya jaringan Tailscale</span>')
        jalur = getattr(self, "_jalur", "/")
        data = SHELL.format(judul=esc(judul), css=CSS, isi=isi,
                            db=db.db_name(), sidebar=sidebar_html(jalur, akun),
                            peringatan=peringatan).encode()
        self.send_response(kode)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _token_ok(self, q: dict) -> bool:
        """Gerbang akses Studio (Fase 5 + G3/R15).

        Urutan: (1) koneksi loopback (127.0.0.1/::1) selalu diizinkan —
        semua akses sah (VM lokal + terowongan SSH balik dari MacBook Patria)
        tiba lewat loopback; (2) sesi login BINDER yang sah (cookie) —
        jalan masuk utama sejak G3, token tidak lagi dipakai di URL;
        (3) bila STUDIO_TOKEN tidak diset, akses terbuka (Fase 4);
        (4) token di query/header — FALLBACK yang dipertahankan supaya
        kontrak auth test_fase5.py (test_14–18) tetap hijau; akses remote
        tanpa sesi dan tanpa token tetap ditolak.
        (Perbaikan 30 Nov 2026 14:35 WIB: Patria terkunci 401 di MacBook
        padahal aksesnya tiba lewat loopback — token tidak pernah dikirim
        ke chat.)"""
        if self.client_address[0] in ("127.0.0.1", "::1"):
            return True
        try:
            if _sesi_akun(self.headers.get("Cookie")):
                return True
        except Exception:
            pass
        if not STUDIO_TOKEN:
            return True
        dari_q = (q.get("token") or [""])[0]
        dari_h = self.headers.get("X-Studio-Token") or ""
        return dari_q == STUDIO_TOKEN or dari_h == STUDIO_TOKEN

    def _unauthorized(self) -> None:
        data = ("<h1>401</h1><p>Studio ini hanya untuk akun BINDER — "
                "<a href='/masuk'>masuk dengan akun BINDER</a>.</p>").encode()
        self.send_response(401)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _redirect(self, lokasi: str, cookie: str | None = None) -> None:
        self.send_response(303)
        self.send_header("Location", lokasi)
        if cookie is not None:
            self.send_header("Set-Cookie", cookie)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _cookie_sesi(self, sid: str | None) -> str:
        if sid:
            return (f"{SESI_COOKIE}={sid}; Path=/; HttpOnly; "
                    f"Max-Age={SESI_UMUR_HARI * 86400}; SameSite=Lax")
        return (f"{SESI_COOKIE}=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax")

    def do_GET(self):
        parsed = urlparse(self.path)
        path, q = parsed.path, parse_qs(parsed.query)
        self._jalur = path
        try:
            if path == "/health":
                data = b'{"ok": true}'
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return
            if path == "/masuk":
                # Halaman login BINDER — bisa dibuka tanpa sesi/token.
                self._html(200, "Masuk", hal_masuk())
                return
            if path == "/lisensi":
                # Layar aktivasi — bisa dibuka tanpa sesi login dan
                # tanpa lisensi (pengguna baru belum masuk).
                self._html(200, "Aktivasi Lisensi", hal_lisensi())
                return
            if path == "/pembayaran":
                # Dashboard Pembayaran (R42): HANYA sesi owner.
                # Digerbang di sini (sebelum gerbang lisensi) supaya
                # penolakan tidak bocor jadi layar aktivasi.
                if not _akun_owner(self.headers.get("Cookie")):
                    self._html(403, "Pembayaran", _PESAN_BUKAN_OWNER)
                    return
                self._html(200, "Pembayaran", hal_pembayaran())
                return
            if path.startswith("/pembayaran/bukti/"):
                # Berkas bukti (R42): owner saja, anti path traversal.
                self._layani_bukti(path.split("/", 3)[3])
                return
            # R43: callback OAuth HARUS sebelum gerbang token — provider
            # me-redirect browser tanpa token Studio; yang melindungi
            # adalah state anti-CSRF sekali pakai (10 menit) di dalam
            # oauth_link.tukar_kode.
            if path.startswith("/api/oauth/") and path.endswith("/callback"):
                provider = path.split("/")[3]
                self._layani_oauth_callback(provider, q)
                return
            if not self._token_ok(q):
                self._unauthorized()
                return
            # Gerbang lisensi (R19): tanpa lisensi, semua halaman selain
            # /masuk, /lisensi, /api/lisensi/*, /health menampilkan layar
            # aktivasi. Kedaluwarsa TIDAK digerbang (dashboard tetap bisa
            # dibaca, hanya tool yang dijeda) — lihat halaman_aktivasi_perlu.
            if not path.startswith("/api/lisensi/") and _butuh_aktivasi(
                    self.headers.get("Cookie")):
                self._html(200, "Aktivasi Lisensi", hal_lisensi())
                return
            if path == "/":
                self._html(200, "Dashboard",
                           hal_dashboard(q, akun_sesi=_sesi_akun(
                               self.headers.get("Cookie"))))
            elif path == "/database":
                self._html(200, "Database", hal_database(q))
            elif path == "/panggilan":
                self._html(200, "Panggilan", hal_panggilan(q))
            elif path.startswith("/rekaman-suara/"):
                self._layani_rekaman(path[len("/rekaman-suara/"):])
            elif path == "/pengaturan":
                self._html(200, "Pengaturan", hal_pengaturan(
                    q, akun_sesi=_sesi_akun(self.headers.get("Cookie"))))
            elif path == "/onboarding":
                self._html(200, "Pengaturan Profile", hal_onboarding(q))
            elif path == "/api/wa-qr":
                self._layani_qr_wa()
            elif path == "/api/telegram-wizard/qr.png":
                # R43: gambar QR login Telegram (PNG dari URL login).
                try:
                    data = tg_mod.qr_png_bytes()
                except SystemExit as e:
                    self._html(404, "Kode QR", f"<p>{esc(str(e))}</p>")
                    return
                self.send_response(200)
                self.send_header("Content-Type", "image/png")
                self.send_header("Content-Length", str(len(data)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(data)
            elif path.startswith("/api/oauth/") and path.endswith("/mulai"):
                # R43: mulai OAuth — redirect browser ke provider.
                provider = path.split("/")[3]
                self._layani_oauth_mulai(provider)
            elif path == "/api/import/linkedin":
                # R44: konfirmasi impor LinkedIn (dibuka bookmarklet dari
                # halaman profil — data terisi, bisa dikoreksi; lead BARU
                # tersimpan sesudah user menekan "Simpan lead" di form).
                ambil = lambda k: (q.get(k) or [""])[0]
                isi = ("<h2>Impor profil LinkedIn</h2>"
                       "<p>Periksa datanya dulu — ini yang dibaca "
                       "bookmarklet dari halaman profil. Koreksi bila "
                       "salah, lalu tekan “Simpan lead”.</p>"
                       f"<form method='post' action='{dengan_token('/api/import/linkedin')}'>"
                       "<label for='imp-url'>URL profil LinkedIn</label>"
                       f"<input type='text' id='imp-url' name='url' value='{esc(ambil('url'))}' required>"
                       "<label for='imp-nama'>Nama</label>"
                       f"<input type='text' id='imp-nama' name='nama' value='{esc(ambil('nama'))}' required>"
                       "<label for='imp-headline'>Headline / jabatan</label>"
                       f"<input type='text' id='imp-headline' name='headline' value='{esc(ambil('headline'))}'>"
                       "<label for='imp-perusahaan'>Perusahaan saat ini</label>"
                       f"<input type='text' id='imp-perusahaan' name='perusahaan' value='{esc(ambil('perusahaan'))}'>"
                       "<label for='imp-lokasi'>Lokasi</label>"
                       f"<input type='text' id='imp-lokasi' name='lokasi' value='{esc(ambil('lokasi'))}'>"
                       "<label for='imp-website'>Website (opsional — untuk enrichment)</label>"
                       "<input type='text' id='imp-website' name='website'>"
                       "<p><label><input type='checkbox' name='hanya_email' value='1'> "
                       "Hanya simpan bila punya email</label><br>"
                       "<label><input type='checkbox' name='hanya_nomor' value='1'> "
                       "Hanya simpan bila punya nomor WhatsApp</label></p>"
                       "<p><button class='btn btn-primary' type='submit'>Simpan lead</button></p></form>")
                self._html(200, "Impor LinkedIn", isi)
            elif path == "/campaigns":
                self._html(200, "Campaign", hal_campaigns())
            elif path.startswith("/campaigns/"):
                bagian = path.split("/")[2:]
                if len(bagian) == 2 and bagian[1] == "draf":
                    self._html(200, "Draf", hal_draf(bagian[0]))
                else:
                    self._html(200, "Campaign",
                               hal_campaign_detail(path.split("/", 2)[2]))
            elif path == "/grup":
                self._html(200, "Grup", hal_grup(q))
            elif path == "/telegram-wizard":
                self._html(200, "Wizard Telegram", hal_telegram_wizard(q))
            elif path == "/cari-lead":
                self._html(200, "Cari lead baru", hal_cari_lead())
            elif path == "/enrichment":
                self._html(200, "Perkaya lead", hal_enrichment())
            elif path.startswith("/cari-lead/"):
                self._html(200, "Cari lead",
                           hal_cari_lead_job(path.split("/", 2)[2]))
            elif path.startswith("/api/cari-lead/"):
                job = jobs_mod.baca_job_db(path.split("/", 3)[3])
                if job is None:
                    job = jobs_mod.baca_job(path.split("/", 3)[3])
                if job is None:
                    data = b'{"error": "job tidak ditemukan"}'
                    kode = 404
                else:
                    data = json.dumps(job, ensure_ascii=False).encode()
                    kode = 200
                self.send_response(kode)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
            elif path == "/segmen":
                self._html(200, "Segmen", hal_segmen())
            elif path.startswith("/segmen/"):
                self._html(200, "Segmen",
                           hal_segmen_detail(path.split("/", 2)[2]))
            elif path == "/funnel":
                self._html(200, "Funnel", hal_funnel())
            elif path.startswith("/leads/"):
                self._html(200, "Lead", hal_lead(path.split("/", 2)[2]))
            elif path == "/inbox":
                self._html(200, "Inbox", hal_inbox(q))
            elif path == "/peta":
                self._html(200, "Peta Lead", hal_peta())
            elif path == "/api/peta.geojson":
                # GeoJSON lead berkoordinat (Leaflet di /peta) — query yang
                # sama dengan hal_peta(), tanpa menulis apa pun.
                feats = []
                for r in peta_rows():
                    feats.append({
                        "type": "Feature",
                        "geometry": {"type": "Point", "coordinates": [
                            float(r["longitude"]), float(r["latitude"])]},
                        "properties": {"id": str(r["id"]), "nama": r["nama"],
                                       "kota": r["kota"],
                                       "kategori": r["kategori"]}})
                data = json.dumps({"type": "FeatureCollection",
                                   "features": feats},
                                  ensure_ascii=False).encode()
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
            elif path.startswith("/static/"):
                self._layani_statis(path[len("/static/"):])
            elif path == "/monitor":
                self._html(200, "Monitor", hal_monitor())
            elif path.startswith("/media/"):
                bagian = path.split("/")
                if len(bagian) == 4:
                    self._layani_media(bagian[2], bagian[3])
                else:
                    self._html(404, "Tidak ditemukan", "<p>Berkas tidak ada.</p>")
            elif path == "/api/export":
                scope = (q.get("scope") or ["semua"])[0]
                nama, isi = ekspor_csv(scope)
                data = isi.encode()
                self.send_response(200)
                self.send_header("Content-Type", "text/csv; charset=utf-8")
                self.send_header("Content-Disposition",
                                 f'attachment; filename="{nama}"')
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
            else:
                self._html(404, "Tidak ditemukan", "<p>Halaman tidak ada.</p>")
        except Exception as e:  # noqa: BLE001
            self._html(500, "Error", "<p>Ada yang tidak beres — coba muat ulang halaman ini.</p>"
                            "<details><summary>Detail teknis (untuk operator)</summary><pre>"
                            f"{esc(type(e).__name__)}: {esc(e)}</pre></details>")

    def _layani_qr_wa(self) -> None:
        """Proxy tangkapan layar WAHA (G3): saat sesi menunggu scan, halaman
        sesi WAHA menampilkan kode QR — gambar itu yang diteruskan ke klien.
        Bila sesi sudah WORKING, WAHA menjawab 422 (tidak ada QR untuk
        dipindai) — pemanggil menampilkan status terhubung, bukan QR."""
        api_key = channels_mod.read_secret(channels_mod.BASE / ".env.waha",
                                           "WAHA_API_KEY")
        if not api_key:
            self._html(503, "Kode QR",
                       "<p>Kode QR belum tersedia — kunci WAHA tidak ditemukan.</p>")
            return
        try:
            req = urllib.request.Request(
                f"{channels_mod.WAHA_URL}/api/screenshot?session={channels_mod.SESSION}",
                headers={"x-api-key": api_key})
            with urllib.request.urlopen(req, timeout=10) as r:
                data = r.read()
            self.send_response(200)
            self.send_header("Content-Type", "image/png")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        except urllib.error.HTTPError as e:
            self._html(503, "Kode QR",
                       "<p>Kode QR belum tersedia "
                       f"(WAHA HTTP {e.code} — sesi mungkin sudah terhubung).</p>")
        except Exception as e:  # noqa: BLE001
            self._html(503, "Kode QR",
                       f"<p>Kode QR belum tersedia ({esc(type(e).__name__)}).</p>")

    def _layani_oauth_mulai(self, provider: str) -> None:
        """R43: mulai OAuth — redirect browser ke provider (Facebook /
        Threads / LinkedIn / TikTok). State anti-CSRF dibuat di sini."""
        if provider not in oauth_mod.PROVIDER:
            self._html(404, "Penautan akun",
                       "<p>Provider tidak dikenal.</p>")
            return
        try:
            url = oauth_mod.url_otorisasi(provider)
        except SystemExit as e:
            self._html(400, "Penautan akun", f"<p>{esc(str(e))}</p>")
            return
        self._redirect(url)

    def _layani_oauth_callback(self, provider: str, q: dict) -> None:
        """R43: callback OAuth dari provider — tanpa gerbang token Studio
        (provider me-redirect browser tanpa token); yang melindungi
        adalah state anti-CSRF sekali pakai (10 menit). Meta dengan
        >1 Page: tampilkan form pilih Page dulu."""
        if provider not in oauth_mod.PROVIDER:
            self._html(404, "Penautan akun",
                       "<p>Provider tidak dikenal.</p>")
            return
        if q.get("error"):
            alasan = ((q.get("error_description") or [""])[0]
                      or (q.get("error") or [""])[0])
            self._html(400, "Penautan akun",
                       "<p>Penautan dibatalkan / ditolak: "
                       f"{esc(alasan)}</p>")
            return
        kode = (q.get("code") or [""])[0]
        state = (q.get("state") or [""])[0]
        if not kode or not state:
            self._html(400, "Penautan akun",
                       "<p>Callback tidak lengkap (tanpa code / state).</p>")
            return
        if oauth_mod.cek_state(state) != provider:
            self._html(400, "Penautan akun",
                       "<p>State tidak valid atau kedaluwarsa — ulangi "
                       "penautan dari awal.</p>")
            return
        hasil, pesan = oauth_mod.tukar_kode(provider, kode)
        if hasil is None:
            self._html(400, "Penautan akun", f"<p>{esc(pesan)}</p>")
            return
        if provider == "meta":
            pages = hasil.get("pages") or []
            if len(pages) > 1:
                oauth_mod.simpan_pending_meta(hasil)
                opsi = "".join(
                    f"<label><input type='radio' name='page_id' "
                    f"value='{esc(str(pg.get('id')))}' required> "
                    f"{esc(pg.get('name') or '')}</label><br>"
                    for pg in pages)
                isi = ("<h2>Pilih Page Facebook</h2>"
                       "<p>Akun Facebook kamu mengelola lebih dari satu "
                       "Page — pilih Page yang mau ditautkan ke CRM Studio."
                       "</p>"
                       "<form method='post' action='/api/oauth/meta/pilih-page'>"
                       f"{opsi}"
                       "<p><button class='btn-primary' type='submit'>"
                       "Tautkan Page ini</button></p></form>")
                self._html(200, "Pilih Page", isi)
                return
            rec = oauth_mod.simpan_akun("meta", hasil, page=pages[0])
        else:
            rec = oauth_mod.simpan_akun(provider, hasil)
        akun_sesi = _sesi_akun(self.headers.get("Cookie"))
        try:
            row = oauth_mod.tautkan_akun_oauth(provider, rec, akun_sesi)
        except Exception as e:  # noqa: BLE001
            row = None
            catatan = f" Akun tertaut tapi gagal dicatat di channel: {esc(str(e))}"
        else:
            catatan = "" if row else (" Token tersimpan, tapi akun belum "
                                      "tercatat di channel (cek lisensi) — "
                                      "operator bisa mencatat manual.")
        nama = (rec.get("page_nama") or rec.get("username")
                or rec.get("nama") or provider)
        self._html(200, "Penautan akun",
                   f"<p>Akun <strong>{esc(nama)}</strong> sudah tertaut ke "
                   f"CRM Studio ({esc(oauth_mod.LABEL_PROVIDER.get(provider, provider))})."
                   f"{catatan}</p>"
                   "<p><a class='btn btn-primary' href='/pengaturan'>"
                   "Kembali ke Pengaturan</a></p>")

    def _layani_oauth_pilih_page(self, page_id: str) -> None:
        """R43: lengkapi penautan Meta sesudah user memilih Page."""
        if not page_id:
            self._html(400, "Pilih Page", "<p>Pilih dulu Page-nya.</p>")
            return
        rec, pesan = oauth_mod.pilih_page_meta(page_id)
        if rec is None:
            self._html(400, "Pilih Page", f"<p>{esc(pesan)}</p>")
            return
        akun_sesi = _sesi_akun(self.headers.get("Cookie"))
        try:
            oauth_mod.tautkan_akun_oauth("meta", rec, akun_sesi)
        except Exception:
            pass
        self._html(200, "Penautan akun",
                   f"<p>Page <strong>{esc(rec.get('page_nama') or '')}</strong> "
                   "sudah tertaut ke CRM Studio (Facebook).</p>"
                   "<p><a class='btn btn-primary' href='/pengaturan'>"
                   "Kembali ke Pengaturan</a></p>")

    def _layani_statis(self, rel: str) -> None:
        """Sajikan berkas statis yang di-vendor (Leaflet dkk, R2 self-host).

        Anti path traversal seperti _layani_media: hanya berkas di bawah
        code/static/ yang disajikan; di luar itu 404.
        """
        from urllib.parse import unquote
        nama = unquote(rel)
        statis = (BASE / "static").resolve()
        berkas = (statis / nama).resolve()
        if statis not in berkas.parents or not berkas.is_file():
            self._html(404, "Tidak ditemukan", "<p>Berkas tidak ada.</p>")
            return
        data = berkas.read_bytes()
        tipe = mimetypes.guess_type(nama)[0] or "application/octet-stream"
        self.send_response(200)
        self.send_header("Content-Type", tipe)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _layani_rekaman(self, rel: str) -> None:
        """Sajikan rekaman panggilan suara (R48 Tahap 2).

        Anti path traversal seperti _layani_statis: hanya berkas di bawah
        code/data/rekaman-suara/ yang disajikan; di luar itu 404.
        """
        from urllib.parse import unquote
        nama = unquote(rel)
        rekaman = (BASE / "data" / "rekaman-suara").resolve()
        berkas = (rekaman / nama).resolve()
        if rekaman not in berkas.parents or not berkas.is_file():
            self._html(404, "Tidak ditemukan", "<p>Berkas tidak ada.</p>")
            return
        data = berkas.read_bytes()
        tipe = mimetypes.guess_type(nama)[0] or "application/octet-stream"
        self.send_response(200)
        self.send_header("Content-Type", tipe)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _layani_media(self, cid: str, nama_url: str) -> None:
        """Sajikan berkas media campaign (anti path traversal)."""
        from urllib.parse import unquote
        nama = sanitasi_nama_file(unquote(nama_url))
        if nama != unquote(nama_url):
            self._html(404, "Tidak ditemukan", "<p>Berkas tidak ada.</p>")
            return
        berkas = (MEDIA_DIR / cid / nama).resolve()
        if MEDIA_DIR.resolve() not in berkas.parents or not berkas.is_file():
            self._html(404, "Tidak ditemukan", "<p>Berkas tidak ada.</p>")
            return
        data = berkas.read_bytes()
        tipe = mimetypes.guess_type(nama)[0] or "application/octet-stream"
        self.send_response(200)
        self.send_header("Content-Type", tipe)
        self.send_header("Content-Disposition",
                         f'attachment; filename="{nama}"')
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _layani_bukti(self, ref: str) -> None:
        """Kirim berkas bukti pembayaran (R42, owner saja)."""
        if not _akun_owner(self.headers.get("Cookie")):
            self._html(403, "Pembayaran", _PESAN_BUKAN_OWNER)
            return
        rec = bayar_mod.ambil_pengajuan(ref)
        if rec is None or not rec.get("bukti"):
            self._html(404, "Pembayaran", "<p>Bukti tidak ditemukan.</p>")
            return
        nama = rec["bukti"]
        if ".." in nama or "/" in nama or "\\" in nama:
            self._html(404, "Pembayaran", "<p>Bukti tidak ditemukan.</p>")
            return
        jalur = (bayar_mod.BUKTI_DIR / nama).resolve()
        if bayar_mod.BUKTI_DIR.resolve() not in jalur.parents \
                or not jalur.is_file():
            self._html(404, "Pembayaran", "<p>Bukti tidak ditemukan.</p>")
            return
        try:
            data = jalur.read_bytes()
        except OSError:
            self._html(404, "Pembayaran", "<p>Bukti tidak ditemukan.</p>")
            return
        tipe = bayar_mod.EKSTENSI_BUKTI.get(
            Path(nama).suffix.lower(), "application/octet-stream")
        self.send_response(200)
        self.send_header("Content-Type", tipe)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Content-Disposition", "inline")
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        self._jalur = path
        q = parse_qs(parsed.query)
        # /api/masuk, /api/keluar dan /lisensi bebas auth (login + aktivasi
        # itu sendiri gerbangnya). /api/lisensi/* juga bebas auth.
        bebas_auth = (path in ("/api/masuk", "/api/keluar", "/lisensi")
                      or path.startswith("/api/lisensi/"))
        if not bebas_auth and not self._token_ok(q):
            self._unauthorized()
            return
        # Baca body mentah; multipart (unggah berkas) vs urlencoded biasa.
        # Dibaca SEBELUM gerbang lisensi supaya rute pembayaran (R42,
        # digerbang sesi owner sendiri) bisa memakai fields/files.
        try:
            panjang = int(self.headers.get("Content-Length") or 0)
            body = self.rfile.read(panjang)
        except Exception:
            body = b""
        fields: dict[str, str] = {}
        files: dict[str, tuple[str, bytes]] = {}
        ctype = self.headers.get("Content-Type") or ""
        if "multipart/form-data" in ctype and "boundary=" in ctype:
            boundary = ctype.split("boundary=", 1)[1].strip().strip('"').encode()
            fields, files = parse_multipart(body, boundary)
        else:
            for k, v in parse_qs(body.decode(errors="replace")).items():
                fields[k] = v[0] if v else ""
        def nilai(kunci: str) -> str:
            return fields.get(kunci, "")
        # Dashboard Pembayaran (R42): hanya sesi owner — digerbang di
        # sini, SEBELUM gerbang lisensi, supaya penolakan tidak bocor
        # jadi layar aktivasi.
        if path in ("/api/pembayaran/verifikasi", "/api/pembayaran/tolak"):
            if not _akun_owner(self.headers.get("Cookie")):
                self._html(403, "Pembayaran", _PESAN_BUKAN_OWNER)
                return
            ref = nilai("ref").strip().upper()
            if path.endswith("/verifikasi"):
                try:
                    bayar_mod.terbitkan_kode(ref)
                except ValueError as e:
                    self._html(200, "Pembayaran",
                               hal_pembayaran(pesan=str(e)))
                    return
                self._html(200, "Pembayaran",
                           hal_pembayaran(
                               pesan=f"Kode lisensi untuk {ref} diterbitkan."))
                return
            try:
                bayar_mod.tolak_pengajuan(ref, nilai("alasan"))
            except ValueError as e:
                self._html(200, "Pembayaran",
                           hal_pembayaran(pesan=str(e)))
                return
            self._html(200, "Pembayaran",
                       hal_pembayaran(pesan=f"Pengajuan {ref} ditolak."))
            return
        # Gerbang lisensi (R19): tanpa lisensi, semua POST selain
        # masuk/keluar/lisensi menampilkan layar aktivasi.
        if not bebas_auth and _butuh_aktivasi(self.headers.get("Cookie")):
            self._html(200, "Aktivasi Lisensi", hal_lisensi())
            return
        try:
            bagian = path.strip("/").split("/")
            # Login akun BINDER (G3/R15): nama akun + kode akses yang
            # diterbitkan BINDER. Kode TIDAK PERNAH dicatat/di-log.
            if path == "/api/masuk":
                akun = nilai("akun_binder").strip()
                kode = nilai("kode")
                if not akun:
                    self._html(400, "Masuk",
                               "<p>Nama akun BINDER wajib diisi.</p>"
                               "<p><a href='/masuk'>Kembali</a></p>")
                    return
                if STUDIO_TOKEN and kode != STUDIO_TOKEN:
                    self._html(401, "Masuk",
                               "<p>Kode akses salah. Kode diterbitkan BINDER "
                               "saat Studio dihubungkan — minta kode baru "
                               "dari BINDER bila hilang.</p>"
                               "<p><a href='/masuk'>Coba lagi</a></p>")
                    return
                sid = _buat_sesi(akun)
                onb = baca_onboarding()
                tujuan = "/onboarding" if not onb.get("selesai") else "/"
                self._redirect(tujuan, cookie=self._cookie_sesi(sid))
                return
            if path == "/api/keluar":
                _hapus_sesi(self.headers.get("Cookie"))
                self._redirect("/masuk", cookie=self._cookie_sesi(None))
                return
            # Aktivasi lisensi (R19 L1 + R42): tempel kode, konfirmasi
            # bayar (paket + kontak + bukti), atau cek kode lewat referensi.
            # Rute ini bebas auth + bebas lisensi (pengguna baru belum masuk).
            if path == "/lisensi":
                aksi = nilai("aksi")
                if aksi == "konfirmasi_bayar":
                    nama_bukti, isi_bukti = files.get("bukti", (None, None))
                    try:
                        rec = bayar_mod.simpan_pengajuan(
                            nilai("tier"), nilai("kontak"), nilai("pesan"),
                            nama_bukti, isi_bukti)
                    except ValueError as e:
                        self._html(200, "Aktivasi Lisensi",
                                   hal_lisensi(pesan=str(e)))
                        return
                    # R42b: pengajuan sudah tersimpan — kirim notifikasi
                    # WA otomatis ke Patria (best-effort; gagal kirim
                    # TIDAK membatalkan pengajuan).
                    status_wa, _info_wa = _notifikasi_konfirmasi_bayar(
                        rec, isi_bukti, nama_bukti)
                    if status_wa == "gagal":
                        self._html(200, "Aktivasi Lisensi",
                                   hal_lisensi(
                                       pesan="Konfirmasi pembayaran tercatat.",
                                       ref_baru=rec["ref"],
                                       wa_gagal=True,
                                       tautan_wa=bayar_mod.tautan_wa_cadangan(
                                           bayar_mod.teks_notifikasi(rec))))
                    else:
                        self._html(200, "Aktivasi Lisensi",
                                   hal_lisensi(
                                       pesan="Konfirmasi pembayaran tercatat.",
                                       ref_baru=rec["ref"]))
                    return
                if aksi == "cek_kode":
                    info = bayar_mod.cek_kode(nilai("ref"), nilai("kontak"))
                    if info is None:
                        self._html(200, "Aktivasi Lisensi",
                                   hal_lisensi(pesan=(
                                       "Kode belum ditemukan — periksa lagi "
                                       "nomor referensi dan kontaknya, atau "
                                       "tunggu sampai pembayaranmu "
                                       "terverifikasi.")))
                        return
                    self._html(200, "Aktivasi Lisensi",
                               hal_lisensi(info_kode={
                                   "tier": info["tier"],
                                   "kode": info["kode"],
                                   "kedaluwarsa": datetime.fromisoformat(
                                       info["kedaluwarsa"]).date()
                                   if info.get("kedaluwarsa") else None}))
                    return
                if aksi == "sudah_bayar":
                    # Bentuk lama dihapus (R42) — form baru memakai
                    # konfirmasi_bayar (paket + kontak + bukti).
                    self._html(200, "Aktivasi Lisensi",
                               hal_lisensi(pesan=(
                                   "Formulir konfirmasi sudah diperbarui — "
                                   "isi Konfirmasi Pembayaran di atas.")))
                    return
                kode = nilai("kode").strip()
                if not kode:
                    self._html(200, "Aktivasi Lisensi",
                               hal_lisensi(pesan="Tempel dulu kode lisensinya, "
                                           "lalu tekan Aktifkan lisensi."))
                    return
                try:
                    lisensi_mod.simpan_kode(kode)
                except ValueError as e:
                    self._html(200, "Aktivasi Lisensi",
                               hal_lisensi(pesan=_pesan_kode_gagal(str(e))))
                    return
                except Exception:  # noqa: BLE001 — jangan tampilkan traceback
                    self._html(200, "Aktivasi Lisensi",
                               hal_lisensi(pesan="Kode belum bisa disimpan — "
                                           "coba lagi nanti."))
                    return
                self._redirect("/")
                return
            # Onboarding 3 langkah (G3 §5).
            if path == "/api/onboarding/langkah1":
                onb = baca_onboarding()
                onb["wa"] = ("terhubung" if nilai("aksi") == "scan"
                             else "dilewati")
                onb["langkah"] = 2
                simpan_onboarding(onb)
                self._redirect("/onboarding?langkah=2")
                return
            if path == "/api/onboarding/langkah2":
                onb = baca_onboarding()
                onb["nama_usaha"] = nilai("nama_usaha").strip() or None
                onb["kategori"] = nilai("kategori").strip() or None
                onb["kota"] = nilai("kota").strip() or "Surabaya"
                # Fase 4 B-9: tujuan + alat ekspor (dua pilihan, bukan formulir).
                onb["tujuan"] = nilai("tujuan").strip() or "cari pelanggan baru"
                onb["alat_ekspor"] = nilai("alat_ekspor").strip() or "CSV"
                onb["langkah"] = 3
                simpan_onboarding(onb)
                self._redirect("/onboarding?langkah=3")
                return
            if path == "/api/onboarding/selesai":
                onb = baca_onboarding()
                onb["selesai"] = True
                onb["langkah"] = 3
                simpan_onboarding(onb)
                self._redirect("/")
                return
            # Akun operator: tautkan / jadikan default / putuskan (G3).
            if path == "/api/akun/tautkan":
                try:
                    channels_mod.tautkan_akun(
                        nilai("channel"), nilai("handle"),
                        nama_tampilan=nilai("nama") or None,
                        akun_sesi=_sesi_akun(self.headers.get("Cookie")))
                except ValueError as e:
                    self._html(400, "Tautkan akun",
                               f"<p>{esc(e)}</p>"
                               "<p><a href='/pengaturan'>Kembali ke Pengaturan</a></p>")
                    return
                self._redirect("/pengaturan")
                return
            if (len(bagian) == 4 and bagian[0] == "api"
                    and bagian[1] == "akun" and bagian[3] == "default"):
                try:
                    channels_mod.jadikan_default(bagian[2])
                except ValueError as e:
                    self._html(400, "Akun",
                               f"<p>{esc(e)}</p>"
                               "<p><a href='/pengaturan'>Kembali ke Pengaturan</a></p>")
                    return
                self._redirect("/pengaturan")
                return
            if (len(bagian) == 4 and bagian[0] == "api"
                    and bagian[1] == "akun" and bagian[3] == "putuskan"):
                try:
                    channels_mod.putuskan_akun(bagian[2])
                except ValueError as e:
                    self._html(400, "Akun",
                               f"<p>{esc(e)}</p>"
                               "<p><a href='/pengaturan'>Kembali ke Pengaturan</a></p>")
                    return
                self._redirect("/pengaturan")
                return
            # Inbox: balas manual + takeover AI (R48 Tahap 1).
            if path == "/api/inbox/balas":
                lead_id = nilai("lead_id").strip()
                channel = nilai("channel").strip() or "whatsapp"
                isi_balas = nilai("isi").strip()
                kembali = nilai("kembali").strip() or f"/leads/{lead_id}"
                if not lead_id or not isi_balas:
                    self._html(400, "Inbox",
                               "<p>Lead dan isi balasan wajib diisi.</p>"
                               "<p><a href='/inbox'>Kembali ke Inbox</a></p>")
                    return
                try:
                    r = channels_mod.kirim(lead_id, isi_balas, channel,
                                           campaign_id=None, dry_run=False)
                except (ValueError, SystemExit) as e:
                    self._html(400, "Inbox",
                               f"<p>Balasan tidak terkirim: {esc(str(e))}</p>"
                               f"<p><a href='/leads/{lead_id}'>Kembali</a></p>")
                    return
                if r.get("status") != "terkirim":
                    self._html(200, "Inbox",
                               "<p>Balasan tidak terkirim: "
                               f"{esc(r.get('alasan') or r.get('info') or '')}</p>"
                               + hal_lead(lead_id))
                    return
                mid = r.get("message_id")
                if mid:
                    try:
                        db.exec_sql(
                            "UPDATE messages SET asal = 'manual', "
                            "playbook_versi = 'v1.0-draf' WHERE id = %s"
                            % db.esc(mid))
                    except SystemExit:
                        pass
                # Balasan manual = operator sedang aktif: AI jeda 24 jam
                # (kecuali lead memang sudah manusia_saja).
                if _mode_lead_ai(lead_id) == "ai_aktif":
                    _set_mode_lead_ai(lead_id, "jeda_manusia",
                                      "operator membalas manual — AI jeda 24 jam")
                self._redirect(kembali)
                return
            if path in ("/api/inbox/ambil-alih", "/api/inbox/serahkan-ai",
                        "/api/inbox/hentikan-ai"):
                lead_id = nilai("lead_id").strip()
                kembali = nilai("kembali").strip() or f"/leads/{lead_id}"
                aksi = path.rsplit("/", 1)[1]
                mode_baru = {"ambil-alih": "jeda_manusia",
                             "serahkan-ai": "ai_aktif",
                             "hentikan-ai": "manusia_saja"}[aksi]
                alasan = {"jeda_manusia": "operator mengambil alih — AI jeda 24 jam",
                          "ai_aktif": "operator menyerahkan kembali ke AI",
                          "manusia_saja": "operator menghentikan AI"}[mode_baru]
                if not lead_id:
                    self._html(400, "Inbox", "<p>Lead tidak dikenal.</p>")
                    return
                try:
                    _set_mode_lead_ai(lead_id, mode_baru, alasan)
                except SystemExit as e:
                    self._html(400, "Inbox", f"<p>{esc(str(e))}</p>")
                    return
                self._redirect(kembali)
                return
            if path == "/api/inbox/tinjau":
                balasan_id = nilai("balasan_id").strip()
                if balasan_id:
                    try:
                        db.exec_sql(
                            "UPDATE balasan_ai SET ditinjau = TRUE, "
                            "ditinjau_oleh = 'operator', ditinjau_waktu = now() "
                            "WHERE id = %s" % db.esc(balasan_id))
                    except SystemExit:
                        pass
                self._redirect("/inbox")
                return
            # Campaign: pilih akun pengirim + rotasi (G3).
            if (len(bagian) == 4 and bagian[0] == "api"
                    and bagian[1] == "campaigns" and bagian[3] == "pengirim"):
                cid = bagian[2]
                akun_id = nilai("akun_operator_id") or None
                rotasi = nilai("rotasi") == "on"
                if akun_id:
                    row = channels_mod.akun_by_id(akun_id)
                    if row is None:
                        self._html(400, "Pengirim",
                                   "<p>Akun pengirim tidak dikenal.</p>"
                                   f"<p><a href='/campaigns/{cid}'>Kembali</a></p>")
                        return
                db.exec_sql(
                    "UPDATE campaigns SET akun_operator_id = %s, "
                    "rotasi_akun = %s WHERE id = %s"
                    % (db.esc(akun_id) if akun_id else "NULL",
                       "TRUE" if rotasi else "FALSE", db.esc(cid)))
                self._redirect(f"/campaigns/{cid}")
                return
            # Impor CSV pengguna (kolom kiri workspace).
            if path == "/api/import-csv":
                if "csv" not in files or not files["csv"][0]:
                    self._html(400, "Impor CSV",
                               "<p>Pilih berkas CSV dulu.</p>"
                               f"<p><a href='{dengan_token('/')}'>Kembali ke Dashboard</a></p>")
                    return
                nama_asli, isi_csv = files["csv"]
                if len(isi_csv) > CSV_MAX_BYTE:
                    self._html(400, "Impor CSV",
                               "<p>Berkas CSV melebihi 5 MB.</p>"
                               f"<p><a href='{dengan_token('/')}'>Kembali ke Dashboard</a></p>")
                    return
                sumber = "".join(c for c in nilai("sumber") or "csv"
                                 if c.isalnum() or c in "-_") or "csv"
                UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
                stempel = datetime.now(WIB).strftime("%Y%m%d-%H%M%S")
                tersimpan = UPLOAD_DIR / f"{stempel}-{sanitasi_nama_file(nama_asli)}"
                tersimpan.write_bytes(isi_csv)
                hasil = scrape_mod.impor_csv_fleksibel(tersimpan, sumber=sumber)
                isi = (f"<h2>Hasil impor CSV</h2>"
                       f"<p>Berkas: {esc(nama_asli)} — sumber: {esc(sumber)}</p>"
                       f"<p>Total baris: {hasil['total_baris']} | "
                       f"Baru: <strong>{hasil['baru']}</strong> | "
                       f"Dilengkapi: <strong>{hasil.get('dilengkapi', 0)}</strong> | "
                       f"Ganda (sudah ada): {hasil['ganda']} | "
                       f"Tanpa telepon (dilewati): {hasil['tanpa_telepon']}</p>")
                if hasil.get("errors"):
                    isi += "<h2>Catatan</h2><ul>"
                    for e in hasil["errors"]:
                        isi += f"<li>{esc(e)}</li>"
                    isi += "</ul>"
                isi += (f"<p><a href='{dengan_token('/')}'>Kembali ke Dashboard</a></p>")
                self._html(200, "Impor CSV", isi)
                return
            # Unggah media campaign (detail campaign, R27).
            if (len(bagian) == 4 and bagian[0] == "api"
                    and bagian[1] == "campaigns" and bagian[3] == "media"):
                cid = bagian[2]
                if "media" not in files or not files["media"][0]:
                    self._html(400, "Media", "<p>Pilih berkas media dulu.</p>")
                    return
                nama_asli, isi_media = files["media"]
                if len(isi_media) > MEDIA_MAX_BYTE:
                    self._html(400, "Media",
                               "<p>Berkas media melebihi 10 MB.</p>")
                    return
                nama = sanitasi_nama_file(nama_asli)
                folder = MEDIA_DIR / cid
                folder.mkdir(parents=True, exist_ok=True)
                # Nama ganda -> tambah -2, -3, ... (UNIQUE campaign_id, nama_file).
                dasar, akhir = nama.rsplit(".", 1) if "." in nama else (nama, "")
                coba, n = nama, 2
                while (folder / coba).exists():
                    coba = f"{dasar}-{n}.{akhir}" if akhir else f"{dasar}-{n}"
                    n += 1
                nama = coba
                (folder / nama).write_bytes(isi_media)
                db.exec_sql(
                    "INSERT INTO campaign_media (campaign_id, nama_file, jenis, "
                    "ukuran, path) VALUES (%s, %s, %s, %d, %s) "
                    "ON CONFLICT (campaign_id, nama_file) DO NOTHING"
                    % (db.esc(cid), db.esc(nama), db.esc(jenis_media(nama)),
                       len(isi_media),
                       db.esc(f"data/media/{cid}/{nama}")))
                self._redirect(nilai("next") or f"/campaigns/{cid}")
                return
            # Hapus media campaign: POST /api/media/<id>/delete.
            if (len(bagian) == 4 and bagian[0] == "api"
                    and bagian[1] == "media" and bagian[3] == "delete"):
                mid = bagian[2]
                row = db.query_one(
                    "SELECT * FROM campaign_media WHERE id = %s" % db.esc(mid))
                if row:
                    (BASE / (row["path"] or "")).unlink(missing_ok=True)
                    db.exec_sql("DELETE FROM campaign_media WHERE id = %s"
                                % db.esc(mid))
                self._redirect(nilai("next") or "/")
                return
            # Cari lead: mulai job DB Fase 4 (B-1). Job berkas G2 tetap ada
            # untuk kompatibilitas, tapi UI baru memesan job DB.
            # R39 — menu browse grup: scrape satu grup (langsung simpan).
            if path == "/api/grup/scrape":
                sumber = nilai("sumber").strip()
                gid = nilai("group_id").strip()
                if sumber not in ("wa_group", "fb_group", "tg_group") or not gid:
                    self._html(400, "Grup",
                               "<p>Grup tidak dikenal.</p>"
                               f"<p><a href='{dengan_token('/grup')}'>Kembali</a></p>")
                    return
                jumlah = 100 if sumber in ("wa_group", "tg_group") else 10
                nama_grup = ""
                try:
                    daftar = (jobs_mod.daftar_grup_wa()
                              if sumber == "wa_group"
                              else jobs_mod.daftar_grup_fb()
                              if sumber == "fb_group"
                              else jobs_mod.daftar_grup_tg())
                    nama_grup = next(
                        (str(g.get("nama") or "")
                         for g in daftar if str(g["id"]) == gid), "")
                except SystemExit:
                    pass
                # R39b: grup yang sudah berhasil di-scrape tidak dibuatkan
                # job ulang — kembali ke /grup dengan catatan dilewati.
                if jobs_mod.grup_sudah_di_scrape(sumber, gid):
                    channel = {"wa_group": "wa", "fb_group": "fb",
                               "tg_group": "tg"}[sumber]
                    self._redirect(dengan_token(
                        f"/grup?channel={channel}&dilewati="
                        + quote(nama_grup or gid)))
                    return
                try:
                    job_id = jobs_mod.buat_job_db(
                        sumber, {"group_id": gid, "keyword": gid,
                                 "kota": "Surabaya", "jumlah": jumlah,
                                 "simpan_otomatis": True,
                                 "nama_grup": nama_grup})
                except ValueError as e:
                    self._html(400, "Grup",
                               f"<p>{esc(e)}</p>"
                               f"<p><a href='{dengan_token('/grup')}'>Kembali</a></p>")
                    return
                channel = {"wa_group": "wa", "fb_group": "fb",
                           "tg_group": "tg"}[sumber]
                self._redirect(dengan_token(
                    f"/grup?channel={channel}&job={job_id}"))
                return
            # R39 — menu browse grup: scrape semua grup satu channel
            # (satu job per grup, mengikuti infra B-1).
            if path == "/api/grup/scrape-semua":
                sumber = nilai("sumber").strip()
                if sumber not in ("wa_group", "fb_group", "tg_group"):
                    self._html(400, "Grup",
                               "<p>Channel tidak dikenal.</p>"
                               f"<p><a href='{dengan_token('/grup')}'>Kembali</a></p>")
                    return
                try:
                    daftar = (jobs_mod.daftar_grup_wa()
                              if sumber == "wa_group"
                              else jobs_mod.daftar_grup_fb()
                              if sumber == "fb_group"
                              else jobs_mod.daftar_grup_tg())
                except SystemExit as e:
                    self._html(400, "Grup",
                               f"<p>Daftar grup tidak bisa dimuat: {esc(e)}</p>"
                               f"<p><a href='{dengan_token('/grup')}'>Kembali</a></p>")
                    return
                jumlah = 100 if sumber in ("wa_group", "tg_group") else 10
                ids = []
                # R39b: grup yang sudah berhasil di-scrape dilewati (tidak
                # dibuatkan job ulang) dan dilaporkan lewat ?dilewati=.
                dilewati_nama = []
                for g in daftar:
                    if jobs_mod.grup_sudah_di_scrape(sumber, str(g["id"])):
                        dilewati_nama.append(g.get("nama") or str(g["id"]))
                        continue
                    try:
                        ids.append(jobs_mod.buat_job_db(
                            sumber, {"group_id": str(g["id"]),
                                     "keyword": str(g["id"]),
                                     "kota": "Surabaya", "jumlah": jumlah,
                                     "simpan_otomatis": True,
                                     "nama_grup": g.get("nama") or str(g["id"])}))
                    except ValueError:
                        continue
                channel = {"wa_group": "wa", "fb_group": "fb",
                           "tg_group": "tg"}[sumber]
                tujuan = f"/grup?channel={channel}"
                if ids:
                    tujuan += "&jobs=" + ",".join(ids)
                if dilewati_nama:
                    tujuan += ("&dilewati="
                               + ",".join(quote(n) for n in dilewati_nama))
                self._redirect(dengan_token(tujuan))
                return
            # R39e — muat ulang daftar grup WA (cache-first): paksa satu
            # fetch live; bila live gagal, daftar terakhir tetap tampil
            # (cache) dan halaman kembali dengan catatan gagal.
            if path == "/api/grup/muat-ulang":
                sumber = nilai("sumber").strip()
                kembali = nilai("kembali").strip() or "/grup?channel=wa"
                if kembali not in ("/grup?channel=wa", "/cari-lead"):
                    kembali = "/grup?channel=wa"
                if sumber != "wa_group":
                    self._html(400, "Grup",
                               "<p>Hanya daftar grup WhatsApp yang bisa "
                               "dimuat ulang.</p>"
                               f"<p><a href='{dengan_token('/grup')}'>"
                               "Kembali</a></p>")
                    return
                try:
                    jobs_mod.daftar_grup_wa(paksa_live=True)
                    ok = True
                except SystemExit:
                    ok = False
                pisah = "&" if "?" in kembali else "?"
                self._redirect(dengan_token(
                    kembali + pisah + "muat_ulang="
                    + ("ok" if ok else "gagal")))
                return
            # R40 — wizard Telegram: 5 langkah (api_id/api_hash -> nomor ->
            # kode login -> 2FA bila aktif -> selesai). Kode login / password
            # 2FA TIDAK PERNAH diminta lewat chat dan tidak disimpan.
            if path.startswith("/api/telegram-wizard/"):
                aksi = path.split("/", 3)[3]
                if aksi == "simpan-kredensial":
                    ok, pesan = tg_mod.simpan_kredensial(
                        nilai("api_id"), nilai("api_hash"))
                elif aksi == "kirim-kode":
                    ok, pesan = tg_mod.kirim_kode(nilai("nomor"))
                elif aksi == "kirim-ulang-kode":
                    ok, pesan = tg_mod.kirim_ulang_kode()
                elif aksi == "verifikasi-kode":
                    ok, pesan = tg_mod.verifikasi_kode(nilai("kode"))
                elif aksi == "verifikasi-2fa":
                    ok, pesan = tg_mod.verifikasi_2fa(nilai("password"))
                elif aksi == "mulai-qr":
                    # R43: login QR — utas latar menunggu scan.
                    ok, pesan = tg_mod.mulai_login_qr()
                elif aksi == "periksa-qr":
                    ok, pesan = tg_mod.periksa_qr()
                elif aksi == "qr-baru":
                    ok, pesan = tg_mod.buat_qr_baru()
                elif aksi == "reset":
                    tg_mod.reset_wizard()
                    ok, pesan = True, ""
                elif aksi == "putuskan":
                    tg_mod.putuskan_sesi()
                    ok, pesan = True, ""
                else:
                    self._html(404, "Wizard Telegram",
                               "<p>Langkah wizard tidak dikenal.</p>")
                    return
                # Galat (bila ada) tersimpan di state wizard dan ditampilkan
                # di halaman /telegram-wizard — selalu kembali ke sana.
                self._redirect(dengan_token("/telegram-wizard"))
                return
            # R43: pilih Page sesudah OAuth Meta (>1 Page).
            if path == "/api/oauth/meta/pilih-page":
                self._layani_oauth_pilih_page(nilai("page_id").strip())
                return
            if path == "/api/cari-lead/mulai":
                sumber = nilai("sumber")
                keyword = nilai("keyword").strip()
                kota = nilai("kota").strip() or "Surabaya"
                try:
                    jumlah = int(nilai("jumlah") or 10)
                except ValueError:
                    jumlah = 10
                jumlah = max(1, min(50 if sumber == "maps" else
                                    100 if sumber in ("wa_group", "tg_group") else
                                    200 if sumber == "custom" else 10,
                                    jumlah))
                params: dict = {"keyword": keyword, "kota": kota,
                                "jumlah": jumlah}
                if sumber == "custom":
                    # R44: form Custom Scrape — channel + target + filter
                    # kontak + konfirmasi volume; gate anti-ban di
                    # buat_job_custom (jam aktif, cap, akun operator).
                    channel = nilai("channel").strip()
                    target = nilai("target_jenis").strip()
                    params = {"channel": channel, "target_jenis": target,
                              "keyword": keyword,
                              "username": (keyword.lstrip("@")
                                           if target == "akun" else ""),
                              "group_id": nilai("group_id").strip(),
                              "kota": kota, "jumlah": jumlah,
                              "hanya_email": bool(nilai("hanya_email")),
                              "hanya_nomor": bool(nilai("hanya_nomor")),
                              "konfirmasi_volume":
                                  bool(nilai("konfirmasi_volume"))}
                elif sumber in ("wa_group", "fb_group"):
                    # R38: grup dipilih dari dropdown (id grup, bukan
                    # kata kunci); keyword diisi id yang sama sebagai
                    # cadangan untuk jalan_worker_db.
                    gid = nilai("group_id").strip()
                    if not gid:
                        self._html(400, "Cari lead",
                                   "<p>Pilih dulu grupnya.</p>"
                                   f"<p><a href='{dengan_token('/cari-lead')}'>Kembali</a></p>")
                        return
                    params = {"group_id": gid, "keyword": gid,
                              "kota": kota, "jumlah": jumlah}
                elif sumber == "tiktok":
                    usernames = [u.strip().lstrip("@") for u in
                                 nilai("usernames").split(",")
                                 if u.strip()]
                    if not usernames:
                        self._html(400, "Cari lead",
                                   "<p>TikTok memakai daftar username — "
                                   "tulis minimal satu username.</p>"
                                   f"<p><a href='{dengan_token('/cari-lead')}'>Kembali</a></p>")
                        return
                    params = {"usernames": usernames[:10], "kota": kota,
                              "jumlah": len(usernames[:10])}
                elif sumber not in ("maps", "instagram", "threads") or not keyword:
                    self._html(400, "Cari lead",
                               "<p>Sumber tidak dikenal atau kata kunci kosong.</p>"
                               f"<p><a href='{dengan_token('/cari-lead')}'>Kembali</a></p>")
                    return
                try:
                    if sumber == "custom":
                        job_id = jobs_mod.buat_job_custom(params)
                    else:
                        job_id = jobs_mod.buat_job_db(sumber, params)
                except ValueError as e:
                    self._html(400, "Cari lead",
                               f"<p>{esc(e)}</p>"
                               f"<p><a href='{dengan_token('/cari-lead')}'>Kembali</a></p>")
                    return
                self._redirect(dengan_token(f"/cari-lead/{job_id}"))
                return
            # R44: LinkedIn — bangun URL pencarian, buka di tab baru
            # (form target=_blank). Studio TIDAK me-request linkedin.com.
            if path == "/api/linkedin/cari":
                try:
                    url = li_mod.bangun_url_pencarian(
                        nilai("keywords").strip(),
                        jabatan=nilai("jabatan").strip() or None,
                        lokasi=nilai("lokasi").strip() or None)
                except ValueError as e:
                    self._html(400, "Cari di LinkedIn",
                               f"<p>{esc(e)}</p>"
                               f"<p><a href='{dengan_token('/cari-lead')}'>Kembali</a></p>")
                    return
                self._redirect(url)
                return
            # R44: impor SATU profil LinkedIn (bookmarklet / tempel manual).
            if path == "/api/import/linkedin":
                data = {"url": nilai("url").strip(),
                        "nama": nilai("nama").strip(),
                        "headline": nilai("headline").strip(),
                        "perusahaan": nilai("perusahaan").strip(),
                        "lokasi": nilai("lokasi").strip(),
                        "website": nilai("website").strip()}
                try:
                    hasil = li_mod.impor_lead(
                        data, hanya_email=bool(nilai("hanya_email")),
                        hanya_nomor=bool(nilai("hanya_nomor")))
                except ValueError as e:
                    self._html(400, "Impor LinkedIn",
                               f"<p>{esc(e)}</p>"
                               f"<p><a href='{dengan_token('/cari-lead')}'>Kembali</a></p>")
                    return
                status = hasil["status"]
                if status == "tersaring":
                    isi = (f"<h2>Tidak disimpan</h2><p>{esc(hasil.get('alasan') or '')}</p>"
                           f"<p><a href='{dengan_token('/cari-lead')}'>Kembali ke Cari lead</a></p>")
                else:
                    isi = (f"<h2>Lead tersimpan ({esc(status)})</h2>"
                           f"<p>{esc(data['nama'])} — "
                           f"<a href='{esc(data['url'])}'>profil LinkedIn</a></p>"
                           f"<p><a href='{dengan_token('/database')}'>Lihat di Database</a> · "
                           f"<a href='{dengan_token('/cari-lead')}'>Impor profil lain</a></p>")
                self._html(200, "Impor LinkedIn", isi)
                return
            # Cari lead DB: jeda / lanjut / berhenti.
            if (len(bagian) == 4 and bagian[0] == "api"
                    and bagian[1] == "cari-lead" and bagian[3] == "jeda"):
                try:
                    jobs_mod.jeda_job_db(bagian[2])
                except ValueError as e:
                    self._html(400, "Cari lead", f"<p>{esc(e)}</p>")
                    return
                self._redirect(dengan_token(f"/cari-lead/{bagian[2]}"))
                return
            if (len(bagian) == 4 and bagian[0] == "api"
                    and bagian[1] == "cari-lead" and bagian[3] == "lanjut"):
                try:
                    jobs_mod.lanjut_job_db(bagian[2])
                except ValueError as e:
                    self._html(400, "Cari lead", f"<p>{esc(e)}</p>")
                    return
                self._redirect(dengan_token(f"/cari-lead/{bagian[2]}"))
                return
            if (len(bagian) == 4 and bagian[0] == "api"
                    and bagian[1] == "cari-lead" and bagian[3] == "berhenti"):
                if jobs_mod.baca_job_db(bagian[2]) is not None:
                    jobs_mod.batalkan_job_db(bagian[2])
                else:
                    jobs_mod.berhenti_job(bagian[2])
                self._redirect(dengan_token(f"/cari-lead/{bagian[2]}"))
                return
            if (len(bagian) == 4 and bagian[0] == "api"
                    and bagian[1] == "cari-lead" and bagian[3] == "simpan"):
                job_id = bagian[2]
                indeks = [int(k.split("_", 1)[1]) for k in fields
                          if k.startswith("pilih_")]
                try:
                    if jobs_mod.baca_job_db(job_id) is not None:
                        hasil = jobs_mod.simpan_hasil_db(job_id, indeks)
                    else:
                        if jobs_mod.baca_job(job_id) is None:
                            self._html(404, "Cari lead", "<p>Job tidak ditemukan.</p>")
                            return
                        hasil = jobs_mod.simpan_hasil(job_id, indeks)
                except ValueError as e:
                    self._html(400, "Cari lead",
                               f"<p>{esc(e)}</p>"
                               f"<p><a href='{dengan_token('/cari-lead/' + job_id)}'>Kembali</a></p>")
                    return
                isi = (f"<h2>Hasil simpan</h2><p>Baru: <strong>{hasil['baru']}</strong> | "
                       f"Dilengkapi: <strong>{hasil.get('dilengkapi', 0)}</strong> | "
                       f"Ganda (sudah ada): {hasil['ganda']} | "
                       f"Tanpa telepon (dilewati): {hasil['tanpa_telepon']}</p>")
                if hasil.get("errors"):
                    isi += "<h2>Catatan</h2><ul>"
                    for e in hasil["errors"]:
                        isi += f"<li>{esc(e)}</li>"
                    isi += "</ul>"
                isi += (f"<p><a href='{dengan_token('/')}'>Lihat di Database</a> · "
                        f"<a href='{dengan_token('/cari-lead/' + job_id)}'>Kembali ke hasil cari</a></p>")
                self._html(200, "Cari lead", isi)
                return
            # Flow katalog (B-7): pasang satu klik / simpan sebagai flow.
            if path == "/api/flow/pasang":
                try:
                    job_id = flows_mod.pasang_flow(nilai("nama"))
                except ValueError as e:
                    self._html(400, "Flow", f"<p>{esc(e)}</p>"
                               f"<p><a href='{dengan_token('/cari-lead')}'>Kembali</a></p>")
                    return
                self._redirect(dengan_token(f"/cari-lead/{job_id}"))
                return
            if path == "/api/flow/simpan":
                try:
                    flows_mod.simpan_flow({
                        "nama": nilai("nama"), "sumber": nilai("sumber"),
                        "parameter": {"keyword": nilai("keyword"),
                                      "kota": nilai("kota") or "Surabaya",
                                      "jumlah": int(nilai("jumlah") or 10)},
                        "deskripsi": nilai("deskripsi") or "",
                        "preset_enrichment": nilai("preset_enrichment") or None})
                except ValueError as e:
                    self._html(400, "Flow", f"<p>{esc(e)}</p>")
                    return
                self._redirect(dengan_token("/cari-lead"))
                return
            # Enrichment (B-3): pratinjau 5 lead -> setujui -> job terapkan.
            if path == "/api/enrichment/pratinjau":
                preset = nilai("preset") or "Hemat"
                sumber = nilai("sumber") or "maps"
                try:
                    prev = enrich_mod.pratinjau(preset, sumber=sumber, batas=5)
                except ValueError as e:
                    self._html(400, "Enrichment", f"<p>{esc(e)}</p>"
                               "<p><a href='/enrichment'>Kembali</a></p>")
                    return
                isi = (f"<h2>Pratinjau preset “{esc(preset)}”</h2>"
                       f"<p>{prev['berubah']} dari {len(prev['contoh'])} lead "
                       "contoh akan berubah. Belum ada yang ditulis — "
                       "setujui dulu untuk menerapkan.</p><table>"
                       "<tr><th>Lead</th><th>Perubahan yang diusulkan</th></tr>")
                for c in prev["contoh"]:
                    ubah = c["perubahan"]
                    teks = ("— tidak berubah —" if not ubah else "<br>".join(
                        f"{esc(k)} → {esc(str(v)[:60])}"
                        for k, v in ubah.items()))
                    isi += (f"<tr><td>{esc(c['nama'] or '')}"
                            f"{(' @' + esc(c['handle'])) if c.get('handle') else ''}</td>"
                            f"<td>{teks}</td></tr>")
                isi += ("</table>"
                        f"<form method='post' action='{dengan_token('/api/enrichment/mulai')}'>"
                        f"<input type='hidden' name='preset' value='{esc(preset)}'>"
                        f"<input type='hidden' name='sumber' value='{esc(sumber)}'>"
                        "<p><button class='btn btn-primary' type='submit'>"
                        "Setujui — terapkan ke semua lead sumber ini</button></p></form>"
                        "<p><a href='/enrichment'>Batalkan</a></p>")
                self._html(200, "Pratinjau enrichment", isi)
                return
            if path == "/api/enrichment/mulai":
                preset = nilai("preset") or "Hemat"
                sumber = nilai("sumber") or "maps"
                try:
                    job_id = enrich_mod.mulai_job_enrichment(
                        preset, sumber=sumber)
                except ValueError as e:
                    self._html(400, "Enrichment", f"<p>{esc(e)}</p>")
                    return
                self._redirect(dengan_token(f"/cari-lead/{job_id}"))
                return
            # Segmen: buat dari dropdown (G2 Tahap 3).
            if path == "/api/segmen/buat":
                try:
                    hasil = segment_mod.buat_segmen_dropdown(
                        nilai("jenis"), nilai("kota") or None,
                        nilai("minat") or None)
                except ValueError as e:
                    self._html(400, "Segmen",
                               f"<p>{esc(e)}</p>"
                               f"<p><a href='{dengan_token('/segmen')}'>Kembali</a></p>")
                    return
                self._redirect(dengan_token(f"/segmen/{hasil['segment_id']}"))
                return
            # Campaign: buat dari segmen (G2 Tahap 3).
            if path == "/api/campaigns/buat":
                segmen_id = nilai("segment_id")
                nama = nilai("nama").strip()
                channel = nilai("channel") or "whatsapp"
                if not segmen_id or not nama or channel not in (
                        "whatsapp", "telegram", "messenger"):
                    self._html(400, "Campaign",
                               "<p>Data campaign tidak lengkap.</p>"
                               f"<p><a href='{dengan_token('/segmen')}'>Kembali ke Segmen</a></p>")
                    return
                cid = db.insert_returning_id(
                    "INSERT INTO campaigns (nama, segment_id, channel, channels, "
                    "aturan, status) VALUES (%s, %s, %s, ARRAY[%s], "
                    "'{\"batas_harian\": 20}', 'draft') RETURNING id"
                    % (db.esc(nama), db.esc(segmen_id), db.esc(channel),
                       db.esc(channel)))
                self._redirect(dengan_token(f"/campaigns/{cid}"))
                return
            # Draf: buat untuk satu campaign (G2 Tahap 4).
            if (len(bagian) == 5 and bagian[0] == "api"
                    and bagian[1] == "campaigns" and bagian[3] == "draf"
                    and bagian[4] == "buat"):
                hasil = buat_draf_campaign(bagian[2])
                self._redirect(dengan_token(
                    f"/campaigns/{bagian[2]}/draf"))
                return
            # Draf: edit isi (G2 Tahap 4).
            if (len(bagian) == 4 and bagian[0] == "api"
                    and bagian[1] == "draf" and bagian[3] == "edit"):
                db.exec_sql(
                    "UPDATE messages SET isi = %s WHERE id = %s AND status = 'draf'"
                    % (db.esc(nilai("isi")), db.esc(bagian[2])))
                self._redirect(nilai("next") or "/campaigns")
                return
            # Lead blokir: hubungi lagi dengan nomor baru (G2 Tahap 9).
            if (len(bagian) == 4 and bagian[0] == "api"
                    and bagian[1] == "leads" and bagian[3] == "recontact"):
                try:
                    hasil = funnel_mod.recontact_blocked(
                        bagian[2], nilai("telepon_baru"))
                except ValueError as e:
                    self._html(400, "Hubungi lagi",
                               f"<p>{esc(e)}</p>"
                               f"<p><a href='{dengan_token('/funnel')}'>Kembali ke Funnel</a></p>")
                    return
                isi = (f"<h2>Lead baru dibuat</h2><p>Lead lama tetap tersimpan "
                       f"sebagai riwayat blokir. Lead baru (Cold) "
                       f"<a href='{dengan_token('/leads/' + hasil['lead_baru_id'])}'>"
                       f"buka di sini</a> — nomor baru {esc(hasil['telepon_baru'])}.</p>"
                       f"<p><a href='{dengan_token('/funnel')}'>Kembali ke Funnel</a></p>")
                self._html(200, "Hubungi lagi", isi)
                return
            # Memori: perbarui ringkasan satu klik (G2 Tahap 10).
            if (len(bagian) == 4 and bagian[0] == "api"
                    and bagian[1] == "leads" and bagian[3] == "ringkasan"):
                memory_mod.summarize_thread(bagian[2])
                self._redirect(dengan_token(f"/leads/{bagian[2]}"))
                return
            # Aksi campaign (start/stop/arahan/approve) — seperti Fase 4,
            # dengan dukungan redirect `next` kembali ke workspace.
            if len(bagian) == 4 and bagian[0] == "api" and bagian[1] == "campaigns":
                cid, aksi = bagian[2], bagian[3]
                if aksi == "start":
                    # Fase 4 B-10: campaign mode KIRIM (batch disetujui)
                    # ditolak dengan kalimat biasa bila tidak ada pengirim
                    # siap — bukan galat. Dry-run tetap jalan.
                    _camp = db.query_one(
                        "SELECT * FROM campaigns WHERE id = %s" % db.esc(cid))
                    if (_camp is not None
                            and bool((_camp.get("aturan") or {})
                                     .get("batch_disetujui"))):
                        _siap, _alasan = channels_mod.pengirim_siap_untuk_campaign(cid)
                        if not _siap:
                            self._html(200, "Belum bisa jalan",
                                       f"<p>{esc(_alasan)}.</p>"
                                       "<p>Campaign tetap tersimpan sebagai "
                                       "draf — tidak ada pesan yang dikirim.</p>"
                                       "<p><a class='btn btn-primary' "
                                       "href='/pengaturan'>Buka Pengaturan — "
                                       "sambungkan pengirim</a> "
                                       f"<a class='btn' href='/campaigns/{cid}'>"
                                       "Kembali ke campaign</a></p>")
                            return
                    aksi_start(cid)
                elif aksi == "stop":
                    aksi_stop(cid)
                elif aksi == "arahan":
                    arahan = nilai("arahan")
                    db.exec_sql("UPDATE campaigns SET arahan = %s WHERE id = %s"
                                % (db.esc(arahan), db.esc(cid)))
                elif aksi == "approve":
                    db.exec_sql(
                        "UPDATE campaigns SET aturan = jsonb_set("
                        "COALESCE(aturan, '{}'::jsonb), '{batch_disetujui}', 'true') "
                        "WHERE id = %s" % db.esc(cid))
                elif aksi == "batch-berikutnya":
                    # Next Batch (vonis Patria 5 Des 2026 ~13:34 WIB):
                    # buat 20 draf berikutnya (selalu draf — tidak kirim,
                    # tidak setujui, tidak jalankan runner). Bila runner
                    # sedang jalan, tolak dengan halaman biasa supaya
                    # tidak berebut dengan pengiriman yang berjalan.
                    if pid_runner(cid):
                        self._html(200, "Runner sedang jalan",
                                   "<p>Runner campaign ini sedang jalan — "
                                   "tunggu sampai berhenti dulu, baru buat "
                                   "batch berikutnya.</p>"
                                   f"<p><a class='btn' href='/campaigns/{cid}'>"
                                   "Kembali ke campaign</a></p>")
                        return
                    buat_batch_berikutnya(cid)
                    self._redirect(dengan_token(f"/campaigns/{cid}/draf"))
                    return
                else:
                    self._html(404, "Tidak ditemukan", "<p>Aksi tidak ada.</p>")
                    return
                self._redirect(nilai("next") or f"/campaigns/{cid}")
                return
            self._html(404, "Tidak ditemukan", "<p>Aksi tidak ada.</p>")
        except Exception as e:  # noqa: BLE001
            self._html(500, "Error", "<p>Ada yang tidak beres — coba muat ulang halaman ini.</p>"
                            "<details><summary>Detail teknis (untuk operator)</summary><pre>"
                            f"{esc(type(e).__name__)}: {esc(e)}</pre></details>")

def main() -> int:
    # Reap anak (runner) otomatis — tanpa ini, runner yang mati menjadi
    # zombie dan PID-nya tetap "ada" bagi pemeriksa (os.kill(pid, 0)).
    signal.signal(signal.SIGCHLD, signal.SIG_IGN)
    srv = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    print(f"Studio UI: http://0.0.0.0:{PORT} (DB {db.db_name()}) "
          f"[Tailscale: http://100.113.90.101:{PORT}]")
    srv.serve_forever()
    return 0


if __name__ == "__main__":
    sys.exit(main())
