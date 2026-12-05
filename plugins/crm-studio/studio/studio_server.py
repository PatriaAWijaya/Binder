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
Fase 4 — rincian di fase4-design.md §5): `/` = workspace 3 kolom —
KIRI database lead (filter interest + identitas lain) + impor CSV,
TENGAH window chat (thread lintas channel per lead), KANAN menu campaign
(materi + media + panel pengiriman ala Broadcast WA Web + tombol
"Mulai broadcast baru"). Rute lama (/campaigns, /leads/<id>, /inbox,
/peta, /monitor, /api/export) DIPERTAHANKAN.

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
from datetime import datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote, urlencode, urlparse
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
import memory as memory_mod  # noqa: E402
import scrape as scrape_mod  # noqa: E402
import scrape_jobs as jobs_mod  # noqa: E402
import segment as segment_mod  # noqa: E402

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
# Permintaan lisensi ("Saya sudah bayar"): daftar tunggu operator di
# data/permintaan_lisensi.json — override env LISENSI_PERMINTAAN_PATH
# dipakai uji supaya data live tidak tersentuh.
PERMINTAAN_LISENSI_PATH = Path(os.environ.get(
    "LISENSI_PERMINTAAN_PATH",
    str(BASE / "data" / "permintaan_lisensi.json")))
# Profil onboarding klien (G3 §5 + Fase 4 B-9): {langkah, wa, kategori,
# kota, nama_usaha, tujuan, alat_ekspor, selesai} — berkas JSON seperti
# scrape-jobs (bukan tabel; ini konfigurasi tenant, bukan sumber kebenaran
# lead/campaign).
ONBOARDING_PATH = Path(os.environ.get(
    "STUDIO_ONBOARDING_PATH", str(BASE / "data" / "onboarding.json")))

CSS = """
:root{
--openbot-bg-canvas:#1a1a1a;--openbot-bg-frame:#0d0d0d;
--openbot-bg-sidebar:#1a1a1a;--openbot-bg-surface:#212121;
--openbot-bg-surface-raised:#242424;--openbot-bg-control:#212121;
--openbot-bg-control-hover:#242424;--openbot-bg-control-active:#2a2a2a;
--openbot-text-primary:#ffffff;--openbot-text-secondary:#dcdcdc;
--openbot-text-muted:#979797;
--openbot-accent:#007cf7;--openbot-accent-hover:#1f8fff;
--openbot-accent-text:#42a0ff;--openbot-accent-soft:rgba(0,124,247,0.16);
--openbot-success:#31cf76;--openbot-success-soft:rgba(49,207,118,0.12);
--openbot-warning:#ff9412;--openbot-warning-soft:rgba(255,148,18,0.12);
--openbot-danger:#fd2f3b;--openbot-danger-text:#ff6069;
--openbot-border:rgba(255,255,255,0.035);
--openbot-border-strong:rgba(255,255,255,0.045);
--openbot-radius-grouped:16px}
:root[data-openbot-color-scheme="light"]{color-scheme:light;
--openbot-bg-canvas:#f5f5f6;--openbot-bg-frame:#e8e8eb;
--openbot-bg-sidebar:#f5f5f6;--openbot-bg-surface:#ffffff;
--openbot-bg-surface-raised:#fcfcfc;--openbot-bg-control:#ffffff;
--openbot-bg-control-hover:#f0f0f2;--openbot-bg-control-active:#e8e8eb;
--openbot-text-primary:#141414;--openbot-text-secondary:#3a3a3c;
--openbot-text-muted:#6b6b70;
--openbot-accent:#007cf7;--openbot-accent-hover:#006ad4;
--openbot-accent-text:#0064c8;--openbot-accent-soft:rgba(0,124,247,0.12);
--openbot-success:#1fa85a;--openbot-success-soft:rgba(31,168,90,0.12);
--openbot-warning:#f08a00;--openbot-warning-soft:rgba(240,138,0,0.14);
--openbot-danger:#e8222d;--openbot-danger-text:#c0141d;
--openbot-border:rgba(20,20,20,0.07);
--openbot-border-strong:rgba(20,20,20,0.1)}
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
main{padding:24px;min-width:0;max-width:1240px}
h1{font-size:32px;font-weight:700;margin:8px 0 16px}
h2{font-size:20px;font-weight:700;margin:28px 0 8px}
table{border-collapse:collapse;width:100%;margin:8px 0}
th,td{border:1px solid var(--openbot-border-strong);padding:8px 10px;
text-align:left;vertical-align:top}
th{background:var(--openbot-bg-surface-raised)}td.num,th.num{text-align:right}
button,.btn{min-height:44px;padding:10px 20px;font-size:15px;border-radius:8px;
border:1px solid var(--openbot-border-strong);
background:var(--openbot-bg-control);color:var(--openbot-text-primary);
cursor:pointer}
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
.muted{color:var(--openbot-text-muted)}
.ok{color:var(--openbot-success)}
.warn{color:var(--openbot-danger-text)}
pre{background:var(--openbot-bg-surface-raised);
color:var(--openbot-text-primary);padding:12px;border-radius:8px;
overflow:auto;font-size:13px}
details{margin:12px 0}
details summary{cursor:pointer;font-weight:600;min-height:44px;
display:flex;align-items:center}
/* Workspace 3 kolom (vonis Patria 30 Nov 2026 14:16 WIB) */
.workspace{display:grid;grid-template-columns:280px minmax(0,1fr) 320px;
gap:12px;align-items:start}
.kolom{border:1px solid var(--openbot-border-strong);
border-radius:var(--openbot-radius-grouped);padding:14px;min-width:0;
background:var(--openbot-bg-surface)}
.kolom h2{margin:0 0 10px;font-size:18px}
.kolom .filter label{margin:8px 0 2px;font-size:13px}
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
.stage-hot{background:var(--openbot-success-soft);
color:var(--openbot-success)}
.stage-blokir{background:var(--openbot-bg-control);
color:var(--openbot-text-muted)}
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
@media (max-width:1250px){.workspace{grid-template-columns:1fr}}
@media (max-width:720px){
.app{grid-template-columns:1fr}
aside.sidebar{position:fixed;left:0;right:0;bottom:0;z-index:10;
display:flex;gap:4px;overflow-x:auto;padding:8px 12px;
border-right:none;border-top:1px solid var(--openbot-border-strong)}
aside.sidebar a{flex:1}
aside.sidebar a .rail-label{display:none}
aside.sidebar a,aside.sidebar .segera{white-space:nowrap;margin-bottom:0}
main{padding:16px 16px 84px}}
"""

SHELL = """<!DOCTYPE html><html lang="id"><head><meta charset="utf-8">
<title>{judul} — CRM Studio</title><style>{css}</style>
<script>try{{var m=window.matchMedia('(prefers-color-scheme: light)');var t=function(){{document.documentElement.setAttribute('data-openbot-color-scheme',m.matches?'light':'dark')}};t();m.addEventListener('change',t);}}catch(e){{}}</script>
</head><body>
<header class="app-bar"><span class="logo">BINDER</span><span class="app-nama">CRM Studio</span><span class="spacer"></span><span class="muted">Tema: Sistem · {db}</span>{peringatan}</header>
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
    "Inbox": _svg_ikon(
        "<rect x='3' y='5' width='18' height='14' rx='2'/>"
        "<path d='M3 7l9 6 9-6'/>"),
    "Campaign": _svg_ikon(
        "<path d='m3 11 18-5v12L3 14v-3z'/>"
        "<path d='M11.6 16.8a3 3 0 1 1-5.8-1.6'/>"),
    "Peta": _svg_ikon(
        "<path d='M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z'/>"
        "<circle cx='12' cy='10' r='3'/>"),
    "Monitor": _svg_ikon(
        "<path d='M3 3v16a2 2 0 0 0 2 2h16'/>"
        "<path d='M7 16v-5'/><path d='M12 16V8'/><path d='M17 16v-3'/>"),
    "Pengaturan": _svg_ikon(
        "<path d='M4 21v-7'/><path d='M4 10V3'/>"
        "<path d='M12 21v-9'/><path d='M12 8V3'/>"
        "<path d='M20 21v-5'/><path d='M20 12V3'/>"
        "<path d='M1 14h6'/><path d='M9 8h6'/><path d='M17 16h6'/>"),
}


def sidebar_html(jalur: str) -> str:
    """Rail ikon 7 entri (ui-design.md §3; vonis Patria 5 Des 2026 —
    aturan yang sama dengan BINDER 27 Nov 2026 11:24 WIB): hanya ikon
    yang tampil, nama entri muncul HANYA saat hover (tooltip CSS +
    title). Database menunjuk kolom database di workspace (/);
    Pengaturan hadir sejak G3 (/pengaturan)."""
    aktif = {
        "/": jalur == "/",
        "/leads": jalur.startswith("/leads"),
        "/campaigns": jalur.startswith("/campaigns"),
        "/inbox": jalur == "/inbox",
        "/peta": jalur == "/peta",
        "/monitor": jalur == "/monitor",
        "/pengaturan": jalur.startswith("/pengaturan"),
    }
    entri = [
        ("Dashboard", dengan_token("/"), aktif["/"]),
        ("Database", dengan_token("/") + "#database", aktif["/leads"]),
        ("Inbox", dengan_token("/inbox"), aktif["/inbox"]),
        ("Campaign", dengan_token("/campaigns"), aktif["/campaigns"]),
        ("Peta", dengan_token("/peta"), aktif["/peta"]),
        ("Monitor", dengan_token("/monitor"), aktif["/monitor"]),
        ("Pengaturan", dengan_token("/pengaturan"), aktif["/pengaturan"]),
    ]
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


# ---------------- pembantu workspace 3 kolom ----------------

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


def _tautan_workspace(q: dict, **ubah) -> str:
    """Bangun URL / dengan filter + seleksi saat ini (lead/campaign)."""
    params = {}
    for kunci in ("q", "minat", "kategori", "kota", "sumber", "tier",
                  "funnel", "lead", "campaign"):
        v = (q.get(kunci) or [""])[0]
        if v:
            params[kunci] = v
    params.update({k: v for k, v in ubah.items() if v})
    qs = urlencode(params)
    url = "/" + (f"?{qs}" if qs else "")
    return dengan_token(url)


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
    sql_where = " AND ".join(where)
    total = int(db.query_scalar(
        "SELECT count(*) FROM leads l JOIN lead_stages ls ON ls.lead_id = l.id "
        f"WHERE {sql_where}"))
    rows = db.query(
        "SELECT l.id, l.nama, l.telepon, l.kota, l.kategori, l.skor, "
        "ls.kategori AS funnel, ls.cta FROM leads l "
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
            isi += "<table><tr><th>No</th><th>Penerima</th><th>Pesan</th></tr>"
            for it in batch["items"][:20]:
                isi += (f"<tr><td>{it['no']}</td><td>{esc(it['nama'])}</td>"
                        f"<td>{esc(it['pesan'])}</td></tr>")
            isi += "</table>"
        return isi
    draf = db.query(
        "SELECT m.*, l.nama AS lead_nama FROM messages m "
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
        isi += "<table><tr><th>No</th><th>Penerima</th><th>Pesan</th></tr>"
        for i, d in enumerate(draf[:20], 1):
            isi += (f"<tr><td>{i}</td><td>{esc(d['lead_nama'])}</td>"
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


def kolom_kiri_database(q: dict) -> str:
    """Kolom kiri workspace: database lead + filter + impor CSV."""
    opsi = opsi_filter()
    rows, total = cari_lead(q)
    lead_terpilih = (q.get("lead") or [""])[0]
    isi = "<h2>Database</h2>"
    isi += (f"<p><a class='btn btn-primary' href='{dengan_token('/cari-lead')}'>"
            f"Cari lead baru</a> "
            f"<a class='btn' href='{dengan_token('/segmen')}'>Segmen</a></p>")
    isi += ("<form class='filter' method='get' action='/'>"
            "<label for='q'>Cari nama / telepon</label>"
            f"<input type='text' id='q' name='q' value='{esc((q.get('q') or [''])[0])}'>"
            "<label for='minat'>Interest (tag)</label>"
            + _dropdown("minat", opsi["minat"], (q.get("minat") or [""])[0], "Semua interest")
            + "<label for='tier'>Tier</label>"
            + _dropdown("tier", opsi["tier"], (q.get("tier") or [""])[0], "Semua tier")
            + "<label for='kategori'>Kategori</label>"
            + _dropdown("kategori", opsi["kategori"], (q.get("kategori") or [""])[0], "Semua kategori")
            + "<label for='kota'>Kota</label>"
            + _dropdown("kota", opsi["kota"], (q.get("kota") or [""])[0], "Semua kota")
            + "<label for='sumber'>Asal grup / sumber</label>"
            + _dropdown("sumber", opsi["sumber"], (q.get("sumber") or [""])[0], "Semua sumber")
            + "<label for='funnel'>Funnel</label>"
            + _dropdown("funnel", opsi["funnel"], (q.get("funnel") or [""])[0], "Semua funnel")
            + "<p><button class='btn btn-primary' type='submit'>Terapkan Filter</button> "
            + f"<a href='{dengan_token('/')}'>Reset</a></p></form>")
    isi += f"<p class='muted'>Menampilkan {len(rows)} dari {total} lead.</p>"
    for r in rows:
        aktif = " aktif" if r["id"] == lead_terpilih else ""
        url = _tautan_workspace(q, lead=r["id"])
        isi += (f"<a class='lead-item{aktif}' href='{url}'>"
                f"<strong>{esc(r['nama'])}</strong><br>"
                f"<span class='muted'>{esc(r['telepon'] or '')} · "
                f"{esc(r['kota'] or '')} · {esc(r['kategori'] or '')} · "
                f"skor {r['skor']}</span><br>"
                f"<span class='stage stage-{esc(r['funnel'])}'>{esc(r['funnel'])}</span>"
                + (f" <span class='muted'>CTA: {esc(r['cta'])}</span>" if r.get("cta") else "")
                + "</a>")
    if not rows:
        isi += "<p class='muted'>Tidak ada lead yang cocok dengan filter ini.</p>"
    isi += ("<h2>Tambah database sendiri</h2>"
            "<p class='muted'>Impor CSV — kolom yang dikenali: nama, telepon, "
            "email, website, kota, alamat, kategori, rating, ulasan, "
            "latitude, longitude, minat. Baris tanpa telepon dilewati; "
            "duplikat (telepon + sumber) tidak diimpor ulang.</p>"
            f"<form method='post' action='{dengan_token('/api/import-csv')}' "
            "enctype='multipart/form-data'>"
            "<label for='csv'>Berkas CSV (maks 5 MB)</label>"
            "<input type='file' id='csv' name='csv' accept='.csv' required>"
            "<label for='sumber'>Nama sumber (asal grup)</label>"
            "<input type='text' id='sumber' name='sumber' value='csv'>"
            "<p><button class='btn btn-primary' type='submit'>Impor CSV</button></p></form>"
            f"<p><a href='{dengan_token('/api/export?scope=semua')}'>Unduh CSV (semua lead)</a></p>")
    return isi


def kolom_tengah_chat(q: dict) -> str:
    """Kolom tengah workspace: window chat thread lead terpilih.

    Bila belum ada lead terpilih: balasan masuk terbaru (seperti Inbox).
    Kirim manual dari chat TIDAK ada — follow-up tetap lewat campaign
    (kolom kanan) supaya guard R4 + approval batch tetap berlaku."""
    lid = (q.get("lead") or [""])[0]
    if not lid:
        isi = "<h2>Window chat</h2><p class='muted'>Pilih lead di kolom kiri "
        isi += "untuk melihat thread-nya di sini.</p><h2>Balasan masuk terbaru</h2>"
        isi += hal_inbox()
        return isi
    try:
        h = __import__("memory").get_lead_history(lid)
    except ValueError:
        return "<p>Lead tidak ditemukan.</p>"
    lead, stage = h["lead"], h["stage"] or {}
    isi = (f"<h2>Window chat — {esc(lead['nama'])}</h2>"
           f"<p><span class='stage stage-{esc(stage.get('kategori', 'cold'))}'>"
           f"{esc(stage.get('kategori', '?'))}</span> "
           f"{esc(lead.get('kota') or '')} · {esc(lead.get('kategori') or '')} · "
           f"rating {lead.get('rating')} · skor {lead.get('skor')} · "
           f"{esc(lead.get('telepon') or '-')} · "
           f"Telegram {esc(lead.get('telegram_chat_id') or '-')} · "
           f"Messenger {esc(lead.get('messenger_psid') or '-')} · "
           f"CTA {esc(stage.get('cta') or '-')} · "
           f"flag atensi {'Ya' if stage.get('flag_atensi') else 'Tidak'}</p>")
    isi += "<div class='chat'>"
    if not h["pesan"]:
        isi += "<p class='muted'>Belum ada pesan dengan lead ini.</p>"
    for p in h["pesan"]:
        arah = "keluar" if p["arah"] == "keluar" else "masuk"
        status_txt = ""
        if p["arah"] == "keluar":
            if p.get("status") == "terkirim":
                status_txt = "Pesan terkirim"
            elif p.get("status") == "draf":
                status_txt = "Draf"
            else:
                status_txt = esc(p.get("status") or "")
        isi += (f"<div class='gelembung {arah}'>{esc(p['isi'])}"
                f"<div class='meta'>{lencana(p['channel'])} · "
                f"{fmt_waktu(p['waktu'])}"
                + (f" · {status_txt}" if status_txt else "")
                + (f" · intent {esc(p.get('intent'))}" if p.get("intent") else "")
                + "</div></div>")
    isi += "</div>"
    isi += (f"<p class='muted'>Balasan follow-up dikirim lewat campaign "
            f"(kolom kanan), bukan dari chat ini. "
            f"<a href='{dengan_token('/leads/' + lid)}'>Lihat timeline lengkap</a></p>")
    if h["memori"]:
        isi += "<h2>Memori</h2>"
        for m in h["memori"]:
            isi += f"<p>{fmt_waktu(m['created_at'])} — {esc(m['ringkasan'])}</p>"
    return isi


def kolom_kanan_campaign(q: dict) -> str:
    """Kolom kanan workspace: menu campaign — materi + media + panel pengiriman."""
    camps = daftar_campaign()
    if not camps:
        return "<h2>Campaign</h2><p class='muted'>Belum ada campaign.</p>"
    dipilih = (q.get("campaign") or [""])[0]
    camp = next((c for c in camps if c["id"] == dipilih), None) or camps[0]
    cid = camp["id"]
    aturan = camp.get("aturan") or {}
    disetujui = bool(aturan.get("batch_disetujui"))
    pid = pid_runner(cid)
    isi = "<h2>Campaign</h2>"
    for c in camps:
        aktif = " aktif" if c["id"] == cid else ""
        url = _tautan_workspace(q, campaign=c["id"])
        isi += (f"<a class='lead-item{aktif}' href='{url}'>"
                f"<strong>{esc(c['nama'])}</strong><br>"
                f"<span class='muted'>{esc(c['status'])} · "
                f"{esc(', '.join(c.get('channels') or [c['channel']]))}</span></a>")
    isi += (f"<h2>{esc(camp['nama'])}</h2>"
            f"<p>Segmen: {esc(camp.get('segmen') or '-')} | Channel: "
            f"{esc(', '.join(camp.get('channels') or [camp['channel']]))} | "
            f"Status: <strong>{esc(camp['status'])}</strong> | "
            f"Runner: {'jalan (PID ' + str(pid) + ')' if pid else 'tidak jalan'}</p>")
    # Materi campaign: Arahan + approval batch (generik, G2 Tahap 5).
    isi += (f"<h2>Materi campaign</h2><form method='post' "
            f"action='{dengan_token(f'/api/campaigns/{cid}/arahan')}'>"
            f"<label for='arahan'>Arahan Campaign (brief bagi penyusun draf)</label>"
            f"<textarea id='arahan' name='arahan'>{esc(camp.get('arahan') or '')}</textarea>"
            f"<input type='hidden' name='next' value='{esc(_tautan_workspace(q, campaign=cid))}'>"
            f"<p><button class='btn btn-primary' type='submit'>Simpan Arahan</button></p></form>")
    isi += kartu_approval(cid, camp, ringkas=True)
    # Media yang akan disebarkan.
    media = daftar_media(cid)
    isi += "<h2>Media yang akan disebarkan</h2>"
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
                f"<input type='hidden' name='next' value='{esc(_tautan_workspace(q, campaign=cid))}'>"
                f"<button class='btn' type='submit'>Hapus</button></form></p>")
    isi += (f"<form method='post' action='{dengan_token(f'/api/campaigns/{cid}/media')}' "
            "enctype='multipart/form-data'>"
            "<label for='media'>Unggah media (gambar/video/dokumen, maks 10 MB)</label>"
            "<input type='file' id='media' name='media' required>"
            f"<input type='hidden' name='next' value='{esc(_tautan_workspace(q, campaign=cid))}'>"
            "<p><button class='btn' type='submit'>Unggah Media</button></p></form>"
            "<p class='muted'>Catatan: runner saat ini mengirim teks saja — "
            "pengiriman media (gambar/dokumen) lewat WAHA masih backlog, "
            "bukan diklaim sudah jalan.</p>")
    # Panel pengiriman ala Broadcast WA Web (screenshot acuan Patria).
    kirim = pesan_campaign(cid)
    if camp["status"] == "selesai":
        judul_kirim = "Pengiriman Pesan selesai"
    elif camp["status"] == "berjalan":
        judul_kirim = "Pengiriman Pesan berjalan"
    else:
        judul_kirim = "Pengiriman Pesan belum dimulai"
    mode = "kirim nyata" if disetujui else "dry-run (batch belum disetujui)"
    isi += (f"<div class='panel-kirim'><h2>{judul_kirim}</h2>"
            f"<p><span class='angka ok'>{kirim['berhasil']}</span> Kontak Berhasil &nbsp;·&nbsp; "
            f"<span class='angka warn'>{kirim['gagal']}</span> Kontak Gagal"
            + (f" &nbsp;·&nbsp; {kirim['draf']} draf" if kirim["draf"] else "")
            + f"</p><p class='muted'>Mode Jalankan saat ini: <strong>{mode}</strong></p>")
    for r in kirim["per_kontak"]:
        if r["status"] == "terkirim":
            status_txt = "<span class='ok'>Pesan terkirim</span>"
        elif r["status"] == "gagal":
            status_txt = "<span class='warn'>Gagal</span>"
        else:
            status_txt = f"Draf ({esc(r['status'])})"
        isi += (f"<div class='kontak-kirim'><strong>{esc(r['lead_nama'])}</strong> "
                f"<span class='muted'>({esc(r.get('telepon') or '')})</span><br>"
                f"{status_txt} <span class='muted'>{fmt_waktu(r['waktu'])}</span></div>")
    if not kirim["per_kontak"]:
        isi += "<p class='muted'>Belum ada pesan keluar untuk campaign ini.</p>"
    isi += (f"<p><form method='post' action='{dengan_token(f'/api/campaigns/{cid}/start')}' "
            f"style='display:inline'>"
            f"<input type='hidden' name='next' value='{esc(_tautan_workspace(q, campaign=cid))}'>"
            f"<button class='btn btn-primary' type='submit'>Mulai broadcast baru</button></form> "
            f"<form method='post' action='{dengan_token(f'/api/campaigns/{cid}/stop')}' "
            f"style='display:inline'>"
            f"<input type='hidden' name='next' value='{esc(_tautan_workspace(q, campaign=cid))}'>"
            f"<button class='btn btn-danger' type='submit'>Berhenti</button></form></p>"
            f"<p><a href='{dengan_token('/campaigns/' + cid)}'>Detail campaign lengkap</a></p></div>")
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


def _simpan_permintaan_lisensi(tier: str, referensi: str) -> None:
    """Catat konfirmasi 'Saya sudah bayar' (append JSON, untuk operator)."""
    try:
        data = json.loads(PERMINTAAN_LISENSI_PATH.read_text())
        if not isinstance(data, list):
            data = []
    except Exception:
        data = []
    data.append({"waktu": datetime.now(WIB).isoformat(), "tier": tier,
                 "referensi": referensi})
    PERMINTAAN_LISENSI_PATH.parent.mkdir(parents=True, exist_ok=True)
    PERMINTAAN_LISENSI_PATH.write_text(
        json.dumps(data, ensure_ascii=False, indent=2))


def hal_lisensi(pesan: str | None = None, st: dict | None = None) -> str:
    """Layar Aktivasi Lisensi (R19 L1): tiga kartu tier + harga, petunjuk
    bayar transfer, form tempel kode, dan form 'Saya sudah bayar'."""
    isi = ""
    if pesan:
        isi += f"<div class='card'><strong>{esc(pesan)}</strong></div>"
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
    isi += ("<p>CRM Studio memakai lisensi tahunan. Pilih lisensi di bawah, "
            "bayar lewat transfer, lalu tempel kode lisensi yang kamu terima "
            "— Studio langsung aktif.</p>")
    for tier in ("C", "B", "A"):
        harga = lisensi_mod.HARGA[tier]
        harga_teks = "Rp " + f"{harga:,}".replace(",", ".")
        batas = lisensi_mod.TIER_BATAS[tier]
        nama = lisensi_mod.nama_lisensi(tier)
        isi += (f"<div class='card'><h2>{esc(nama)} — {harga_teks} / tahun</h2>"
                f"<p>Maksimal {batas} akun operator tertaut per channel.</p></div>")
    isi += ("<div class='card'><h2>Cara bayar</h2>"
            "<p>Transfer sesuai harga lisensi yang kamu pilih ke:</p>"
            f"<p><strong>{esc(lisensi_mod.REKENING_PEMBAYARAN)}</strong></p>"
            "<p>Sesudah transfer, isi formulir “Saya sudah bayar” di bawah "
            "dengan lisensi yang dipilih dan nomor referensi transfer, lalu "
            "konfirmasi lewat WhatsApp supaya kode lisensimu segera "
            "diterbitkan.</p></div>")
    isi += ("<div class='card'><h2>Tempel kode lisensi</h2>"
            "<form method='post' action='/lisensi'>"
            "<label for='kode_lisensi'>Kode lisensi</label>"
            "<input type='text' id='kode_lisensi' name='kode' "
            "placeholder='CRM-A-...' required>"
            "<p><button class='btn btn-primary' type='submit'>"
            "Aktifkan lisensi</button></p></form></div>")
    opsi = ""
    for tier in ("C", "B", "A"):
        harga_teks = "Rp " + f"{lisensi_mod.HARGA[tier]:,}".replace(",", ".")
        batas = lisensi_mod.TIER_BATAS[tier]
        nama = lisensi_mod.nama_lisensi(tier)
        opsi += (f"<option value='{tier}'>{esc(nama)} — {harga_teks} / tahun "
                 f"({batas} akun per channel)</option>")
    isi += ("<div class='card'><h2>Saya sudah bayar</h2>"
            "<form method='post' action='/lisensi'>"
            "<input type='hidden' name='aksi' value='sudah_bayar'>"
            "<label for='tier_bayar'>Lisensi yang dipilih</label>"
            f"<select id='tier_bayar' name='tier'>{opsi}</select>"
            "<label for='referensi_bayar'>Nomor referensi transfer</label>"
            "<input type='text' id='referensi_bayar' name='referensi' "
            "placeholder='nomor referensi dari bank' required>"
            "<p><button class='btn btn-primary' type='submit'>"
            "Kirim konfirmasi bayar</button></p></form>"
            "<p>Konfirmasi juga bisa langsung lewat WhatsApp: "
            f"<a href='https://wa.me/{KONTAK_WA_LISENSI}'>"
            f"{esc(KONTAK_WA_LISENSI)}</a></p></div>")
    return isi


def hal_dashboard(q: dict | None = None, akun_sesi: str | None = None) -> str:
    """Workspace 3 kolom (vonis Patria 30 Nov 2026 14:16 WIB).

    Strip atas: ringkasan funnel (format sama seperti dashboard Fase 4 —
    "Cold <strong>N</strong>" dipertahankan agar uji Fase 4 tetap hijau).
    KIRI database + filter + impor CSV; TENGAH window chat; KANAN menu
    campaign. Di bawah: kinerja campaign + CTA (dari dashboard lama).
    Banner lisensi (R19): kedaluwarsa / pengingat H-30 tampil di atas."""
    q = q or {}
    f = funnel()
    total = max(f["total"], 1)
    pct = lambda n: f"{100 * n / total:.0f}%"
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
    isi = banner_lisensi + banner + f"""<div class="card"><strong>Ringkasan funnel</strong> — {f['total']} lead |
Cold <strong>{f['cold']}</strong> ({pct(f['cold'])}) |
Warm <strong>{f['warm']}</strong> ({pct(f['warm'])}) |
Hot <strong>{f['hot']}</strong> ({pct(f['hot'])}) |
Tunda <strong>{f['tunda']}</strong> ({pct(f['tunda'])}) |
Blokir <strong>{f['blokir']}</strong> ({pct(f['blokir'])})<br>
<span class="muted">Lead dihubungi (terkirim): {f['dihubungi']} |
Kembali ke Cold dengan flag atensi: {f['kembali_cold']} |
Konversi Cold→Warm: {f['konversi_cold_warm']} |
Konversi Warm→Hot: {f['konversi_warm_hot']} ·
<a href="{dengan_token('/funnel')}">Lihat tabel funnel lengkap</a></span></div>"""
    isi += ("<div class='workspace'>"
            f"<div class='kolom' id='database'>{kolom_kiri_database(q)}</div>"
            f"<div class='kolom'>{kolom_tengah_chat(q)}</div>"
            f"<div class='kolom'>{kolom_kanan_campaign(q)}</div></div>")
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
    isi += ("<h2>Pengirim</h2>"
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
    isi += (f"<h2>Arahan Campaign</h2><form method='post' "
            f"action='/api/campaigns/{cid}/arahan'>"
            f"<label for='arahan'>Arahan umum untuk campaign ini "
            f"(brief bagi penyusun draf)</label>"
            f"<textarea id='arahan' name='arahan'>{esc(c.get('arahan') or '')}</textarea>"
            f"<p><button class='btn btn-primary' type='submit'>Simpan Arahan</button></p></form>")
    isi += kartu_approval(cid, c)
    isi += (f"<p><a class='btn' href='{dengan_token('/campaigns/' + cid + '/draf')}'>"
            f"Lihat / Buat Draf</a></p>")
    mode = "kirim nyata" if disetujui else "dry-run (batch belum disetujui)"
    isi += (f"<h2>Kendali</h2><p>Mode Jalankan saat ini: <strong>{mode}</strong></p>"
            f"<form method='post' action='/api/campaigns/{cid}/start' "
            f"style='display:inline'>"
            f"<button class='btn btn-primary' type='submit'>Jalankan</button></form> "
            f"<form method='post' action='/api/campaigns/{cid}/stop' "
            f"style='display:inline'>"
            f"<button class='btn btn-danger' type='submit'>Berhenti</button></form>")
    slug = "".join(ch if ch.isalnum() else "-" for ch in c["nama"].lower())
    isi += ("<details><summary>Lihat log runner</summary><pre>" +
            esc(ekor_log(BASE / "data" / f"studio-runner-{slug}.log")) + "</pre></details>")
    isi += ("<details><summary>Lihat log kirim</summary><pre>" +
            esc(ekor_log(runner_mod.log_path(c["nama"]))) + "</pre></details>")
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
        (None, "Facebook",
         "Segera hadir — pencarian publik tidak tersedia; hanya lingkaran sendiri.",
         False, "", ""),
        (None, "Grup WhatsApp",
         "Segera hadir — penarik anggota grup belum dibangun.",
         False, "", ""),
        (None, "Grup Telegram",
         "Segera hadir — penarik anggota grup belum dibangun.",
         False, "", ""),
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
        else:
            isi += "<p class='muted'>Belum bisa dipakai di fase ini.</p>"
        isi += "</div>"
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
        isi += (f"<p class='ok'>Tersimpan: {d['baru']} baru, {d['ganda']} ganda, "
                f"{d['tanpa_telepon']} tanpa telepon ({fmt_waktu(d['waktu'])}).</p>")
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
        isi += (f"<p class='ok'>Tersimpan: {d['baru']} baru, {d['ganda']} ganda, "
                f"{d['tanpa_telepon']} tanpa telepon ({fmt_waktu(d['waktu'])}).</p>")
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
                f"<p><button class='btn' type='submit'>Simpan perubahan</button></p></form></div>")
    return isi


def hal_funnel() -> str:
    """Tahap 9 — Funnel: strip ringkasan + 3 tabel + Daftar Blokir (G2)."""
    f = funnel()
    isi = (f"<div class='card'><strong>Ringkasan funnel</strong> — {f['total']} lead | "
           f"Cold <strong>{f['cold']}</strong> | Warm <strong>{f['warm']}</strong> | "
           f"Hot <strong>{f['hot']}</strong> | Tunda <strong>{f['tunda']}</strong> | "
           f"Blokir <strong>{f['blokir']}</strong><br>"
           f"<span class='muted'>Konversi Cold→Warm: {f['konversi_cold_warm']} · "
           f"Konversi Warm→Hot: {f['konversi_warm_hot']} · "
           f"Kembali ke Cold dengan flag atensi: {f['kembali_cold']} · "
           f"Lead dihubungi (terkirim): {f['dihubungi']}</span></div>")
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
    isi += ("<p class='muted'>Balasan manual dari inbox belum tersedia — "
            "menunggu keputusan Patria (balasan tetap lewat campaign). "
            "Balasan yang masuk tetap tercatat di bawah ini.</p>")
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
            "<th>Intent</th><th>Stage</th><th>Isi</th></tr>")
    for r in rows:
        akun_txt = esc(r.get("akun_nama") or r.get("akun_handle") or "(akun lama)")
        isi += (f"<tr><td>{fmt_waktu(r['waktu'])}</td>"
                f"<td><a href=\"/leads/{r['lead_id']}\">{esc(r['nama'])}</a></td>"
                f"<td>{lencana(r['channel'])}</td><td>{akun_txt}</td>"
                f"<td>{esc(r.get('intent') or '')}</td>"
                f"<td>{esc(r.get('stage') or '')}</td><td>{esc(r['isi'])}</td></tr>")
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
    tetap diurus operator) dan channel 'segera hadir'."""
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
    isi = f"<div class='card'><h2>{esc(label)} {pil}</h2>"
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
        isi += ("<form method='post' action='/api/onboarding/langkah1'>"
                "<input type='hidden' name='aksi' value='scan'>"
                "<button class='btn btn-primary' type='submit'>Saya sudah scan</button>"
                "</form>")
    elif ch in ("telegram", "messenger"):
        isi += (f"<p class='muted'>Penautan {esc(label)} diurus operator lewat "
                "jalur yang sudah terverifikasi (bot / Page). Bila akun ini "
                "perlu diganti, hubungi operator — tidak ada token yang "
                "dimasukkan di sini.</p>")
    # Bagian tambah akun SERAGAM di semua tab channel (vonis 5 Des 2026):
    # tampil selama jumlah akun channel itu < batas per channel.
    if cap_penuh:
        isi += f"<p>{esc(teks_cap)}</p>"
    else:
        if ch == "whatsapp":
            isi += ("<h2>Tambah akun WhatsApp</h2>"
                    "<form method='post' action='/api/akun/tautkan'>"
                    "<input type='hidden' name='channel' value='whatsapp'>"
                    "<label for='wa-handle'>Nomor (diawali 62)</label>"
                    "<input type='text' id='wa-handle' name='handle' "
                    "placeholder='628000000000'>"
                    "<label for='wa-nama'>Nama yang tampil</label>"
                    "<input type='text' id='wa-nama' name='nama' "
                    "placeholder='Nomor usaha kedua'>"
                    "<p><button class='btn btn-primary' type='submit'>Tautkan akun</button></p>"
                    "</form>")
        else:
            isi += (f"<h2>Tambah akun {esc(label)}</h2>"
                    f"<form method='post' action='/api/akun/tautkan'>"
                    f"<input type='hidden' name='channel' value='{ch}'>"
                    f"<label for='{ch}-handle'>Nama akun / handle</label>"
                    f"<input type='text' id='{ch}-handle' name='handle' "
                    f"placeholder='@namakamu'>"
                    f"<label for='{ch}-nama'>Nama yang tampil</label>"
                    f"<input type='text' id='{ch}-nama' name='nama' "
                    f"placeholder='Akun usaha'>"
                    f"<p><button class='btn btn-primary' type='submit'>Tautkan akun</button></p>"
                    "</form>")
            if ch in ("instagram", "threads", "linkedin", "tiktok"):
                isi += ("<p class='muted'>Penautan manual dulu — pengiriman "
                        "otomatis penuh menunggu spike per channel.</p>")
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
    isi = ("<p>Sambungkan akunmu sendiri dari sini — tanpa terminal, tanpa "
           "token. Status di bawah ini keadaan nyata saat ini, bukan contoh.</p>")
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
    isi += "<p>"
    for st in semua:
        label = st["label"]
        if st["channel"] == dipilih:
            isi += f"<strong>{esc(label)}</strong> · "
        else:
            isi += (f"<a href='/pengaturan?channel={st['channel']}'>"
                    f"{esc(label)}</a> · ")
    isi = isi.rstrip(" · ") + "</p>"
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
    isi += ("<div class='card'><h2>Pengaturan Profile</h2>"
            f"<p>Langkah Pengaturan Profile: {esc(str(onb.get('langkah', 1)))} dari 3 — "
            f"{'selesai' if onb.get('selesai') else 'belum selesai'}.</p>"
            "<p><a class='btn' href='/onboarding'>Buka Pengaturan Profile</a></p></div>")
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
        isi += ("<form method='post' action='/api/onboarding/langkah1' "
                "style='display:inline'>"
                "<input type='hidden' name='aksi' value='scan'>"
                "<button class='btn btn-primary' type='submit'>Saya sudah scan</button>"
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
            "<a class='btn' href='/#database'>Impor CSV</a></p>")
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
            "<button class='btn' type='submit'>Selesai — ke Dashboard</button></form>")
    return isi


def hal_peta() -> str:
    """Peta sebaran lead — SVG dari koordinat lat/lng (tanpa tile eksternal).

    Repo market-heatmap tidak ada di VM; peta ini hanya menampilkan titik
    dari koordinat nyata hasil scrape (resto-surabaya.csv). Lead tanpa
    koordinat dicatat jumlahnya, bukan dikarang posisinya.
    """
    rows = db.query(
        "SELECT l.id, l.nama, l.kota, l.latitude, l.longitude, "
        "ls.kategori FROM leads l JOIN lead_stages ls ON ls.lead_id = l.id "
        "WHERE l.latitude IS NOT NULL AND l.longitude IS NOT NULL")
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
    WARNA = {"cold": "#007cf7", "warm": "#ff9412", "hot": "#31cf76",
             "blokir": "#979797"}
    titik = []
    for r in rows:
        x = (float(r["longitude"]) - lng_min) / (lng_max - lng_min) * W
        y = H - (float(r["latitude"]) - lat_min) / (lat_max - lat_min) * H
        warna = WARNA.get(r["kategori"], "#979797")
        titik.append(
            f'<a href="/leads/{r["id"]}"><circle cx="{x:.0f}" cy="{y:.0f}" '
            f'r="7" fill="{warna}"><title>{esc(r["nama"])} — '
            f'{esc(r["kota"] or "")} ({esc(r["kategori"])})</title>'
            f'</circle></a>')
    per_kota = db.query(
        "SELECT kota, count(*) AS j FROM leads "
        "WHERE latitude IS NOT NULL GROUP BY kota ORDER BY j DESC")
    isi = (f"<p>{len(rows)} lead berkoordinat dari {total} total "
           f"(tanpa koordinat: {tanpa} — tidak tampil di peta). "
           f"Rentang: lat {lat_min:.4f}–{lat_max:.4f}, "
           f"lng {lng_min:.4f}–{lng_max:.4f}.</p>"
           "<p><span style='color:#007cf7'>●</span> Cold "
           "<span style='color:#ff9412'>●</span> Warm "
           "<span style='color:#31cf76'>●</span> Hot "
           "<span style='color:#979797'>●</span> Blokir "
           "(klik titik untuk membuka lead)</p>"
           f"<svg width='{W}' height='{H}' style='border:1px solid var(--openbot-border-strong);"
           f"border-radius:16px;background:var(--openbot-bg-surface-raised)'>"
           + "".join(titik) + "</svg>")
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
                "flag_atensi"])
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
        w.writerow([r["nama"], r["telepon"], r["email"], r["website"], r["kota"],
                    r["alamat"], r["kategori"], r["rating"], r["jumlah_ulasan"],
                    r["sumber"], r["asal_grup"], ",".join(r["minat"] or []),
                    r["skor"], r["status_email"], r["funnel"], r["campaign"],
                    r["cta"], "ya" if r["flag_atensi"] else "tidak"])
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
                            db=db.db_name(), sidebar=sidebar_html(jalur),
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
            elif path == "/pengaturan":
                self._html(200, "Pengaturan", hal_pengaturan(
                    q, akun_sesi=_sesi_akun(self.headers.get("Cookie"))))
            elif path == "/onboarding":
                self._html(200, "Pengaturan Profile", hal_onboarding(q))
            elif path == "/api/wa-qr":
                self._layani_qr_wa()
            elif path == "/campaigns":
                self._html(200, "Campaign", hal_campaigns())
            elif path.startswith("/campaigns/"):
                bagian = path.split("/")[2:]
                if len(bagian) == 2 and bagian[1] == "draf":
                    self._html(200, "Draf", hal_draf(bagian[0]))
                else:
                    self._html(200, "Campaign",
                               hal_campaign_detail(path.split("/", 2)[2]))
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
        # Gerbang lisensi (R19): tanpa lisensi, semua POST selain
        # masuk/keluar/lisensi menampilkan layar aktivasi.
        if not bebas_auth and _butuh_aktivasi(self.headers.get("Cookie")):
            self._html(200, "Aktivasi Lisensi", hal_lisensi())
            return
        # Baca body mentah; multipart (unggah berkas) vs urlencoded biasa.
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
            # Aktivasi lisensi (R19 L1): tempel kode atau konfirmasi bayar.
            # Rute ini bebas auth + bebas lisensi (pengguna baru belum masuk).
            if path == "/lisensi":
                if nilai("aksi") == "sudah_bayar":
                    tier = nilai("tier").strip().upper()
                    referensi = nilai("referensi").strip()
                    if tier not in lisensi_mod.HARGA or not referensi:
                        self._html(400, "Aktivasi Lisensi",
                                   hal_lisensi(pesan="Pilih lisensi dan tulis "
                                               "nomor referensi transfer dulu."))
                        return
                    _simpan_permintaan_lisensi(tier, referensi)
                    self._html(200, "Aktivasi Lisensi",
                               hal_lisensi(pesan=(
                                   f"Konfirmasi bayar tier {tier} (referensi "
                                   f"{referensi}) tercatat. Konfirmasi juga "
                                   "lewat WhatsApp di bawah supaya kode "
                                   "lisensimu segera diterbitkan.")))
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
            # Unggah media campaign (kolom kanan workspace).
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
            if path == "/api/cari-lead/mulai":
                sumber = nilai("sumber")
                keyword = nilai("keyword").strip()
                kota = nilai("kota").strip() or "Surabaya"
                try:
                    jumlah = int(nilai("jumlah") or 10)
                except ValueError:
                    jumlah = 10
                jumlah = max(1, min(50 if sumber == "maps" else 10, jumlah))
                params: dict = {"keyword": keyword, "kota": kota,
                                "jumlah": jumlah}
                if sumber == "tiktok":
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
                    job_id = jobs_mod.buat_job_db(sumber, params)
                except ValueError as e:
                    self._html(400, "Cari lead",
                               f"<p>{esc(e)}</p>"
                               f"<p><a href='{dengan_token('/cari-lead')}'>Kembali</a></p>")
                    return
                self._redirect(dengan_token(f"/cari-lead/{job_id}"))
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
                        preset, sumber=sumber, batas=50)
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
