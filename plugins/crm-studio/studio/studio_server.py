#!/usr/bin/env python3
"""Studio UI CRM Studio — Fase 4 (VM SAJA) + rombak UI 3 kolom (Fase 5).

Aplikasi web stdlib yang disajikan dari VM (bukan tab BINDER di MacBook —
integrasi tab Studio adalah pekerjaan lanjutan, di luar mandat "VM saja").
Port 3300 (env STUDIO_PORT), bind 0.0.0.0 — dijangkau lewat Tailscale
(http://100.113.90.101:3300) + localhost. Auth token (Fase 5): env
STUDIO_TOKEN; bila tidak diset -> akses terbuka seperti Fase 4 + banner.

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
import signal
import subprocess
import sys
import time
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote, urlencode, urlparse
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))

import campaign_runner as runner_mod  # noqa: E402
import crm_db as db  # noqa: E402
import inbox as inbox_mod  # noqa: E402
import scrape as scrape_mod  # noqa: E402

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
# /health wajib membawa token (?token= atau header X-Studio-Token).
# Bila env TIDAK diset -> akses terbuka seperti Fase 4 (kompatibel-mundur;
# uji Fase 4 tetap hijau) + banner peringatan di nav.
STUDIO_TOKEN = os.environ.get("STUDIO_TOKEN") or None

CSS = """
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
margin:0 auto;max-width:1080px;padding:24px;font-size:15px;line-height:1.5;color:#1d1d1f}
h1{font-size:32px;font-weight:700;margin:8px 0 16px}
h2{font-size:20px;font-weight:700;margin:28px 0 8px}
nav{margin-bottom:8px}nav a{margin-right:18px;font-size:15px}
table{border-collapse:collapse;width:100%;margin:8px 0}
th,td{border:1px solid #d2d2d7;padding:8px 10px;text-align:left;vertical-align:top}
th{background:#f5f5f7}td.num,th.num{text-align:right}
button,.btn{min-height:44px;padding:10px 20px;font-size:15px;border-radius:8px;
border:1px solid #86868b;background:#f5f5f7;cursor:pointer}
.btn-primary{background:#0071e3;color:#fff;border-color:#0071e3}
.btn-danger{background:#d70015;color:#fff;border-color:#d70015}
label{display:block;font-weight:600;margin:12px 0 4px}
input[type=text],textarea{width:100%;padding:10px;font-size:15px;
border:1px solid #86868b;border-radius:8px;box-sizing:border-box}
textarea{min-height:110px}.badge{display:inline-block;padding:2px 8px;border-radius:10px;
background:#e8e8ed;font-size:13px}.badge-wa{background:#dcf8c6}.badge-tg{background:#cce4ff}
.badge-ms{background:#e6ccff}.card{border:1px solid #d2d2d7;border-radius:12px;
padding:16px;margin:12px 0}.muted{color:#6e6e73}.ok{color:#008009}.warn{color:#b3261e}
pre{background:#f5f5f7;padding:12px;border-radius:8px;overflow:auto;font-size:13px}
/* Workspace 3 kolom (vonis Patria 30 Nov 2026 14:16 WIB) */
.workspace{display:grid;grid-template-columns:320px minmax(0,1fr) 360px;gap:16px;
align-items:start}
.kolom{border:1px solid #d2d2d7;border-radius:12px;padding:14px;min-width:0;
background:#fff}
.kolom h2{margin:0 0 10px;font-size:18px}
.kolom .filter label{margin:8px 0 2px;font-size:13px}
.kolom select,.kolom input[type=text]{width:100%;padding:8px;font-size:14px;
border:1px solid #86868b;border-radius:8px;box-sizing:border-box}
.lead-item{display:block;padding:8px 6px;border-bottom:1px solid #e8e8ed;
text-decoration:none;color:#1d1d1f}
.lead-item:hover{background:#f5f5f7}
.lead-item.aktif{background:#e8f0fe}
.stage{display:inline-block;padding:1px 8px;border-radius:10px;font-size:12px;
background:#e8e8ed}
.stage-cold{background:#dcebfd}.stage-warm{background:#ffe9c2}
.stage-hot{background:#c8f0c8}.stage-blokir{background:#e8e8ed;color:#6e6e73}
.chat{background:#f5f5f7;border-radius:12px;padding:14px}
.gelembung{max-width:75%;padding:10px 12px;border-radius:12px;margin:8px 0;
font-size:15px;word-wrap:break-word}
.gelembung.keluar{margin-left:auto;background:#dcf8c6;text-align:left}
.gelembung.masuk{margin-right:auto;background:#fff;border:1px solid #d2d2d7}
.gelembung .meta{font-size:12px;color:#6e6e73;margin-top:4px}
.panel-kirim{border:1px solid #d2d2d7;border-radius:12px;padding:12px;margin:12px 0}
.panel-kirim .angka{font-size:28px;font-weight:700}
.kontak-kirim{padding:8px 0;border-bottom:1px solid #e8e8ed}
@media (max-width:1100px){.workspace{grid-template-columns:1fr}}
"""

SHELL = """<!DOCTYPE html><html lang="id"><head><meta charset="utf-8">
<title>{judul} — CRM Studio</title><style>{css}</style></head><body>
<nav><a href="/">Dashboard</a><a href="/campaigns">Campaign</a>
<a href="/inbox">Inbox</a><a href="/peta">Peta</a><a href="/monitor">Monitor</a>
<span class="muted">CRM Studio (VM) — {db}</span>{peringatan}</nav>
<h1>{judul}</h1>{isi}</body></html>"""

BADGE = {"whatsapp": "badge-wa", "telegram": "badge-tg", "messenger": "badge-ms"}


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
        "SELECT count(*) FROM lead_stages WHERE flag_atensi"))
    dihubungi = int(db.query_scalar(
        "SELECT count(DISTINCT lead_id) FROM messages WHERE arah='keluar' "
        "AND status='terkirim'"))
    return {"cold": d.get("cold", 0), "warm": d.get("warm", 0),
            "hot": d.get("hot", 0), "blokir": d.get("blokir", 0),
            "total": total, "kembali_cold": kembali, "dihubungi": dihubungi}


def tabel_funnel(kategori: str, batas: int = 20) -> list[dict]:
    return db.query(
        "SELECT l.id, l.nama, l.telepon, l.kota, l.kategori AS jenis, "
        "ls.alasan, ls.flag_atensi, ls.tahap_percakapan, ls.cta, "
        "ls.updated_at FROM leads l JOIN lead_stages ls ON ls.lead_id = l.id "
        "WHERE ls.kategori = %s ORDER BY ls.updated_at DESC LIMIT %d"
        % (db.esc(kategori), batas))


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
    """Tambahkan ?token=... ke tautan internal bila auth Studio aktif."""
    if not STUDIO_TOKEN:
        return url
    pemisah = "&" if "?" in url else "?"
    return f"{url}{pemisah}token={quote(STUDIO_TOKEN)}"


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
        "funnel": ["cold", "warm", "hot", "blokir"],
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
    # Materi campaign: Arahan + approval batch.
    isi += (f"<h2>Materi campaign</h2><form method='post' "
            f"action='{dengan_token(f'/api/campaigns/{cid}/arahan')}'>"
            f"<label for='arahan'>Arahan Campaign (brief bagi penyusun draf)</label>"
            f"<textarea id='arahan' name='arahan'>{esc(camp.get('arahan') or '')}</textarea>"
            f"<input type='hidden' name='next' value='{esc(_tautan_workspace(q, campaign=cid))}'>"
            f"<p><button class='btn btn-primary' type='submit'>Simpan Arahan</button></p></form>")
    if "Pilot Resto Surabaya" in camp["nama"] and BATCH_FILE.exists():
        batch = json.loads(BATCH_FILE.read_text())
        isi += ("<p>Status batch pertama: "
                + ("<span class='ok'>Disetujui</span>" if disetujui else "Belum disetujui")
                + f" — {len(batch['items'])} pesan.</p>")
        if not disetujui:
            isi += (f"<form method='post' action='{dengan_token(f'/api/campaigns/{cid}/approve')}'>"
                    f"<input type='hidden' name='next' value='{esc(_tautan_workspace(q, campaign=cid))}'>"
                    f"<button class='btn btn-primary' type='submit'>Setujui Batch Ini</button></form>")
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


def hal_dashboard(q: dict | None = None) -> str:
    """Workspace 3 kolom (vonis Patria 30 Nov 2026 14:16 WIB).

    Strip atas: ringkasan funnel (format sama seperti dashboard Fase 4 —
    "Cold <strong>N</strong>" dipertahankan agar uji Fase 4 tetap hijau).
    KIRI database + filter + impor CSV; TENGAH window chat; KANAN menu
    campaign. Di bawah: kinerja campaign + CTA (dari dashboard lama)."""
    q = q or {}
    f = funnel()
    total = max(f["total"], 1)
    pct = lambda n: f"{100 * n / total:.0f}%"
    isi = f"""<div class="card"><strong>Ringkasan funnel</strong> — {f['total']} lead |
Cold <strong>{f['cold']}</strong> ({pct(f['cold'])}) |
Warm <strong>{f['warm']}</strong> ({pct(f['warm'])}) |
Hot <strong>{f['hot']}</strong> ({pct(f['hot'])}) |
Blokir <strong>{f['blokir']}</strong> ({pct(f['blokir'])})<br>
<span class="muted">Lead dihubungi (terkirim): {f['dihubungi']} |
Kembali ke Cold dengan flag atensi: {f['kembali_cold']}</span></div>"""
    isi += ("<div class='workspace'>"
            f"<div class='kolom'>{kolom_kiri_database(q)}</div>"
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
    isi = "<table><tr><th>Campaign</th><th>Segmen</th><th>Channel</th>" \
          "<th>Status</th><th>Approval batch</th></tr>"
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
    isi += (f"<h2>Arahan Campaign</h2><form method='post' "
            f"action='/api/campaigns/{cid}/arahan'>"
            f"<label for='arahan'>Arahan umum untuk campaign ini "
            f"(brief bagi penyusun draf)</label>"
            f"<textarea id='arahan' name='arahan'>{esc(c.get('arahan') or '')}</textarea>"
            f"<p><button class='btn btn-primary' type='submit'>Simpan Arahan</button></p></form>")
    if "Pilot Resto Surabaya" in c["nama"] and BATCH_FILE.exists():
        batch = json.loads(BATCH_FILE.read_text())
        isi += ("<h2>Approval batch pertama</h2>"
                f"<p>Status: {'<span class=\"ok\">Disetujui</span>' if disetujui else 'Belum disetujui'} "
                f"— {len(batch['items'])} pesan ke {len(batch['items'])} penerima.</p>")
        if not disetujui:
            isi += (f"<form method='post' action='/api/campaigns/{cid}/approve'>"
                    f"<button class='btn btn-primary' type='submit'>"
                    f"Setujui Batch Ini</button></form>")
        isi += "<table><tr><th>No</th><th>Penerima</th><th>Pesan</th></tr>"
        for it in batch["items"][:20]:
            isi += (f"<tr><td>{it['no']}</td><td>{esc(it['nama'])}</td>"
                    f"<td>{esc(it['pesan'])}</td></tr>")
        isi += "</table>"
    mode = "kirim nyata" if disetujui else "dry-run (batch belum disetujui)"
    isi += (f"<h2>Kendali</h2><p>Mode Jalankan saat ini: <strong>{mode}</strong></p>"
            f"<form method='post' action='/api/campaigns/{cid}/start' "
            f"style='display:inline'>"
            f"<button class='btn btn-primary' type='submit'>Jalankan</button></form> "
            f"<form method='post' action='/api/campaigns/{cid}/stop' "
            f"style='display:inline'>"
            f"<button class='btn btn-danger' type='submit'>Berhenti</button></form>")
    slug = "".join(ch if ch.isalnum() else "-" for ch in c["nama"].lower())
    isi += ("<h2>Log runner</h2><pre>" +
            esc(ekor_log(BASE / "data" / f"studio-runner-{slug}.log")) + "</pre>")
    isi += ("<h2>Log kirim</h2><pre>" +
            esc(ekor_log(runner_mod.log_path(c["nama"]))) + "</pre>")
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
    for m in h["memori"]:
        isi += f"<p>{fmt_waktu(m['created_at'])} — {esc(m['ringkasan'])}</p>"
    return isi


def hal_inbox() -> str:
    rows = inbox_mod.inbox_terbaru(limit=50)
    ring = inbox_mod.ringkasan_inbox()
    isi = f"<p>Total balasan masuk: {ring['total_masuk']} — per channel: " + \
          ", ".join(f"{k}: {v}" for k, v in ring["per_channel"].items()) + "</p>"
    isi += ("<table><tr><th>Waktu</th><th>Lead</th><th>Channel</th>"
            "<th>Intent</th><th>Stage</th><th>Isi</th></tr>")
    for r in rows:
        isi += (f"<tr><td>{fmt_waktu(r['waktu'])}</td>"
                f"<td><a href=\"/leads/{r['lead_id']}\">{esc(r['nama'])}</a></td>"
                f"<td>{lencana(r['channel'])}</td><td>{esc(r.get('intent') or '')}</td>"
                f"<td>{esc(r.get('stage') or '')}</td><td>{esc(r['isi'])}</td></tr>")
    isi += "</table>"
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
    WARNA = {"cold": "#0071e3", "warm": "#b26a00", "hot": "#008009",
             "blokir": "#6e6e73"}
    titik = []
    for r in rows:
        x = (float(r["longitude"]) - lng_min) / (lng_max - lng_min) * W
        y = H - (float(r["latitude"]) - lat_min) / (lat_max - lat_min) * H
        warna = WARNA.get(r["kategori"], "#6e6e73")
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
           "<p><span style='color:#0071e3'>●</span> Cold "
           "<span style='color:#b26a00'>●</span> Warm "
           "<span style='color:#008009'>●</span> Hot "
           "<span style='color:#6e6e73'>●</span> Blokir "
           "(klik titik untuk membuka lead)</p>"
           f"<svg width='{W}' height='{H}' style='border:1px solid #d2d2d7;"
           f"border-radius:12px;background:#f5f5f7'>"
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
        peringatan = ("" if STUDIO_TOKEN else
                     ' <span class="warn">tanpa auth — hanya jaringan Tailscale</span>')
        data = SHELL.format(judul=esc(judul), css=CSS, isi=isi,
                            db=db.db_name(),
                            peringatan=peringatan).encode()
        self.send_response(kode)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _token_ok(self, q: dict) -> bool:
        """Bila STUDIO_TOKEN diset: token wajib cocok (?token= / header).
        Pengecualian: koneksi loopback (127.0.0.1/::1) selalu diizinkan —
        semua akses sah (VM lokal + terowongan SSH balik dari MacBook Patria)
        tiba lewat loopback; akses remote tetap wajib token. (Perbaikan
        30 Nov 2026 14:35 WIB: Patria terkunci 401 di MacBook padahal
        aksesnya tiba lewat loopback — token tidak pernah dikirim ke chat.)"""
        if self.client_address[0] in ("127.0.0.1", "::1"):
            return True
        if not STUDIO_TOKEN:
            return True
        dari_q = (q.get("token") or [""])[0]
        dari_h = self.headers.get("X-Studio-Token") or ""
        return dari_q == STUDIO_TOKEN or dari_h == STUDIO_TOKEN

    def _unauthorized(self) -> None:
        data = ("<h1>401</h1><p>Butuh token Studio yang sah "
                "(?token=... atau header X-Studio-Token).</p>").encode()
        self.send_response(401)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _redirect(self, lokasi: str) -> None:
        self.send_response(303)
        self.send_header("Location", lokasi)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        path, q = parsed.path, parse_qs(parsed.query)
        try:
            if path == "/health":
                data = b'{"ok": true}'
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return
            if not self._token_ok(q):
                self._unauthorized()
                return
            if path == "/":
                self._html(200, "Dashboard", hal_dashboard(q))
            elif path == "/campaigns":
                self._html(200, "Campaign", hal_campaigns())
            elif path.startswith("/campaigns/"):
                self._html(200, "Campaign",
                           hal_campaign_detail(path.split("/", 2)[2]))
            elif path.startswith("/leads/"):
                self._html(200, "Lead", hal_lead(path.split("/", 2)[2]))
            elif path == "/inbox":
                self._html(200, "Inbox", hal_inbox())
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
            self._html(500, "Error", f"<p>{esc(type(e).__name__)}: {esc(e)}</p>")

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
        q = parse_qs(parsed.query)
        if not self._token_ok(q):
            self._unauthorized()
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
            # Aksi campaign (start/stop/arahan/approve) — seperti Fase 4,
            # dengan dukungan redirect `next` kembali ke workspace.
            if len(bagian) == 4 and bagian[0] == "api" and bagian[1] == "campaigns":
                cid, aksi = bagian[2], bagian[3]
                if aksi == "start":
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
            self._html(500, "Error", f"<p>{esc(type(e).__name__)}: {esc(e)}</p>")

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
