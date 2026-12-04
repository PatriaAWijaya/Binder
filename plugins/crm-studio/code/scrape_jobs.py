#!/usr/bin/env python3
"""Job Cari lead latar — G2 Tahap 1.

Masalah yang dipecahkan: `scrape_maps` sinkron memblokir ~900 detik,
sehingga UI menggantung bila dipanggil langsung. Di sini pencarian jalan
sebagai proses latar terpisah; Studio hanya mencatat job + mem-polling
status dari berkas JSON (`data/scrape-jobs/<id>.json`), jadi UI tidak
pernah menggantung. Tombol Berhenti mematikan prosesnya.

Sumber yang jalan (mengikuti hasil spike 4 Des 2026 — yang belum lolos
TIDAK tampil sebagai formulir):
- maps: gosom (terbukti Fase 1) — CSV saja, tanpa impor; klien mencentang
  baris lalu Simpan ke database.
- instagram: `instagram-cli account-search` (akun PUBLIK, bukan pengikut
  sendiri) + `user-profile` per akun; telepon/email hanya bila tertulis
  di bio/tautan (wa.me langsung, wa.link diikuti redirect-nya).
- threads: `threads-cli search` (postingan publik) -> penulis unik ->
  `user-profile` per penulis.
- facebook / tiktok / grup WA / grup Telegram: TIDAK ada formulir —
  spike: FB hanya lingkaran sendiri, TikTok hanya profil (bukan cari),
  grup WA/Telegram belum ada tool-nya. X belum terverifikasi + diblokir
  dari VM; LinkedIn dicoret (ToS §8.2 + hiQ) — keduanya tidak tampil.

Pencarian sosial memakai akun konektor Patria sendiri (@patriabicara IG,
@ini.patria Threads) — read-only, volume kecil (maks 10 akun per job),
risiko rate-limit akun dicatat di status.md (spike §10).

Fase 4 (B-1): di samping job berkas G2 di atas, modul ini juga menjadi
lapisan job DATABASE (`scrape_jobs`, sql/007_fase4.sql) — job yang dipesan
lewat MCP/Studio baru, dengan status antre/berjalan/jeda/selesai/gagal/
dibatalkan, metering (B-4), dan simpan hasil kanonis (B-2). Job berkas G2
tetap jalan apa adanya (kompatibilitas test_g2.py + UI lama); UI baru
memakai job DB. Sumber DB: maps, instagram, threads, tiktok (profil
publik dari daftar username — TikTok TIDAK punya pencarian kata kunci
tanpa login, jadi ia pengaya/discovery dari username yang sudah dikenal,
bukan penemu seperti Maps/IG/Threads).

Fase 4 (B-5, V5 diputuskan 4 Des 2026): job DB scrape membawa
`akun_operator_id` — rotasi otomatis per channel (instagram, threads)
lewat `pilih_akun_scrape`, lewati akun yang cap scrape hariannya tercapai
atau berstatus putus/terbatas; maps + tiktok tidak butuh sesi -> NULL.
Pemakaian scrape hari ini dihitung dari baris `hasil` job hari ini.
Registri `akun_operator` dipakai bersama channels.py (sisi kirim).

Stdlib saja. Semua waktu WIB (R6).
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.request
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))

import crm_db as db  # noqa: E402
import scrape as scrape_mod  # noqa: E402

WIB = ZoneInfo("Asia/Jakarta")
BASE = Path(__file__).resolve().parent
JOB_DIR = BASE / "data" / "scrape-jobs"
MAKS_BARIS = 50
MAKS_AKUN_SOSIAL = 10
TIMEOUT_CLI_DETIK = 120

# Akun konektor (dari `instagram-cli accounts` / `threads-cli accounts`,
# 4 Des 2026) — dipakai read-only untuk pencarian publik.
IG_ACCOUNT_ID = "17841449870290995"   # @patriabicara
THREADS_ACCOUNT_ID = "17841467166843875"  # @ini.patria

_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_WA_ME_RE = re.compile(r"wa\.me/(\d{10,15})")
_PHONE_PARAM_RE = re.compile(r"[?&]phone=(\d{10,15})")


def _tulis(job_id: str, data: dict) -> None:
    JOB_DIR.mkdir(parents=True, exist_ok=True)
    (JOB_DIR / f"{job_id}.json").write_text(
        json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def baca_job(job_id: str) -> dict | None:
    p = JOB_DIR / f"{job_id}.json"
    if not p.exists():
        return None
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return None


def daftar_job(batas: int = 10) -> list[dict]:
    JOB_DIR.mkdir(parents=True, exist_ok=True)
    jobs = []
    for p in sorted(JOB_DIR.glob("*.json"), reverse=True)[:batas]:
        try:
            jobs.append(json.loads(p.read_text(encoding="utf-8")))
        except Exception:
            continue
    return jobs


def mulai_job(sumber: str, params: dict) -> str:
    """Buat job + luncurkan worker sebagai proses latar. Return job_id."""
    if sumber not in ("maps", "instagram", "threads"):
        raise ValueError(f"sumber tidak dikenal / belum tersedia: {sumber}")
    job_id = datetime.now(WIB).strftime("%Y%m%d-%H%M%S") + "-" + sumber
    job = {"id": job_id, "sumber": sumber, "params": params,
           "status": "berjalan", "dimulai": datetime.now(WIB).isoformat(),
           "selesai": None, "pid": None, "baris": [], "error": None,
           "disimpan": None}
    _tulis(job_id, job)
    proc = subprocess.Popen(
        [sys.executable, str(BASE / "scrape_jobs.py"), "jalan", job_id],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        start_new_session=True,
        env=dict(os.environ, CRM_DB_NAME=db.db_name()))
    job["pid"] = proc.pid
    _tulis(job_id, job)
    return job_id


def berhenti_job(job_id: str) -> dict:
    """Kill switch job cari lead: matikan proses worker + tandai dibatalkan."""
    job = baca_job(job_id)
    if job is None:
        raise ValueError(f"job tidak ditemukan: {job_id}")
    if job["status"] == "berjalan" and job.get("pid"):
        try:
            os.kill(job["pid"], 15)
        except OSError:
            pass
    job["status"] = "dibatalkan"
    job["selesai"] = datetime.now(WIB).isoformat()
    _tulis(job_id, job)
    return job


# ---------------- ekstraksi kontak dari profil sosial ----------------

def _selesaikan_wa_link(url: str) -> str | None:
    """Ikuti redirect wa.link -> tautan akhir; nomor bisa ada di path
    wa.me/<nomor> atau di query api.whatsapp.com/send?phone=<nomor>.
    Pakai GET (HEAD tidak diikuti redirect-nya oleh wa.link).
    Return nomor atau None."""
    try:
        req = urllib.request.Request(url, method="GET",
                                     headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=10) as r:
            akhir = r.geturl()
    except Exception:
        return None
    m = _WA_ME_RE.search(akhir or "") or _PHONE_PARAM_RE.search(akhir or "")
    return m.group(1) if m else None


def ekstrak_kontak(teks: str | None, urls: list[str]) -> dict:
    """Email + nomor WA dari bio/teks + daftar tautan. Return {email, telepon}."""
    email = None
    m = _EMAIL_RE.search(teks or "")
    if m:
        email = m.group(0)
    telepon = None
    for u in urls or []:
        m = _WA_ME_RE.search(u or "")
        if m:
            telepon = db.norm_phone(m.group(1))
            if telepon:
                break
    if not telepon:
        # wa.link: ikuti redirect (maks 2 tautan per profil, hemat waktu).
        dicoba = 0
        for u in urls or []:
            if "wa.link" in (u or "") and dicoba < 2:
                dicoba += 1
                telepon = db.norm_phone(_selesaikan_wa_link(u) or "")
                if telepon:
                    break
    return {"email": email, "telepon": telepon}


def _profil_ke_baris(profil: dict, sumber: str, kota: str | None) -> dict:
    """Satu profil IG/Threads/TikTok -> baris staging kanonis (B-2).

    Memakai scrape.normalisasi_lead supaya bentuknya sama seperti Maps;
    kontak (email/telepon WA) diekstrak dari bio + tautan seperti G2."""
    bio = profil.get("bio") or ""
    urls = []
    if profil.get("website"):
        urls.append(profil["website"])
    for tautan in profil.get("bio_links") or []:
        if isinstance(tautan, dict) and tautan.get("url"):
            urls.append(tautan["url"])
    kontak = ekstrak_kontak(bio + "\n" + " ".join(urls), urls)
    baris = scrape_mod.normalisasi_lead({
        "name": (profil.get("name") or profil.get("full_name")
                 or profil.get("username")),
        "username": profil.get("username"),
        "bio": bio,
        "bio_links": [{"url": u} for u in urls[1:]],
        "website": urls[0] if urls else None,
        "follower_count": profil.get("follower_count")
                          or profil.get("pengikut"),
        "kota": kota,
    }, sumber=sumber, mode="pencarian-publik")
    baris["email"] = kontak["email"] or baris.get("email")
    baris["telepon"] = kontak["telepon"]
    return baris


# ---------------- pengumpul per sumber ----------------

def _jalan_cli(argv: list[str]) -> dict:
    r = subprocess.run(argv, text=True, capture_output=True,
                       timeout=TIMEOUT_CLI_DETIK)
    if r.returncode != 0:
        raise SystemExit(f"perintah gagal (exit {r.returncode}): "
                         f"{(r.stderr or r.stdout or '')[-300:]}")
    try:
        return json.loads(r.stdout)
    except Exception:
        raise SystemExit("keluaran CLI bukan JSON: "
                         f"{(r.stdout or '')[:300]}")


def _kumpul_instagram(keyword: str, kota: str | None,
                      jumlah: int, cek=None, kemajuan=None,
                      account_id: str | None = None) -> list[dict]:
    """Cari akun IG publik. account_id = id eksternal akun operator yang
    dipilih rotasi (B-5); None = akun default IG_ACCOUNT_ID."""
    akun_cli = account_id or IG_ACCOUNT_ID
    data = _jalan_cli(["instagram-cli", "account-search",
                       "--account-id", akun_cli,
                       "--query", keyword, "--count", str(jumlah)])
    users = data.get("users") or []
    baris = []
    for u in users[:MAKS_AKUN_SOSIAL]:
        if cek:
            cek()
        username = u.get("username")
        if not username:
            continue
        try:
            prof = _jalan_cli(["instagram-cli", "user-profile",
                               "--account-id", akun_cli,
                               "--username", username])
            daftar = prof.get("profiles") or []
            profil = daftar[0] if daftar else {}
        except SystemExit:
            profil = {"username": username,
                      "name": u.get("full_name") or username}
        profil.setdefault("username", username)
        baris.append(_profil_ke_baris(profil, "instagram", kota))
        if kemajuan:
            kemajuan(len(baris))
    return baris


def _kumpul_threads(keyword: str, kota: str | None,
                    jumlah: int, cek=None, kemajuan=None,
                    account_id: str | None = None) -> list[dict]:
    """Cari penulis Threads publik. account_id = id eksternal akun operator
    yang dipilih rotasi (B-5); None = akun default THREADS_ACCOUNT_ID."""
    akun_cli = account_id or THREADS_ACCOUNT_ID
    data = _jalan_cli(["threads-cli", "search",
                       "--account-id", akun_cli,
                       "--query", keyword, "--first", str(jumlah)])
    edges = (data.get("data") or {}).get("searchResults", {}).get("edges") or []
    penulis: dict[str, str] = {}
    for e in edges:
        for item in ((((e.get("node") or {}).get("thread") or {})
                      .get("thread_items")) or []):
            user = ((item.get("post") or {}).get("user")) or {}
            uname = user.get("username")
            if uname and uname not in penulis:
                penulis[uname] = user.get("full_name") or uname
    baris = []
    for uname, nama in list(penulis.items())[:MAKS_AKUN_SOSIAL]:
        if cek:
            cek()
        try:
            prof = _jalan_cli(["threads-cli", "user-profile",
                               "--account-id", akun_cli,
                               "--username", uname])
            daftar = prof.get("profiles") or prof.get("users") or []
            profil = daftar[0] if daftar else {}
        except SystemExit:
            profil = {}
        profil.setdefault("username", uname)
        profil.setdefault("name", nama)
        baris.append(_profil_ke_baris(profil, "threads", kota))
        if kemajuan:
            kemajuan(len(baris))
    return baris


# ---------------- S-Sosial-3: TikTok web publik (Fase 4) ----------------
# Profil publik dibaca lewat web tanpa login (terbukti spike §9.1 + uji
# live 4 Des 2026: tiktok.com/@gojekindonesia -> 200, bio + bio_link +
# stats lengkap). TIDAK ada pencarian kata kunci tanpa login — sumber ini
# menerima DAFTAR username (dari IG/Threads/pencarian web), bukan kata
# kunci. TikTokApi butuh cookie ms_token + Playwright + proxy — cookie
# itu tidak tersedia tanpa akun Patria, jadi jalur ini (web publik
# read-only) adalah yang dibangun; bila TikTok mengubah markup/anti-bot,
# kolektor ini gagal dengan galat jelas, bukan diam-diam.

_TIKTOK_UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
              "AppleWebKit/537.36 (KHTML, like Gecko) "
              "Chrome/120.0.0.0 Safari/537.36")


def parse_profil_tiktok(html: str) -> dict | None:
    """Parse halaman profil TikTok publik -> dict profil (murni, teruji).

    Sumber: <script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"> JSON
    (webapp.user-detail -> userInfo -> user/stats). Return None bila
    struktur tidak ditemukan (halaman berubah / anti-bot)."""
    m = re.search(
        r'<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"'
        r' type="application/json">(.*?)</script>', html or "", re.S)
    if not m:
        return None
    try:
        data = json.loads(m.group(1))
        info = ((data.get("__DEFAULT_SCOPE__") or {})
                .get("webapp.user-detail") or {}).get("userInfo") or {}
        user = info.get("user") or {}
        stats = info.get("stats") or {}
    except (ValueError, AttributeError):
        return None
    if not user.get("uniqueId"):
        return None
    bio_link = user.get("bioLink") or {}
    return {
        "username": user.get("uniqueId"),
        "name": user.get("nickname") or user.get("uniqueId"),
        "bio": user.get("signature") or "",
        "website": (bio_link.get("link") if isinstance(bio_link, dict)
                    else None),
        "bio_links": ([{"url": bio_link["link"]}]
                      if isinstance(bio_link, dict) and bio_link.get("link")
                      else []),
        "follower_count": stats.get("followerCount"),
        "verified": bool(user.get("verified")),
        "private": bool(user.get("privateAccount")),
    }


def _kumpul_tiktok(usernames: list[str], kota: str | None,
                   cek=None, kemajuan=None) -> list[dict]:
    """Profil TikTok publik per username (maks 10, jeda 2 detik antar
    profil — anti-bot TikTok agresif; tanpa login, read-only)."""
    import time as _time
    baris = []
    for uname in [u.strip().lstrip("@") for u in usernames or []
                  if u and u.strip()][:MAKS_AKUN_SOSIAL]:
        if cek:
            cek()
        url = f"https://www.tiktok.com/@{uname}"
        try:
            req = urllib.request.Request(url, headers={"User-Agent": _TIKTOK_UA})
            with urllib.request.urlopen(req, timeout=15) as r:
                html = r.read().decode("utf-8", errors="replace")
        except Exception as e:
            raise SystemExit(f"TikTok @{uname} tidak bisa dibaca: {e}")
        profil = parse_profil_tiktok(html)
        if profil is None:
            raise SystemExit(
                f"TikTok @{uname}: struktur halaman tidak dikenali "
                "(TikTok mengubah markup / anti-bot) — profil dilewati, "
                "bukan dikarang")
        if profil.get("private"):
            continue
        baris.append(_profil_ke_baris(profil, "tiktok", kota))
        if kemajuan:
            kemajuan(len(baris))
        _time.sleep(2)
    return baris


def _kumpul_maps(keyword: str, kota: str, jumlah: int, cek=None,
                 kemajuan=None) -> list[dict]:
    # depth 10 ≈ puluhan hasil; jumlah membatasi baris yang ditampilkan.
    if cek:
        cek()
    hasil = scrape_mod.scrape_maps_csv(keyword, kota, depth=10)
    baris = scrape_mod.baca_hasil_maps_csv(hasil["csv"])
    for b in baris:
        # CSV gosom sering kosong di kolom area — kota dicari yang dipakai.
        if not b.get("kota"):
            b["kota"] = kota
    if kemajuan:
        kemajuan(len(baris[:jumlah]))
    return baris[:jumlah]


_KUMPUL = {"maps": _kumpul_maps, "instagram": _kumpul_instagram,
           "threads": _kumpul_threads}


def jalan_worker(job_id: str) -> int:
    """Worker latar: kumpulkan hasil, tulis ke berkas job. Return exit code."""
    job = baca_job(job_id)
    if job is None:
        return 2
    try:
        params = job.get("params") or {}
        kumpul = _KUMPUL[job["sumber"]]
        baris = kumpul(params.get("keyword", ""),
                       params.get("kota") or None,
                       int(params.get("jumlah") or 10))
        job["baris"] = baris[:MAKS_BARIS]
        job["status"] = "selesai"
    except SystemExit as e:
        job["status"] = "gagal"
        job["error"] = str(e)
    except Exception as e:  # noqa: BLE001 — galat tampil di UI, bukan crash
        job["status"] = "gagal"
        job["error"] = f"{type(e).__name__}: {e}"
    job["selesai"] = datetime.now(WIB).isoformat()
    _tulis(job_id, job)
    return 0


# ---------------- simpan hasil ke database ----------------

def simpan_hasil(job_id: str, indeks_terpilih: list[int]) -> dict:
    """Simpan baris staging yang dicentang ke `leads` (via impor CSV fleksibel).

    Baris tanpa telepon dilewati (dicatat). Return hasil impor
    {baru, ganda, tanpa_telepon, total_baris, errors, sumber} + job ditandai."""
    job = baca_job(job_id)
    if job is None:
        raise ValueError(f"job tidak ditemukan: {job_id}")
    if job["status"] != "selesai":
        raise ValueError(f"job belum selesai (status: {job['status']})")
    baris = job.get("baris") or []
    pilih = [baris[i] for i in sorted(set(indeks_terpilih))
             if 0 <= i < len(baris)]
    if not pilih:
        raise ValueError("tidak ada baris yang dipilih")
    sumber = job["sumber"]
    with tempfile.NamedTemporaryFile("w", suffix=".csv", delete=False,
                                    newline="", encoding="utf-8") as tf:
        import csv as _csv
        w = _csv.writer(tf)
        w.writerow(["nama", "telepon", "email", "website", "kota", "alamat",
                    "kategori", "rating", "jumlah_ulasan", "latitude",
                    "longitude", "minat"])
        for b in pilih:
            w.writerow([b.get("nama") or "", b.get("telepon") or "",
                        b.get("email") or "", b.get("website") or "",
                        b.get("kota") or "", b.get("alamat") or "",
                        b.get("kategori") or "",
                        b.get("rating") if b.get("rating") is not None else "",
                        b.get("jumlah_ulasan") or "",
                        b.get("latitude") if b.get("latitude") is not None else "",
                        b.get("longitude") if b.get("longitude") is not None else "",
                        ("@" + b["handle"]) if b.get("handle") else ""])
        path_csv = tf.name
    try:
        hasil = scrape_mod.impor_csv_fleksibel(Path(path_csv), sumber=sumber)
    finally:
        Path(path_csv).unlink(missing_ok=True)
    job["disimpan"] = {"baru": hasil["baru"], "ganda": hasil["ganda"],
                       "tanpa_telepon": hasil["tanpa_telepon"],
                       "waktu": datetime.now(WIB).isoformat()}
    _tulis(job_id, job)
    return hasil


# ================= Fase 4 B-1: job DATABASE (tabel scrape_jobs) =================
# Job yang dipesan lewat MCP/Studio baru. Status: antre/berjalan/jeda/
# selesai/gagal/dibatalkan. Runner = satu proses latar per job (PID
# tercatat, pola runner campaign). Jeda: worker memeriksa status sebelum
# tiap profil (IG/Threads/TikTok) dan sebelum/sesudah gosom (Maps —
# gosom satu subprocess, tidak bisa dijeda di tengah jalan).

SUMBER_DB = ("maps", "instagram", "threads", "tiktok")


class _Dibatalkan(Exception):
    pass


def _jsonb_sql(obj) -> str:
    return db.esc(json.dumps(obj, ensure_ascii=False)) + "::jsonb"


# ================= Fase 4 B-5: rotasi akun operator, sisi scrape =================
# V5 DIPUTUSKAN 4 Des 2026 ~13:38 WIB: scrape memakai akun operator.
# Registri `akun_operator` (sql/006 + 008) dipakai BERSAMA channels.py
# (sisi kirim), supaya satu akun tidak dipakai ganda tanpa sadar.
# - maps (gosom) + tiktok (web publik): TIDAK butuh sesi akun -> NULL.
# - instagram / threads (CLI butuh --account-id): rotasi per channel,
#   lewati akun yang cap hariannya tercapai atau sedang warm-up/terbatas.

SUMBER_CHANNEL = {"instagram": "instagram", "threads": "threads"}


def pemakaian_scrape_hari_ini(akun_id: str, beban_tambahan: int = 0) -> int:
    """Profil yang dikumpulkan hari ini (WIB) oleh satu akun operator.

    Dihitung dari scrape_jobs yang dibuat hari ini dengan akun itu:
    jumlah baris `hasil` (job selesai). Job yang masih berjalan belum
    menulis hasil, jadi `beban_tambahan` menutup pemakaian dalam putaran
    ini (pola channels.pilih_akun)."""
    hari_ini = datetime.now(WIB).date().isoformat()
    try:
        total = db.query_scalar(
            "SELECT COALESCE(SUM(CASE WHEN jsonb_typeof(hasil) = 'array' "
            "THEN jsonb_array_length(hasil) ELSE 0 END), 0) FROM scrape_jobs "
            "WHERE akun_operator_id = %s AND dibuat >= "
            "(date %s::timestamp AT TIME ZONE 'Asia/Jakarta')"
            % (db.esc(akun_id), db.esc(hari_ini)))
    except SystemExit:
        return int(beban_tambahan)
    return int(total or 0) + int(beban_tambahan)


def cap_scrape_akun(akun_id: str) -> dict:
    """Return {boleh, alasan, terpakai, cap, hari_ke} untuk scrape satu akun.

    Cap = jadwal warm-up caps.py (5/10/20/50 s.d. hari ke-30, lalu
    cap_maks) atas `mulai` + `cap_maks` akun; pemakaian = profil yang
    dikumpulkan hari ini (B-5). Status putus/terbatas -> tidak boleh."""
    import caps as caps_mod  # noqa: PLC0415 — impor lokal seperti channels.py
    try:
        row = db.query_one(
            "SELECT * FROM akun_operator WHERE id = %s" % db.esc(akun_id))
    except SystemExit:
        row = None
    if row is None:
        return {"boleh": False, "alasan": f"akun {akun_id} tidak dikenal",
                "terpakai": 0, "cap": 0, "hari_ke": None}
    if row.get("status") in ("putus", "terbatas"):
        return {"boleh": False,
                "alasan": (f"akun {row.get('handle')} berstatus "
                           f"{row.get('status')} — tidak bisa dipakai scrape"),
                "terpakai": pemakaian_scrape_hari_ini(akun_id),
                "cap": 0, "hari_ke": None}
    mulai = row.get("mulai")
    if isinstance(mulai, str):
        from datetime import date as _date
        mulai = _date.fromisoformat(mulai[:10])
    hari_ke = (datetime.now(WIB).date() - mulai).days + 1
    cap = caps_mod.cap_warmup(hari_ke, int(row["cap_maks"]))
    terpakai = pemakaian_scrape_hari_ini(akun_id)
    if terpakai >= cap:
        return {"boleh": False,
                "alasan": (f"cap scrape akun {row.get('handle')} tercapai "
                           f"({terpakai}/{cap} profil hari ini)"),
                "terpakai": terpakai, "cap": cap, "hari_ke": hari_ke}
    return {"boleh": True, "alasan": "", "terpakai": terpakai,
            "cap": cap, "hari_ke": hari_ke}


def pilih_akun_scrape(channel: str,
                      beban_tambahan: dict | None = None) -> dict | None:
    """Pilih SATU akun operator untuk scrape di channel ini (round-robin).

    Aturan (cermin channels.pilih_akun, sisi kirim): hanya status
    aktif/warm-up; lewati akun yang cap scrape hariannya tercapai atau
    berstatus putus/terbatas; pilih yang pemakaian scrape hari ini paling
    sedikit; seri dimenangkan akun default. `beban_tambahan` = {akun_id: n}
    profil dalam putaran ini yang belum tercatat di DB. Return None bila
    tidak ada akun yang bisa dipakai."""
    beban_tambahan = beban_tambahan or {}
    try:
        akun_list = db.query(
            "SELECT * FROM akun_operator WHERE channel = %s "
            "ORDER BY default_akun DESC, dibuat" % db.esc(channel))
    except SystemExit:
        return None
    kandidat = []
    for akun in akun_list:
        if akun.get("status") not in ("aktif", "warm-up"):
            continue
        info = cap_scrape_akun(akun["id"])
        if not info["boleh"]:
            continue
        terpakai = info["terpakai"] + int(beban_tambahan.get(akun["id"], 0))
        kandidat.append((terpakai, 0 if akun.get("default_akun") else 1,
                         akun))
    if not kandidat:
        return None
    kandidat.sort(key=lambda t: (t[0], t[1]))
    return kandidat[0][2]


def _cari_akun(akun_operator: str) -> dict | None:
    """Cari akun operator dari id UUID, handle ('@patriabicara'), atau
    'channel:handle' ('instagram:@patriabicara'). Return None bila tidak
    ketemu / DB lama tanpa migrasi 006."""
    akun_operator = (akun_operator or "").strip()
    if not akun_operator:
        return None
    # Hanya tanya by-id bila string itu UUID valid — id bertipe UUID dan
    # Postgres menolak sintaks UUID yang salah (bukan hasil kosong).
    import uuid as _uuid  # noqa: PLC0415
    try:
        _uuid.UUID(akun_operator)
        is_uuid = True
    except ValueError:
        is_uuid = False
    try:
        if is_uuid:
            row = db.query_one(
                "SELECT * FROM akun_operator WHERE id = %s"
                % db.esc(akun_operator))
            if row:
                return row
        if ":" in akun_operator:
            channel, handle = akun_operator.split(":", 1)
            return db.query_one(
                "SELECT * FROM akun_operator WHERE channel = %s "
                "AND handle = %s"
                % (db.esc(channel.strip()), db.esc(handle.strip())))
        return db.query_one(
            "SELECT * FROM akun_operator WHERE handle = %s "
            "ORDER BY dibuat LIMIT 1" % db.esc(akun_operator))
    except SystemExit:
        return None


def selesaikan_akun_job(sumber: str, akun_operator=None) -> str | None:
    """Tentukan akun_operator_id untuk satu job scrape.

    - Eksplisit (id UUID / handle / 'channel:handle'): dipakai bila ada,
      status aktif/warm-up, dan cap hari ini belum tercapai — selain itu
      ValueError yang jelas.
    - None: rotasi otomatis untuk sumber yang butuh sesi (instagram,
      threads); maps + tiktok tidak butuh sesi -> None.
    - Bila sumber butuh sesi tapi tidak ada akun yang bisa dipakai ->
      ValueError (job tidak dipesan diam-diam tanpa akun, V5)."""
    if akun_operator:
        row = _cari_akun(str(akun_operator))
        if row is None:
            raise ValueError(
                f"akun operator tidak ditemukan: {akun_operator}")
        info = cap_scrape_akun(row["id"])
        if not info["boleh"]:
            raise ValueError(
                f"akun operator {row.get('handle')} tidak bisa dipakai: "
                f"{info['alasan']}")
        return row["id"]
    channel = SUMBER_CHANNEL.get(sumber)
    if channel is None:
        return None
    akun = pilih_akun_scrape(channel)
    if akun is None:
        raise ValueError(
            f"tidak ada akun operator {channel} yang bisa dipakai scrape "
            "(semua di cap / warm-up / putus — tautkan akun di Pengaturan)")
    return akun["id"]


def info_akun_job(job: dict) -> dict | None:
    """Info akun operator satu job (untuk scrape_status): {id, channel,
    handle, nama_tampilan, status} atau None bila job tanpa akun."""
    akun_id = (job or {}).get("akun_operator_id")
    if not akun_id:
        return None
    try:
        row = db.query_one(
            "SELECT id, channel, handle, nama_tampilan, status "
            "FROM akun_operator WHERE id = %s" % db.esc(akun_id))
    except SystemExit:
        return None
    return row


def _id_eksternal_job(job: dict) -> str | None:
    """id_eksternal akun operator satu job (untuk --account-id CLI).
    None bila job tanpa akun / akun tanpa id eksternal (dipakai default)."""
    akun_id = (job or {}).get("akun_operator_id")
    if not akun_id:
        return None
    try:
        row = db.query_one(
            "SELECT id_eksternal FROM akun_operator WHERE id = %s"
            % db.esc(akun_id))
    except SystemExit:
        return None
    return (row or {}).get("id_eksternal")


def buat_job_db(sumber: str, parameter: dict, job_jenis: str = "scrape",
                mode: str | None = None,
                akun_operator_id: str | None = None) -> str:
    """Pesan job DB (langsung kembali; worker diluncurkan latar).

    B-5 (V5 diputuskan 4 Des 2026): job scrape membawa akun operator —
    eksplisit (id/handle) atau rotasi otomatis per channel (instagram,
    threads); maps + tiktok tidak butuh sesi -> NULL. Enrichment bekerja
    pada lead yang sudah ada -> tanpa akun."""
    if job_jenis not in ("scrape", "enrichment"):
        raise ValueError(f"job_jenis tidak dikenal: {job_jenis}")
    if job_jenis == "scrape" and sumber not in SUMBER_DB:
        raise ValueError(f"sumber tidak dikenal / belum tersedia: {sumber}")
    if mode is None:
        mode = ("keyword" if sumber == "maps" else "pencarian-publik"
                if sumber in ("instagram", "threads") else "profil"
                if sumber == "tiktok" else None)
    # B-5: tentukan akun operator sebelum INSERT (enrichment: tanpa akun).
    akun_id = None
    if job_jenis == "scrape":
        akun_id = selesaikan_akun_job(sumber, akun_operator_id)
    job_id = db.insert_returning_id(
        "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, "
        "status, akun_operator_id) VALUES (%s, %s, %s, %s, 'antre', %s) "
        "RETURNING id"
        % (db.esc(job_jenis), db.esc(sumber), db.esc(mode),
           _jsonb_sql(parameter),
           db.esc(akun_id) if akun_id else "NULL"))
    proc = subprocess.Popen(
        [sys.executable, str(BASE / "scrape_jobs.py"), "jalan-db", job_id],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        start_new_session=True,
        env=dict(os.environ, CRM_DB_NAME=db.db_name()))
    db.exec_sql("UPDATE scrape_jobs SET pid = %d WHERE id = %s"
                % (proc.pid, db.esc(job_id)))
    return job_id


def baca_job_db(job_id: str) -> dict | None:
    try:
        return db.query_one(
            "SELECT * FROM scrape_jobs WHERE id = %s" % db.esc(job_id))
    except SystemExit:
        return None  # DB lama tanpa migrasi 007


def daftar_job_db(batas: int = 10, job_jenis: str | None = None) -> list[dict]:
    where = ""
    if job_jenis:
        where = " WHERE job_jenis = %s" % db.esc(job_jenis)
    try:
        return db.query(
            "SELECT * FROM scrape_jobs" + where +
            f" ORDER BY dibuat DESC LIMIT {int(batas)}")
    except SystemExit:
        return []


def _status_db(job_id: str) -> str | None:
    row = baca_job_db(job_id)
    return (row or {}).get("status")


def _update_job_db(job_id: str, **fields) -> None:
    """Update kolom job DB. Nilai dict/list -> JSONB; None -> NULL."""
    if not fields:
        return
    bagian = []
    for k, v in fields.items():
        if isinstance(v, (dict, list)):
            bagian.append(f"{k} = {_jsonb_sql(v)}")
        elif v is None:
            bagian.append(f"{k} = NULL")
        elif isinstance(v, (int, float)):
            bagian.append(f"{k} = {v}")
        else:
            bagian.append(f"{k} = {db.esc(str(v))}")
    db.exec_sql("UPDATE scrape_jobs SET " + ", ".join(bagian) +
                " WHERE id = %s" % db.esc(job_id))


def _update_progres_db(job_id: str, **kw) -> None:
    """Gabung kunci baru ke progres job (tanpa menimpa kunci lain)."""
    job = baca_job_db(job_id) or {}
    progres = dict(job.get("progres") or {})
    progres.update(kw)
    _update_job_db(job_id, progres=progres)


def _tunggu_jeda_db(job_id: str) -> None:
    """Blokir selama job berstatus jeda; lempar _Dibatalkan bila dibatalkan.

    Dipanggil sebelum tiap profil (cek jeda/batal). Tidur 2 detik per
    putaran supaya polling DB tidak membebani Postgres."""
    import time as _time
    while True:
        st = _status_db(job_id)
        if st == "dibatalkan":
            raise _Dibatalkan("job dibatalkan")
        if st == "jeda":
            _time.sleep(2)
            continue
        if st in ("gagal", "selesai"):
            raise SystemExit(f"job sudah {st}")
        return


def jeda_job_db(job_id: str) -> dict:
    job = baca_job_db(job_id)
    if job is None:
        raise ValueError(f"job tidak ditemukan: {job_id}")
    if job["status"] not in ("berjalan", "antre"):
        raise ValueError(f"job {job['status']} tidak bisa dijeda")
    _update_job_db(job_id, status="jeda")
    return baca_job_db(job_id) or job


def lanjut_job_db(job_id: str) -> dict:
    job = baca_job_db(job_id)
    if job is None:
        raise ValueError(f"job tidak ditemukan: {job_id}")
    if job["status"] != "jeda":
        raise ValueError(f"job {job['status']} tidak sedang jeda")
    _update_job_db(job_id, status="berjalan")
    return baca_job_db(job_id) or job


def batalkan_job_db(job_id: str) -> dict:
    """Batalkan job DB: matikan worker bila hidup + tandai dibatalkan."""
    job = baca_job_db(job_id)
    if job is None:
        raise ValueError(f"job tidak ditemukan: {job_id}")
    if job.get("pid"):
        try:
            os.kill(int(job["pid"]), 15)
        except (OSError, ValueError):
            pass
    _update_job_db(job_id, status="dibatalkan",
                   selesai=datetime.now(WIB).isoformat())
    return baca_job_db(job_id) or job


def scrape_validate_db(job_id: str) -> dict:
    """Validasi hasil job DB: dedup + field wajib + laporan mutu (B-1).

    Return {total, valid, ganda, tanpa_telepon, tanpa_nama} + disimpan
    ke progres['validasi']."""
    job = baca_job_db(job_id)
    if job is None:
        raise ValueError(f"job tidak ditemukan: {job_id}")
    baris = job.get("hasil") or []
    lihat: set[str] = set()
    ganda = tanpa_tel = tanpa_nama = 0
    for b in baris:
        if not b.get("telepon"):
            tanpa_tel += 1
        elif b["telepon"] in lihat:
            ganda += 1
        else:
            lihat.add(b["telepon"])
        if not (b.get("nama") or "").strip() or b.get("nama") == "Tanpa nama":
            tanpa_nama += 1
    hasil = {"total": len(baris),
             "valid": len(baris) - ganda - tanpa_tel,
             "ganda": ganda, "tanpa_telepon": tanpa_tel,
             "tanpa_nama": tanpa_nama}
    _update_progres_db(job_id, validasi=hasil)
    return hasil


def simpan_hasil_db(job_id: str, indeks_terpilih: list[int]) -> dict:
    """Simpan baris hasil job DB yang dicentang ke `leads` (B-2).

    Memakai simpan_lead_kanonis (kolom handle/bio/pengikut ikut tersimpan).
    Return {baru, ganda, tanpa_telepon, total_baris, sumber}."""
    job = baca_job_db(job_id)
    if job is None:
        raise ValueError(f"job tidak ditemukan: {job_id}")
    if job["status"] != "selesai":
        raise ValueError(f"job belum selesai (status: {job['status']})")
    baris = job.get("hasil") or []
    pilih = [baris[i] for i in sorted(set(indeks_terpilih))
             if 0 <= i < len(baris)]
    if not pilih:
        raise ValueError("tidak ada baris yang dipilih")
    hasil: dict = {"baru": 0, "ganda": 0, "tanpa_telepon": 0,
                   "total_baris": len(pilih), "sumber": job["sumber"]}
    for b in pilih:
        hasil[scrape_mod.simpan_lead_kanonis(b)] += 1
    _update_progres_db(
        job_id, disimpan={"baru": hasil["baru"], "ganda": hasil["ganda"],
                          "tanpa_telepon": hasil["tanpa_telepon"],
                          "waktu": datetime.now(WIB).isoformat()})
    return hasil


def jalan_worker_db(job_id: str) -> int:
    """Worker latar job DB: kumpulkan hasil, metering, tulis ke DB."""
    job = baca_job_db(job_id)
    if job is None:
        return 2
    if job["status"] == "dibatalkan":
        return 0
    _update_job_db(job_id, status="berjalan",
                   mulai=datetime.now(WIB).isoformat(), pid=os.getpid())
    try:
        params = job.get("parameter") or {}
        if job.get("job_jenis") == "enrichment":
            import enrich as enrich_mod  # noqa: PLC0415 — lazy, hindari siklus
            diterapkan = enrich_mod.jalankan_enrichment_job(
                job_id, params,
                kemajuan=lambda n, total: _update_progres_db(
                    job_id, terkumpul=n, target=total))
            _update_job_db(job_id, status="selesai",
                           selesai=datetime.now(WIB).isoformat(),
                           pemakaian_terukur=diterapkan)
            _update_progres_db(job_id, diterapkan=diterapkan)
            return 0
        cek = lambda: _tunggu_jeda_db(job_id)  # noqa: E731
        kemajuan = lambda n: _update_progres_db(  # noqa: E731
            job_id, terkumpul=n,
            target=int(params.get("jumlah") or 10))
        sumber = job["sumber"]
        # Seam uji (bukan perilaku produksi): bila env
        # SCRAPE_JOBS_STUB_ROWS menunjuk berkas JSON berisi baris kanonis,
        # worker memakai baris itu tanpa memanggil kolektor (gosom/CLI).
        # SCRAPE_JOBS_STUB_DELAY (detik) menunda worker sambil memeriksa
        # jeda/batal tiap detik — dipakai uji jeda/lanjut/batal.
        stub_path = os.environ.get("SCRAPE_JOBS_STUB_ROWS")
        if stub_path and Path(stub_path).exists():
            import time as _time
            baris = json.loads(Path(stub_path).read_text(encoding="utf-8"))
            habis = _time.time() + float(
                os.environ.get("SCRAPE_JOBS_STUB_DELAY") or 0)
            while _time.time() < habis:
                _tunggu_jeda_db(job_id)
                _time.sleep(1)
            _tunggu_jeda_db(job_id)
        elif sumber == "tiktok":
            baris = _kumpul_tiktok(params.get("usernames") or [],
                                   params.get("kota") or None,
                                   cek=cek, kemajuan=kemajuan)
        else:
            kumpul = _KUMPUL[sumber]
            _tunggu_jeda_db(job_id)
            # B-5: kolektor memakai id eksternal akun operator job ini
            # (None = default konektor, perilaku lama).
            akun_cli = _id_eksternal_job(job)
            kwargs = ({"account_id": akun_cli}
                      if sumber in ("instagram", "threads") else {})
            baris = kumpul(params.get("keyword", ""),
                           params.get("kota") or None,
                           int(params.get("jumlah") or 10),
                           cek=cek, kemajuan=kemajuan, **kwargs)
            _tunggu_jeda_db(job_id)
        metering = scrape_mod.hitung_metering(baris, sumber)
        _update_job_db(job_id, status="selesai",
                       selesai=datetime.now(WIB).isoformat(),
                       hasil=baris,
                       pemakaian_terukur=metering["pemakaian_terukur"],
                       biaya_usd=metering["biaya_usd"],
                       biaya_per_kontak=metering["biaya_per_kontak"])
        _update_progres_db(job_id, terkumpul=len(baris),
                           target=int(params.get("jumlah") or 10),
                           metering=metering)
    except _Dibatalkan:
        # Status sudah 'dibatalkan' (ditulis batalkan_job_db) — biarkan.
        return 0
    except SystemExit as e:
        if _status_db(job_id) != "dibatalkan":
            _update_job_db(job_id, status="gagal",
                           selesai=datetime.now(WIB).isoformat(),
                           galat=str(e))
    except Exception as e:  # noqa: BLE001 — galat tampil di UI, bukan crash
        if _status_db(job_id) != "dibatalkan":
            _update_job_db(job_id, status="gagal",
                           selesai=datetime.now(WIB).isoformat(),
                           galat=f"{type(e).__name__}: {e}")
    return 0


if __name__ == "__main__":
    if len(sys.argv) >= 3 and sys.argv[1] == "jalan":
        sys.exit(jalan_worker(sys.argv[2]))
    if len(sys.argv) >= 3 and sys.argv[1] == "jalan-db":
        sys.exit(jalan_worker_db(sys.argv[2]))
    print("pakai: scrape_jobs.py jalan <job_id> | jalan-db <job_id>")
    sys.exit(2)
