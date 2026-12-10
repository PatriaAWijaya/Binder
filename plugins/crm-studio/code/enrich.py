#!/usr/bin/env python3
"""Enrichment lead sebagai job + preset + pratinjau — Fase 4 B-3.

Enrichment adalah satu-satunya jalan kontak muncul (spike membuktikan
tidak ada platform yang memberi email/telepon sebagai field): parse bio,
crawl website, verifikasi, tebak nama. Jenis langkah memakai nama kita
sendiri (bio_parse, website_crawl, verifikasi, tebak_nama) — BUKAN nama
jenis MailerFind.

Alur: pratinjau dulu pada 5 lead contoh (tanpa menulis apa pun) -> klien
menyetujui -> job enrichment menerapkan preset ke target. Job berjalan di
atas infra job DB scrape_jobs.py (job_jenis='enrichment'), bisa dibatalkan
seperti job scrape. Preset tersimpan di tabel enrichment_presets.

Verifikasi di sini heuristik jujur (sintaks + domain bisa di-resolve),
BUKAN handshake SMTP penuh — status 'valid' berarti "sintaks benar dan
domain hidup", bukan "mailbox pasti ada". Stdlib saja.
"""
import json
import re
import socket
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import crm_db as db  # noqa: E402
import scrape as scrape_mod  # noqa: E402 — ekstrak_sosial (R20)

LANGKAH_DIKENAL = ("bio_parse", "website_crawl", "verifikasi", "tebak_nama")
PRESET_BAWAAN = {
    "Resto lengkap": ["bio_parse", "website_crawl", "verifikasi", "tebak_nama"],
    "Hemat": ["bio_parse", "tebak_nama"],
}

_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_WA_ME_RE = re.compile(r"wa\.me/(\d{10,15})")


def daftar_preset() -> list[dict]:
    """Preset tersimpan (nama + langkah)."""
    try:
        return db.query(
            "SELECT nama, langkah FROM enrichment_presets ORDER BY nama")
    except SystemExit:
        return [{"nama": k, "langkah": v} for k, v in PRESET_BAWAAN.items()]


def preset_langkah(nama: str) -> list[str]:
    """Langkah satu preset (nama tidak dikenal -> ValueError)."""
    row = db.query_one(
        "SELECT langkah FROM enrichment_presets WHERE nama = %s"
        % db.esc(nama))
    if row is None:
        if nama in PRESET_BAWAAN:
            return list(PRESET_BAWAAN[nama])
        raise ValueError(f"preset tidak dikenal: {nama}")
    langkah = row.get("langkah") or []
    return [s for s in langkah if s in LANGKAH_DIKENAL]


def simpan_preset(nama: str, langkah: list[str]) -> dict:
    """Simpan preset baru / timpa preset bernama sama."""
    bersih = [s for s in (langkah or []) if s in LANGKAH_DIKENAL]
    if not (nama or "").strip() or not bersih:
        raise ValueError("preset butuh nama + minimal satu langkah yang dikenal "
                         f"({', '.join(LANGKAH_DIKENAL)})")
    db.exec_sql(
        "INSERT INTO enrichment_presets (nama, langkah) VALUES (%s, %s) "
        "ON CONFLICT (nama) DO UPDATE SET langkah = EXCLUDED.langkah"
        % (db.esc(nama.strip()),
           db.esc(json.dumps(bersih, ensure_ascii=False)) + "::jsonb"))
    return {"nama": nama.strip(), "langkah": bersih}


# ---------------- langkah enrichment (murni per lead) ----------------

def _ekstrak_bio(lead: dict) -> dict:
    """bio_parse: email + nomor WA + akun sosial dari bio + website/bio lead.

    Hanya mengusulkan yang belum ada (email/telepon kosong, platform
    sosial yang belum tercatat). R20: bio adalah sumber alamat/email/
    akun sosial — bukan cuma kontak WA."""
    teks = (lead.get("bio") or "") + "\n" + (lead.get("website") or "")
    perubahan: dict = {}
    m = _EMAIL_RE.search(teks)
    if m and not lead.get("email"):
        perubahan["email"] = m.group(0)
    m = _WA_ME_RE.search(teks)
    if m and not lead.get("telepon"):
        tel = db.norm_phone(m.group(1))
        if tel:
            perubahan["telepon"] = tel
    sosial = {p: h for p, h in scrape_mod.ekstrak_sosial(teks).items()
              if p not in (lead.get("sosial") or {})}
    if sosial:
        perubahan["sosial"] = sosial
    return perubahan


def _crawl_website(lead: dict, timeout: int = 8) -> dict:
    """website_crawl: ambil 1 halaman website lead, cari email + akun
    sosial di sana (R20: tautan Instagram/Facebook/TikTok/dll di footer
    atau halaman kontak adalah data sosial yang sah).

    Hanya GET halaman utama (maks 200 KB), tanpa mengikuti tautan lain.
    Email hanya dicari bila lead belum punya email; akun sosial hanya
    yang belum tercatat. Gagal (timeout/404/bukan HTML) -> tidak ada
    perubahan, bukan galat."""
    url = (lead.get("website") or "").strip()
    if not url:
        return {}
    if not url.startswith(("http://", "https://")):
        url = "https://" + url
    try:
        req = urllib.request.Request(
            url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            if "text/html" not in (r.headers.get("Content-Type") or ""):
                return {}
            html = r.read(200_000).decode("utf-8", errors="replace")
    except Exception:
        return {}
    perubahan: dict = {}
    if not lead.get("email"):
        m = _EMAIL_RE.search(html)
        if m:
            perubahan["email"] = m.group(0)
    sosial = {p: h for p, h in
              scrape_mod.ekstrak_sosial(html, [url]).items()
              if p not in (lead.get("sosial") or {})}
    if sosial:
        perubahan["sosial"] = sosial
    return perubahan


def _verifikasi_email(email: str | None) -> str:
    """verifikasi: valid / risky / invalid (heuristik — lihat docstring modul).

    invalid = sintaks salah. risky = sintaks benar tapi domain tidak bisa
    di-resolve. valid = sintaks benar + domain hidup."""
    if not email or not _EMAIL_RE.fullmatch((email or "").strip()):
        return "invalid"
    domain = (email or "").strip().rsplit("@", 1)[-1]
    try:
        socket.getaddrinfo(domain, 443)
    except (socket.gaierror, UnicodeError):
        return "risky"
    return "valid"


def _tebak_nama(lead: dict) -> dict:
    """tebak_nama: dari handle -> nama tampilan (hanya bila nama kosong /
    'Tanpa nama'). Username 'dapoer_kecombrang' -> 'Dapoer Kecombrang'."""
    nama = (lead.get("nama") or "").strip()
    if nama and nama != "Tanpa nama":
        return {}
    handle = (lead.get("handle") or "").strip().lstrip("@")
    if not handle:
        return {}
    kata = [k for k in re.split(r"[_\-.]+", handle) if k]
    if not kata:
        return {}
    return {"nama": " ".join(k.capitalize() for k in kata)}


def jalankan_langkah(lead: dict, langkah: list[str]) -> dict:
    """Terapkan langkah preset pada SATU lead (murni — tanpa tulis DB).

    Return {field: nilai_baru} yang diusulkan. website_crawl + verifikasi
    hanya jalan bila relevan (website ada / email ada)."""
    perubahan: dict = {}
    kerja = dict(lead)
    for s in langkah:
        if s == "bio_parse":
            perubahan.update(_ekstrak_bio(kerja))
        elif s == "website_crawl":
            perubahan.update(_crawl_website(kerja))
        elif s == "verifikasi":
            email = perubahan.get("email") or kerja.get("email")
            if email:
                perubahan["status_email"] = _verifikasi_email(email)
        elif s == "tebak_nama":
            perubahan.update(_tebak_nama(kerja))
        kerja.update(perubahan)
    return perubahan


# ---------------- pratinjau + job ----------------

def _ambil_target(lead_ids: list[str] | None = None,
                  sumber: str | None = None,
                  batas: int | None = 5) -> list[dict]:
    """Lead target enrichment: id eksplisit, atau lead dari satu sumber.

    Default batas=5 (pratinjau). batas=None = SEMUA lead sumber itu —
    job enrichment tanpa batas (vonis Patria 6 Des 2026 ~18:56 WIB:
    batas 50 lama memotong 21 lead Maps tertua tiap jalan)."""
    if lead_ids:
        tempat = ",".join(db.esc(i) for i in lead_ids)
        return db.query(
            "SELECT * FROM leads WHERE id IN (%s)" % tempat)
    where = ""
    if sumber:
        where = " WHERE sumber = %s" % db.esc(sumber)
    sql = "SELECT * FROM leads" + where + " ORDER BY created_at DESC"
    if batas is not None:
        sql += f" LIMIT {int(batas)}"
    return db.query(sql)


def pratinjau(preset: str, lead_ids: list[str] | None = None,
              sumber: str | None = None, batas: int = 5) -> dict:
    """Jalankan preset pada N lead contoh TANPA menulis apa pun (B-3).

    Return {preset, langkah, contoh: [{lead_id, nama, perubahan}]}.
    `perubahan` hanya field yang BERUBAH (lama -> baru diringkas di UI)."""
    langkah = preset_langkah(preset)
    contoh = []
    for lead in _ambil_target(lead_ids, sumber, batas):
        perubahan = jalankan_langkah(lead, langkah)
        contoh.append({"lead_id": str(lead["id"]), "nama": lead.get("nama"),
                       "handle": lead.get("handle"),
                       "perubahan": perubahan})
    return {"preset": preset, "langkah": langkah, "contoh": contoh,
            "berubah": sum(1 for c in contoh if c["perubahan"])}


def terapkan(lead_id: str, perubahan: dict) -> None:
    """Tulis perubahan pratinjau yang disetujui ke satu lead.

    Kolom biasa ditimpa dengan nilai yang diusulkan (pratinjau hanya
    mengusulkan field yang kosong); `sosial` digabung per platform
    (kunci baru saja — R20)."""
    if not perubahan:
        return
    kolom = {"nama": "nama", "email": "email", "telepon": "telepon",
             "status_email": "status_email"}
    bagian = []
    for k, v in perubahan.items():
        if k in kolom:
            bagian.append(f"{kolom[k]} = {db.esc(v)}")
    sosial = perubahan.get("sosial") or {}
    if sosial:
        bagian.append(
            "sosial = sosial || %s"
            % (db.esc(json.dumps(sosial, ensure_ascii=False)) + "::jsonb"))
    if bagian:
        db.exec_sql("UPDATE leads SET " + ", ".join(bagian) +
                    " WHERE id = %s" % db.esc(lead_id))


def jalankan_enrichment_job(job_id: str, params: dict,
                            kemajuan=None) -> int:
    """Worker job enrichment: pratinjau -> terapkan ke semua target.

    Target: params {preset, lead_ids?, sumber?, batas?} — batas kosong
    = semua lead sumber itu. Return jumlah lead yang BERUBAH (dipakai
    sebagai pemakaian_terukur job). Jeda/batal diperiksa sebelum tiap
    lead (via status job di DB)."""
    import scrape_jobs as jobs_mod  # noqa: PLC0415 — lazy, hindari siklus
    preset = params.get("preset") or "Hemat"
    langkah = preset_langkah(preset)
    b = params.get("batas")
    target = _ambil_target(params.get("lead_ids"), params.get("sumber"),
                           int(b) if b is not None else None)
    berubah = 0
    for i, lead in enumerate(target, start=1):
        jobs_mod._tunggu_jeda_db(job_id)
        perubahan = jalankan_langkah(lead, langkah)
        if perubahan:
            terapkan(str(lead["id"]), perubahan)
            berubah += 1
        if kemajuan:
            kemajuan(i, len(target))
    return berubah


def mulai_job_enrichment(preset: str, lead_ids: list[str] | None = None,
                         sumber: str | None = None,
                         batas: int | None = None) -> str:
    """Pesan job enrichment DB (B-3) — memesan, langsung kembali.

    Tanpa batas = semua lead sumber itu (job berjalan di latar)."""
    import scrape_jobs as jobs_mod  # noqa: PLC0415
    params: dict = {"preset": preset}
    if batas is not None:
        params["batas"] = int(batas)
    if lead_ids:
        params["lead_ids"] = lead_ids
    if sumber:
        params["sumber"] = sumber
    return jobs_mod.buat_job_db("enrichment", params,
                                job_jenis="enrichment",
                                mode=f"enrichment:{preset}")


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(description="Enrichment CRM Studio (B-3)")
    ap.add_argument("--preset", default="Hemat")
    ap.add_argument("--sumber", default=None)
    ap.add_argument("--batas", type=int, default=5)
    args = ap.parse_args()
    print(json.dumps(pratinjau(args.preset, sumber=args.sumber,
                               batas=args.batas),
                     ensure_ascii=False, indent=2))
