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
- facebook / tiktok / grup Telegram: TIDAK ada formulir — spike: FB
  hanya lingkaran sendiri, TikTok hanya profil (bukan cari),
  grup Telegram belum ada tool-nya. X belum terverifikasi + diblokir
  dari VM; LinkedIn dicoret (ToS §8.2 + hiQ) — keduanya tidak tampil.
- wa_group (R38): peserta grup WA sesi crm-pilot via WAHA — formulir
  ada (pilih grup + jumlah); peserta hanya memberi nomor (nama tidak
  tersedia dari WAHA). fb_group (R38): penulis + komentator postingan
  grup FB yang dikelola Patria via facebook-cli — formulir ada (pilih
  grup + jumlah postingan); hanya nama + profil Facebook, tanpa telepon
  (barisnya belum bisa disimpan sebagai lead sebelum ada nomor).

Pencarian sosial memakai akun konektor Patria sendiri (@patriabicara IG,
@ini.patria Threads) — read-only, volume kecil (maks 10 akun per job),
risiko rate-limit akun dicatat di status.md (spike §10).

Fase 4 (B-1): di samping job berkas G2 di atas, modul ini juga menjadi
lapisan job DATABASE (`scrape_jobs`, sql/007_fase4.sql) — job yang dipesan
lewat MCP/Studio baru, dengan status antre/berjalan/jeda/selesai/gagal/
dibatalkan, metering (B-4), dan simpan hasil kanonis (B-2). Job berkas G2
tetap jalan apa adanya (kompatibilitas test_g2.py + UI lama); UI baru
memakai job DB. Sumber DB: maps, instagram, threads, tiktok, wa_group,
fb_group (R38: wa_group = peserta grup WA sesi crm-pilot; fb_group =
penulis + komentator postingan grup FB yang dikelola Patria).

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
import random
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
    if sumber not in ("maps", "instagram", "threads", "wa_group", "fb_group"):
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

# ---------------- R44: custom scrape + anti-ban (7 Des 2026) ----------------
# Jeda antar permintaan seperti manusia (acak, bukan tembakan beruntun);
# cap per job; jam aktif; 429 -> berhenti, bukan retry membabi buta.
JEDA_PROFIL_MIN_DETIK = 2
JEDA_PROFIL_MAKS_DETIK = 5
MAKS_BARIS_CUSTOM = 200
BATAS_KONFIRMASI_VOLUME = 50
JAM_AKTIF_CUSTOM_MULAI = 8
JAM_AKTIF_CUSTOM_SELESAI = 21
AUDIT_SCRAPE_PATH = Path(os.environ.get("CRM_AUDIT_SCRAPE_PATH")
                         or BASE / "data" / "audit-scrape.jsonl")

# Pola teks yang menandakan platform membatasi akun (rate-limit / login
# wajib / diblokir). Bila muncul di keluaran CLI, job BERHENTI dengan
# pesan jujur — bukan retry membabi buta (pelajaran WAHA R39d/R39e).
_POLAH_DIBATASI = ("rate limit", "rate-limit", "rate_limit", "429",
                   "too many requests", "temporarily blocked",
                   "login required", "checkpoint", "action blocked",
                   "challenge required")


def _jeda_manusia() -> None:
    """Jeda acak 2–5 detik antar permintaan ke platform (R44 anti-ban)."""
    import time as _time  # noqa: PLC0415 — pola berkas ini (impor lokal)
    _time.sleep(random.uniform(JEDA_PROFIL_MIN_DETIK, JEDA_PROFIL_MAKS_DETIK))


def _cek_dibatasi(teks: str) -> bool:
    """True bila teks keluaran CLI menandakan akun dibatasi platform."""
    rendah = (teks or "").lower()
    return any(p in rendah for p in _POLAH_DIBATASI)


# R45: CLI konektor sosial hanya mencapai socket privsep bila prosesnya
# anggota grup root (socket /run/hatch/privsep/*.sock mode 660 nobody:root;
# `sudo` TIDAK BISA di VM ini — seluruh VM NoNewPrivs: 1, terbukti di
# /proc/1/status). Studio jalan sebagai hatch, jadi CLI dijalankan lewat
# proxy `code/cli_proxy.py` (user crmproxy, grup utama root, allowlist
# subcommand baca-saja) di socket /run/hatch/crm-cli-proxy/cli.sock.
# Sebagai root, CLI dijalankan langsung (uji + start manual root).
_CLI_DIR = Path("/opt/hatch/bin")
_CLI_NAMA = {"instagram-cli", "threads-cli"}
_PROXY_SOCK = os.environ.get("CRM_CLI_PROXY_SOCK",
                             "/run/hatch/crm-cli-proxy/cli.sock")


def _argv_cli(argv: list[str]) -> list[str]:
    """Perintah CLI lengkap: nama bare -> path absolut di /opt/hatch/bin."""
    if argv and argv[0] in _CLI_NAMA:
        return [str(_CLI_DIR / argv[0])] + list(argv[1:])
    return list(argv)


def _panggil_cli(argv: list[str], timeout: int) -> tuple[int, str, str]:
    """Jalankan satu CLI -> (returncode, stdout, stderr).

    Root: subprocess langsung. Bukan root: lewat proxy R45 (socket Unix,
    JSON, tanpa shell). Proxy mati -> SystemExit jelas (bukan menggantung).
    """
    argv = _argv_cli(argv)
    if os.geteuid() == 0:
        r = subprocess.run(argv, text=True, capture_output=True,
                           timeout=timeout)
        return r.returncode, r.stdout or "", r.stderr or ""
    import socket as _socket  # noqa: PLC0415 — impor lokal, pola berkas ini
    req = json.dumps({"argv": argv, "timeout": timeout}).encode("utf-8")
    try:
        with _socket.socket(_socket.AF_UNIX, _socket.SOCK_STREAM) as s:
            s.settimeout(timeout + 15)
            s.connect(_PROXY_SOCK)
            s.sendall(req)
            s.shutdown(_socket.SHUT_WR)
            data = bytearray()
            while True:
                pot = s.recv(65536)
                if not pot:
                    break
                data += pot
                if len(data) > 10 * 1024 * 1024:
                    raise SystemExit("keluaran proxy CLI melebihi 10 MB")
    except SystemExit:
        raise
    except OSError as e:
        raise SystemExit(
            "proxy CLI tidak jalan (socket "
            f"{_PROXY_SOCK}: {e}) — nyalakan ulang stack "
            "dengan start-crm-studio.sh (langkah proxy R45).")
    try:
        jawab = json.loads(bytes(data).decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        raise SystemExit("jawaban proxy CLI bukan JSON")
    if not isinstance(jawab, dict) or not jawab.get("ok"):
        raise SystemExit("proxy CLI menolak: "
                         f"{jawab.get('error', '?') if isinstance(jawab, dict) else '?'}")
    return (int(jawab.get("returncode", 1)), jawab.get("stdout") or "",
            jawab.get("stderr") or "")


def _jalan_cli(argv: list[str]) -> dict:
    returncode, stdout, stderr = _panggil_cli(argv, TIMEOUT_CLI_DETIK)
    if returncode != 0:
        keluaran = (stderr or stdout or "")[-300:]
        if _cek_dibatasi(keluaran):
            raise SystemExit("platform membatasi akun (rate-limit / login "
                             "wajib / diblokir) — job berhenti, coba lagi "
                             "nanti. Bukan galat Studio: "
                             f"{keluaran}")
        raise SystemExit(f"perintah gagal (exit {returncode}): "
                         f"{keluaran}")
    try:
        return json.loads(stdout)
    except Exception:
        raise SystemExit("keluaran CLI bukan JSON: "
                         f"{(stdout or '')[:300]}")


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
        _jeda_manusia()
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
        _jeda_manusia()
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
        _jeda_manusia()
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


# ---------------- R38: grup WhatsApp via WAHA (5 Des 2026) ----------------
# Sesi operator `crm-pilot` (V5) — peserta grup HANYA memberi nomor
# (WAHA NOWEB store tidak diaktifkan, jadi endpoint contacts mengembalikan
# 400 dan nama peserta tidak tersedia — baris memakai "Tanpa nama").
# Nomor sesi sendiri dikecualikan (bukan lead). Stdlib saja.

WAHA_URL = "http://127.0.0.1:3000"
WAHA_SESSION = "crm-pilot"


def _baca_rahasia_waha() -> str:
    """WAHA_API_KEY dari code/.env.waha (nilai tidak pernah dicatat)."""
    p = BASE / ".env.waha"
    try:
        for line in p.read_text().splitlines():
            if line.startswith("WAHA_API_KEY="):
                kunci = line.split("=", 1)[1].strip()
                if kunci:
                    return kunci
    except OSError:
        pass
    raise SystemExit("WAHA_API_KEY tidak ditemukan di code/.env.waha")


def _waha_get(path: str, timeout: int = 30,
              jeda_ulang: tuple = (1, 2)) -> dict | list:
    """GET JSON dari WAHA (header x-api-key). Galat -> SystemExit jelas.

    R39d/R39e: galat rate-limit WhatsApp (HTTP 429, atau HTTP 500 berisi
    "rate-overlimit" dari Baileys groupFetchAllParticipating) dicoba ulang
    maks 1 + len(jeda_ulang) kali dengan jeda `jeda_ulang` di antaranya.
    Default jeda (1, 2) detik dipakai pemanggil lain (participants,
    sessions) yang ringan dan jalan di worker latar. Daftar grup WA
    memakai jeda panjang R39e (60, 120 detik) HANYA bila tidak ada cache
    sama sekali; bila cache ada, live dicoba SEKALI tanpa retry
    (`jeda_ulang=()`) supaya halaman tidak menghantam server WhatsApp
    yang sudah membatasi. Galat lain gagal langsung (bukan semua galat
    di-retry).
    """
    import time as _time
    import urllib.error as _err
    percobaan_total = 1 + len(jeda_ulang)
    for percobaan in range(percobaan_total):
        req = urllib.request.Request(
            WAHA_URL + path,
            headers={"x-api-key": _baca_rahasia_waha(),
                     "Accept": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.loads(r.read() or b"{}")
        except _err.HTTPError as e:
            isi = (e.read() or b"")[:200].decode("utf-8", "replace")
            rate_limit = e.code == 429 or (
                e.code == 500 and "rate-overlimit" in isi)
            if rate_limit and percobaan < len(jeda_ulang):
                _time.sleep(jeda_ulang[percobaan])
                continue
            raise SystemExit(f"WAHA {path} HTTP {e.code}: {isi}")
        except Exception as e:  # noqa: BLE001 — galat tampil di UI
            raise SystemExit(f"WAHA {path} tidak bisa dihubungi: {e}")
    raise SystemExit(f"WAHA {path}: rate-limit bertahan sesudah "
                     f"{percobaan_total} percobaan")


def _cache_grup_wa_path() -> Path:
    """Berkas cache daftar grup WA — bisa dialihkan env (dipakai uji,
    supaya stub uji tidak mengotori cache live)."""
    return Path(os.environ.get("CRM_GRUP_WA_CACHE")
                or (BASE / "data" / "daftar-grup-wa.json"))


# R39d: status pemakaian cache pada panggilan daftar_grup_wa() terakhir
# (dibaca hal_grup untuk catatan jujur di tab). Di-reset tiap panggilan.
# R39e: "segar" = disajikan dari cache yang masih dalam TTL tanpa
# memanggil live sama sekali (bukan fallback sesudah live gagal).
STATUS_CACHE_GRUP_WA = {"dipakai": False, "diperbarui": None,
                        "jumlah": 0, "segar": False}


# R39e: cache-first — daftar grup WA disajikan dari cache selagi segar
# (TTL 30 menit) tanpa memanggil live sama sekali; live hanya bila tidak
# ada cache, cache sudah tua, atau pengguna menekan "Muat ulang daftar".
TTL_CACHE_GRUP_WA_MENIT = 30
# R39e: retry rate-limit dengan jeda MENIT (60 lalu 120 detik) — hanya
# dipakai bila TIDAK ADA cache sama sekali (halaman pertama kali dibuka
# dan live gagal); bila cache ada, live dicoba SEKALI tanpa retry.
JEDA_ULANG_RATE_LIMIT = (60, 120)


def _simpan_cache_grup_wa(grup: list[dict]) -> None:
    """Simpan daftar grup WA terakhir yang berhasil (best-effort — gagal
    tulis tidak boleh menggagalkan panggilan live). Tulis atomik."""
    try:
        isi = {"diperbarui": datetime.now(WIB).isoformat(), "grup": grup}
        tujuan = _cache_grup_wa_path()
        tujuan.parent.mkdir(parents=True, exist_ok=True)
        tmp = tujuan.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(isi, ensure_ascii=False),
                       encoding="utf-8")
        os.replace(tmp, tujuan)
        # R39e: nama grup bukan rahasia — berkas boleh dibaca proses lain
        # (server bisa jalan sebagai hatch sementara penulisnya root).
        try:
            os.chmod(tujuan, 0o664)
        except OSError:
            pass
    except Exception:  # noqa: BLE001 — cache best-effort
        pass


def _umur_cache_grup_wa_menit(cache: dict) -> float | None:
    """Umur cache daftar grup WA dalam menit (None bila waktu tidak
    bisa dibaca — diperlakukan sebagai basi)."""
    try:
        diperbarui = datetime.fromisoformat(str(cache.get("diperbarui")))
        if diperbarui.tzinfo is None:
            diperbarui = diperbarui.replace(tzinfo=WIB)
        return (datetime.now(WIB) - diperbarui).total_seconds() / 60.0
    except Exception:  # noqa: BLE001 — cache rusak = basi
        return None


def _baca_cache_grup_wa() -> dict:
    """Baca cache daftar grup WA -> {diperbarui, grup}; kosong bila tidak
    ada / rusak / tidak berisi grup."""
    try:
        isi = json.loads(_cache_grup_wa_path().read_text(encoding="utf-8"))
        grup = isi.get("grup") or []
        if isinstance(grup, list) and grup:
            return {"diperbarui": isi.get("diperbarui"), "grup": grup}
    except Exception:  # noqa: BLE001 — cache rusak = tidak ada cache
        pass
    return {"diperbarui": None, "grup": []}


def info_cache_grup_wa() -> dict:
    """Status cache pada panggilan daftar_grup_wa() terakhir:
    {dipakai, diperbarui (ISO WIB), jumlah}."""
    return dict(STATUS_CACHE_GRUP_WA)


def daftar_grup_wa(paksa_live: bool = False) -> list[dict]:
    """Grup yang diikuti sesi crm-pilot: [{id, nama, jumlah, deskripsi}].

    Diurutkan dari yang pesertanya paling banyak. WAHA mengembalikan
    dict {id: grup}; bukan list.

    R39e (cache-first): bila cache ada dan masih segar (umur <
    TTL_CACHE_GRUP_WA_MENIT), kembalikan cache TANPA memanggil live sama
    sekali — muat /grup dan /cari-lead berulang tidak lagi menambah
    panggilan GET /api/crm-pilot/groups. Live hanya dipanggil bila (a)
    tidak ada cache, (b) cache sudah tua, atau (c) paksa_live=True
    (tombol "Muat ulang daftar"). Bila live gagal dan cache ada
    (segar maupun basi), kembalikan cache TANPA retry — percobaan ulang
    panjang (60 lalu 120 dtk) hanya bila TIDAK ADA cache sama sekali.
    info_cache_grup_wa() menandai pemakaian cache ("segar" = dari cache
    tanpa live; False = fallback sesudah live gagal). Cache TIDAK dipakai
    untuk scrape peserta (data scrape harus live — _kumpul_wa_group
    tetap memanggil endpoint participants secara live). Tanpa cache dan
    live gagal, galat dilempar seperti sebelumnya.
    """
    global STATUS_CACHE_GRUP_WA
    cache = _baca_cache_grup_wa()
    umur = _umur_cache_grup_wa_menit(cache)
    if (not paksa_live and cache["grup"] and umur is not None
            and umur < TTL_CACHE_GRUP_WA_MENIT):
        STATUS_CACHE_GRUP_WA = {
            "dipakai": True, "diperbarui": cache["diperbarui"],
            "jumlah": len(cache["grup"]), "segar": True}
        return cache["grup"]
    try:
        data = _waha_get(
            f"/api/{WAHA_SESSION}/groups",
            jeda_ulang=(JEDA_ULANG_RATE_LIMIT if not cache["grup"]
                        else ()))
    except SystemExit:
        if cache["grup"]:
            STATUS_CACHE_GRUP_WA = {
                "dipakai": True, "diperbarui": cache["diperbarui"],
                "jumlah": len(cache["grup"]), "segar": False}
            return cache["grup"]
        raise
    if not isinstance(data, dict):
        raise SystemExit("WAHA /groups mengembalikan bentuk tak dikenal")
    grup = []
    for gid, g in data.items():
        grup.append({"id": gid, "nama": g.get("subject") or gid,
                     "jumlah": int(g.get("size") or 0),
                     "deskripsi": (str(g.get("desc") or "")[:200] or None)})
    grup.sort(key=lambda g: -g["jumlah"])
    STATUS_CACHE_GRUP_WA = {"dipakai": False, "diperbarui": None,
                            "jumlah": len(grup), "segar": False}
    _simpan_cache_grup_wa(grup)
    return grup


def _nomor_sesi_sendiri() -> str | None:
    """Nomor operator sesi crm-pilot (dikecualikan dari lead)."""
    try:
        sesi = _waha_get(f"/api/sessions/{WAHA_SESSION}")
    except SystemExit:
        return None
    me = (sesi or {}).get("me") or {}
    return (me.get("id") or "").split("@")[0] or None


def _kumpul_wa_group(group_id: str, kota: str | None,
                     jumlah: int, cek=None, kemajuan=None,
                     grup: dict | None = None) -> list[dict]:
    """Peserta satu grup WA -> baris kanonis (sumber wa_group, mode grup-wa).

    group_id = id grup WAHA ("...@g.us"). Peserta hanya memberi nomor
    (nama tidak tersedia — lihat catatan R38 di atas); nomor sesi sendiri
    + entri tanpa nomor dilewati; nomor yang sama dalam satu grup hanya
    sekali. asal_grup = nama grup (provenansi, kolom leads.asal_grup).
    Bila `grup` (dict hasil daftar_grup_wa) diberikan, pemanggilan daftar
    tidak diulang (R39d: kurangi hantaman ke endpoint WAHA yang
    di-rate-limit). Peserta SELALU diambil live (bukan dari cache)."""
    import urllib.parse as _parse
    if grup is None:
        grup = next((g for g in daftar_grup_wa() if g["id"] == group_id), None)
    if grup is None:
        raise SystemExit(f"grup WA tidak ditemukan di sesi crm-pilot: {group_id}")
    data = _waha_get(f"/api/{WAHA_SESSION}/groups/"
                     f"{_parse.quote(group_id, safe='')}/participants")
    if not isinstance(data, list):
        raise SystemExit("WAHA /participants mengembalikan bentuk tak dikenal")
    sendiri = _nomor_sesi_sendiri()
    batas = max(1, min(int(jumlah or 50), 100))
    lihat: set[str] = set()
    baris = []
    for p in data:
        if cek:
            cek()
        tel = db.norm_phone((p.get("phoneNumber") or "").split("@")[0])
        if not tel or tel == sendiri or tel in lihat:
            continue
        lihat.add(tel)
        baris.append(scrape_mod.normalisasi_lead(
            {"telepon": tel, "asal_grup": grup["nama"]},
            sumber="wa_group", mode="grup-wa"))
        if kemajuan:
            kemajuan(len(baris))
        if len(baris) >= batas:
            break
    return baris


# ---------------- R38: grup Facebook via facebook-cli (5 Des 2026) ----------------
# Hanya grup yang dikelola Patria (role admin) + hanya lingkaran sendiri
# (S-Sosial-3) — BUKAN pencarian massal; bulk enumeration tetap di luar
# scope konektor. Jalur: groups posts -> post read (owner) + post comments
# read (komentator). Daftar anggota TIDAK tersedia di API/CLI mana pun,
# dan reactions hanya memberi hitungan, bukan daftar pengguna — jadi yang
# terkumpul adalah penulis + komentator postingan grup. Mereka memberi
# nama + profil Facebook saja (tanpa telepon) — barisnya belum bisa
# disimpan sebagai lead (tanpa_telepon) sebelum ada nomor.
# facebook-cli jalan lewat _fb_cli -> _panggil_cli (R45: langsung bila Studio
# root, lewat proxy cli_proxy.py bila Studio hatch) — sama seperti
# instagram-cli/threads-cli yang sudah ada.

FB_CLI = "/opt/hatch/bin/facebook-cli"
FB_MAKS_POSTINGAN = 10


def _fb_cli(argv: list[str], timeout: int = 90) -> dict:
    """Jalankan facebook-cli, kembalikan JSON. Galat -> SystemExit jelas."""
    returncode, stdout, stderr = _panggil_cli([FB_CLI] + argv, timeout)
    if returncode != 0:
        raise SystemExit(f"facebook-cli gagal (exit {returncode}): "
                         f"{(stderr or stdout or '')[-300:]}")
    try:
        return json.loads(stdout)
    except Exception:
        raise SystemExit("keluaran facebook-cli bukan JSON: "
                         f"{(stdout or '')[:300]}")


def daftar_grup_fb() -> list[dict]:
    """Grup Facebook yang dikelola Patria (role admin):
    [{id, nama, jumlah, url}]."""
    data = _fb_cli(["groups", "search", "--role", "admin", "--limit", "25"])
    grup = []
    for g in data.get("groups") or []:
        grup.append({"id": str(g.get("id")), "nama": g.get("name") or "",
                     "jumlah": g.get("member_count"),
                     "url": g.get("group_url")})
    return grup


def _fb_nama_grup(group_id: str) -> str | None:
    """Nama grup FB dari daftar admin, atau details bila bukan admin."""
    for g in daftar_grup_fb():
        if g["id"] == str(group_id):
            return g["nama"]
    try:
        det = _fb_cli(["groups", "details", "--group-id", str(group_id)])
        return det.get("name")
    except SystemExit:
        return None


def _kumpul_fb_group(group_id: str, kota: str | None,
                     jumlah: int, cek=None, kemajuan=None) -> list[dict]:
    """Penulis + komentator postingan satu grup FB -> baris kanonis
    (sumber fb_group, mode grup-fb).

    group_id = id numerik grup. jumlah = maks postingan yang dibaca
    (maks 10 — tiap postingan butuh 1-2 panggilan CLI). Dedup per
    owner_id/author_id. Baris tanpa telepon (nama + sosial facebook
    saja); asal_grup = nama grup."""
    nama_grup = _fb_nama_grup(group_id)
    if not nama_grup:
        raise SystemExit(f"grup FB tidak ditemukan / tidak bisa diakses: {group_id}")
    maks_post = max(1, min(int(jumlah or 5), FB_MAKS_POSTINGAN))
    data = _fb_cli(["groups", "posts", "--group-id", str(group_id),
                    "--limit", str(maks_post)])
    penulis: dict[str, dict] = {}
    for post in (data.get("data") or [])[:maks_post]:
        if cek:
            cek()
        pid = str(post.get("id") or "")
        if not pid:
            continue
        try:
            det = _fb_cli(["post", "read", "--post-id", pid])
            daftar = det.get("posts") or []
            pemilik = daftar[0] if daftar else {}
        except SystemExit:
            pemilik = {}
        oid = str(pemilik.get("owner_id") or "")
        if oid and oid not in penulis:
            penulis[oid] = {"name": pemilik.get("owner_name") or "",
                            "username": pemilik.get("username") or "",
                            "sosial": {"facebook": oid}}
        try:
            kom = _fb_cli(["post", "comments", "read", "--post-id", pid,
                           "--limit", "20"])
        except SystemExit:
            kom = {}
        for c in (kom.get("data") or []):
            aid = str(c.get("author_id") or "")
            if aid and aid not in penulis:
                penulis[aid] = {"name": c.get("author_name") or "",
                                "username": "",
                                "sosial": {"facebook": aid}}
    baris = []
    for oid, p in penulis.items():
        if cek:
            cek()
        baris.append(scrape_mod.normalisasi_lead(
            {"name": p["name"] or "Tanpa nama", "handle": p["username"],
             "sosial": p["sosial"], "asal_grup": nama_grup},
            sumber="fb_group", mode="grup-fb"))
        if kemajuan:
            kemajuan(len(baris))
    return baris


def _telepon_sudah_ada(telepon_list: list[str]) -> set[str]:
    """Nomor-nomor yang sudah ada di leads (untuk pratinjau)."""
    bersih = [t for t in telepon_list if t]
    if not bersih:
        return set()
    try:
        rows = db.query(
            "SELECT telepon FROM leads WHERE telepon IN (%s)"
            % ", ".join(db.esc(t) for t in bersih))
    except SystemExit:
        return set()
    return {r["telepon"] for r in rows}


def _fb_sudah_ada(fb_ids: list[str]) -> set[str]:
    """Id Facebook yang sudah ada di leads.sosial (untuk pratinjau)."""
    bersih = [str(f) for f in fb_ids if f]
    if not bersih:
        return set()
    try:
        rows = db.query(
            "SELECT sosial->>'facebook' AS fb FROM leads "
            "WHERE sosial->>'facebook' IN (%s)"
            % ", ".join(db.esc(f) for f in bersih))
    except SystemExit:
        return set()
    return {r["fb"] for r in rows if r.get("fb")}


def pratinjau_wa_group(group_id: str, jumlah: int = 50) -> dict:
    """Pratinjau peserta satu grup WA TANPA menulis DB.

    Return {grup: {id, nama, jumlah_peserta}, baris, ringkasan} —
    ringkasan: total, valid (bertelepon), tanpa_telepon, baru (nomor
    belum ada di DB), sudah_ada."""
    grup = next((g for g in daftar_grup_wa() if g["id"] == group_id), None)
    if grup is None:
        raise SystemExit(f"grup WA tidak ditemukan di sesi crm-pilot: {group_id}")
    baris = _kumpul_wa_group(group_id, None, jumlah, grup=grup)
    ada = _telepon_sudah_ada([b.get("telepon") for b in baris])
    return {"grup": {"id": grup["id"], "nama": grup["nama"],
                     "jumlah_peserta": grup["jumlah"]},
            "baris": baris,
            "ringkasan": {"total": len(baris),
                          "valid": sum(1 for b in baris if b.get("telepon")),
                          "tanpa_telepon": sum(1 for b in baris
                                              if not b.get("telepon")),
                          "baru": sum(1 for b in baris
                                      if b.get("telepon")
                                      and b["telepon"] not in ada),
                          "sudah_ada": sum(1 for b in baris
                                           if b.get("telepon")
                                           and b["telepon"] in ada)}}


def pratinjau_fb_group(group_id: str, jumlah: int = 5) -> dict:
    """Pratinjau penulis/komentator satu grup FB TANPA menulis DB.

    Return {grup: {id, nama, jumlah_anggota}, baris, ringkasan} —
    ringkasan: total, valid (bertelepon — selalu 0: FB tidak memberi
    nomor), tanpa_telepon, baru (id FB belum ada di DB), sudah_ada.
    Baris tanpa telepon belum bisa disimpan sebagai lead."""
    nama = _fb_nama_grup(group_id)
    if not nama:
        raise SystemExit(f"grup FB tidak ditemukan / tidak bisa diakses: {group_id}")
    anggota = next((g.get("jumlah") for g in daftar_grup_fb()
                    if g["id"] == str(group_id)), None)
    baris = _kumpul_fb_group(group_id, None, jumlah)
    ada = _fb_sudah_ada([str((b.get("sosial") or {}).get("facebook") or "")
                         for b in baris])
    return {"grup": {"id": str(group_id), "nama": nama,
                     "jumlah_anggota": anggota},
            "baris": baris,
            "ringkasan": {"total": len(baris),
                          "valid": sum(1 for b in baris if b.get("telepon")),
                          "tanpa_telepon": sum(1 for b in baris
                                              if not b.get("telepon")),
                          "baru": sum(1 for b in baris
                                      if str((b.get("sosial") or {})
                                             .get("facebook") or "")
                                      not in ada),
                          "sudah_ada": sum(1 for b in baris
                                           if str((b.get("sosial") or {})
                                                  .get("facebook") or "")
                                           in ada)}}


# R40 (vonis Patria 6 Des 2026 ~00:56 WIB): kolektor grup Telegram
# (Telethon, sesi wizard telegram_wizard). Batas privasi Telegram:
# anggota grup umumnya TIDAK menampilkan nomor telepon (user.phone
# hanya terisi bila pemilik mengizinkannya) -> baris TG kebanyakan
# tanpa_telepon dan belum bisa disimpan sebagai lead sebelum ada nomor,
# SAMA seperti FB (R38). Yang terkumpul: nama + username Telegram
# (sosial.telegram = t.me/<username>) + asal_grup; dedup per id user.
def _klien_telegram():
    """Klien Telethon terhubung dari sesi wizard (SystemExit bila sesi
    belum ada / tidak sah / Telegram tak terjangkau)."""
    import telegram_wizard as tg_mod
    klien = tg_mod._buat_client()
    try:
        klien.connect()
    except Exception as e:  # noqa: BLE001
        raise SystemExit(f"tidak bisa menghubungi Telegram: {e}")
    if not klien.is_user_authorized():
        try:
            klien.disconnect()
        except Exception:
            pass
        raise SystemExit("sesi Telegram belum terhubung — buka wizard "
                         "Telegram (/telegram-wizard) dulu.")
    return klien


def daftar_grup_tg() -> list:
    """Daftar grup Telegram sesi wizard: [{id, nama, jumlah_anggota}]."""
    klien = _klien_telegram()
    try:
        grup = []
        for dialog in klien.iter_dialogs():
            if not getattr(dialog, "is_group", False):
                continue
            entitas = dialog.entity
            grup.append({"id": str(getattr(entitas, "id", "")),
                         "nama": getattr(entitas, "title", "")
                         or "Tanpa nama",
                         "jumlah": getattr(
                             entitas, "participants_count", None)})
        return sorted(grup, key=lambda g: (g["nama"] or "").lower())
    except SystemExit:
        raise
    except Exception as e:  # noqa: BLE001
        raise SystemExit(f"daftar grup Telegram gagal: {e}")
    finally:
        try:
            klien.disconnect()
        except Exception:
            pass


def _kumpul_tg_group(group_id: str, kota: str | None,
                     jumlah: int, cek=None, kemajuan=None) -> list[dict]:
    """Peserta satu grup Telegram -> baris kanonis (sumber tg_group,
    mode grup-tg).

    group_id = id grup (angka, bisa negatif) atau username grup.
    jumlah = maks peserta yang dibaca (maks 100). Bot dilewati; id user
    yang sama dalam satu grup hanya sekali. asal_grup = nama grup."""
    gid = str(group_id or "").strip()
    if not gid:
        raise SystemExit("grup Telegram belum dipilih.")
    klien = _klien_telegram()
    try:
        try:
            entitas = (klien.get_entity(int(gid))
                       if gid.lstrip("-").isdigit()
                       else klien.get_entity(gid))
        except Exception as e:  # noqa: BLE001
            raise SystemExit(f"grup Telegram tidak ditemukan: {gid} ({e})")
        nama_grup = getattr(entitas, "title", "") or gid
        batas = max(1, min(int(jumlah or 50), 100))
        lihat: set[str] = set()
        baris = []
        for peserta in klien.iter_participants(entitas, limit=batas):
            if cek:
                cek()
            if getattr(peserta, "bot", False):
                continue
            uid = str(getattr(peserta, "id", "") or "")
            if not uid or uid in lihat:
                continue
            lihat.add(uid)
            nama = " ".join(p for p in [
                getattr(peserta, "first_name", "") or "",
                getattr(peserta, "last_name", "") or ""]
                if p).strip() or "Tanpa nama"
            username = getattr(peserta, "username", None)
            sosial = {}
            if username:
                sosial["telegram"] = f"t.me/{username}"
            baris.append(scrape_mod.normalisasi_lead(
                {"name": nama,
                 "telepon": getattr(peserta, "phone", None),
                 "sosial": sosial or None, "asal_grup": nama_grup},
                sumber="tg_group", mode="grup-tg"))
            if kemajuan:
                kemajuan(len(baris))
        return baris
    finally:
        try:
            klien.disconnect()
        except Exception:
            pass


def pratinjau_tg_group(group_id: str, jumlah: int = 50) -> dict:
    """Pratinjau peserta satu grup Telegram TANPA menulis DB.

    Return {grup: {id, nama, jumlah_anggota}, baris, ringkasan} —
    ringkasan: total, valid (bertelepon — biasanya sedikit: Telegram
    tidak memberi nomor kecuali pemilik mengizinkan), tanpa_telepon,
    baru (username Telegram belum ada di DB), sudah_ada.
    Baris tanpa telepon belum bisa disimpan sebagai lead."""
    daftar = daftar_grup_tg()
    grup = next((g for g in daftar if g["id"] == str(group_id)), None)
    if grup is None:
        raise SystemExit(f"grup Telegram tidak ditemukan: {group_id}")
    baris = _kumpul_tg_group(group_id, None, jumlah)
    handles = [str((b.get("sosial") or {}).get("telegram") or "")
               for b in baris]
    ada = _sosial_ada(handles) if handles else set()
    return {"grup": {"id": str(group_id), "nama": grup["nama"],
                     "jumlah_anggota": grup.get("jumlah")},
            "baris": baris,
            "ringkasan": {"total": len(baris),
                          "valid": sum(1 for b in baris if b.get("telepon")),
                          "tanpa_telepon": sum(1 for b in baris
                                              if not b.get("telepon")),
                          "baru": sum(1 for h in handles if h and h not in ada),
                          "sudah_ada": sum(1 for h in handles
                                           if h and h in ada)}}


def _sosial_ada(handles: list[str]) -> set[str]:
    """Handle sosial (mis. t.me/<username>) yang sudah ada di leads.sosial
    (untuk pratinjau). Pola sama seperti _fb_sudah_ada."""
    bersih = [str(h) for h in (handles or []) if h]
    if not bersih:
        return set()
    try:
        rows = db.query(
            "SELECT sosial->>'telegram' AS tg FROM leads "
            "WHERE sosial->>'telegram' IN (%s)"
            % ", ".join(db.esc(h) for h in bersih))
    except SystemExit:
        return set()
    return {r["tg"] for r in rows if r.get("tg")}


_KUMPUL = {"maps": _kumpul_maps, "instagram": _kumpul_instagram,
           "threads": _kumpul_threads, "wa_group": _kumpul_wa_group,
           "tg_group": _kumpul_tg_group,
           "fb_group": _kumpul_fb_group}


# ---------------- R44: custom scrape (7 Des 2026) ----------------
# Form "Custom Scrape": target niche / @akun / grup (atau pengikut
# sendiri / lingkaran sendiri) + filter kontak + cap. Dijalankan sebagai
# job DB sumber "custom" (mode "custom") -> dedup R20 -> enrichment
# website_crawl -> filter kontak -> simpan otomatis sebagai lead (klik
# form = perintah menjalankan, seperti browse grup R39).
#
# Anti-ban by design (syarat mutlak Patria): hanya lewat akun operator
# yang sudah ditautkan pemiliknya sendiri (R43 + rotasi/caps B-5);
# jeda acak 2-5 detik antar profil (_jeda_manusia); cap per job maks 200;
# volume >50 wajib konfirmasi eksplisit di form; hanya jam aktif
# 08:00-21:00 WIB; 429/rate-limit -> job BERHENTI (bukan retry membabi
# buta, lihat _cek_dibatasi di _jalan_cli); semua job tercatat di
# scrape_jobs + audit JSONL (catat_audit_scrape).
#
# Filter kontak HANYA bisa sesudah enrichment (tidak ada platform yang
# memberi email/nomor sebagai field — spike 4 Des): scrape dulu, enrich
# (bio_parse + website_crawl), lalu saring. Baris lolos filter tapi tanpa
# telepon tetap TIDAK jadi lead baru (aturan R20) — dihitung
# tanpa_telepon. Pengecualian satu-satunya: impor manual LinkedIn
# (modul linkedin_import.py) — profil yang dipilih user satu per satu
# boleh jadi lead baru tanpa telepon (identitas = URL profil).

TARGET_CUSTOM = {
    "instagram": ("niche", "akun", "pengikut_sendiri"),
    "threads": ("niche", "akun", "pengikut_sendiri"),
    "facebook": ("lingkaran", "grup"),
}


def _jam_aktif_custom(skrg=None) -> bool:
    """True bila sekarang dalam jam aktif custom scrape (08:00-21:00 WIB)."""
    jam = (skrg or datetime.now(WIB)).hour
    return JAM_AKTIF_CUSTOM_MULAI <= jam < JAM_AKTIF_CUSTOM_SELESAI


def catat_audit_scrape(entri: dict) -> None:
    """Satu baris audit JSONL per job custom (mode 600).

    Isi: waktu, job_id, channel, target, jumlah diminta/terkumpul/
    diperkaya/tersaring/disimpan, akun operator. Bukan log debug —
    jejak audit siapa-kapan-berapa-channel apa (R44)."""
    AUDIT_SCRAPE_PATH.parent.mkdir(parents=True, exist_ok=True)
    baris = {"waktu": datetime.now(WIB).isoformat(), **entri}
    with open(AUDIT_SCRAPE_PATH, "a", encoding="utf-8") as f:
        f.write(json.dumps(baris, ensure_ascii=False) + "\n")
    try:
        os.chmod(AUDIT_SCRAPE_PATH, 0o600)
    except OSError:
        pass


def _ambil_username(entri: dict) -> str | None:
    """Username dari satu entri CLI (bentuk keluaran CLI bisa berbeda)."""
    if not isinstance(entri, dict):
        return None
    nama = (entri.get("username") or entri.get("user_name")
            or entri.get("handle") or "")
    if nama:
        return str(nama).lstrip("@")
    user = entri.get("user") or {}
    if isinstance(user, dict):
        nama = user.get("username") or user.get("user_name") or ""
        if nama:
            return str(nama).lstrip("@")
    return None


def _ambil_id_postingan(entri: dict) -> str | None:
    """ID postingan dari satu entri CLI (bentuk keluaran bisa berbeda)."""
    if not isinstance(entri, dict):
        return None
    pid = (entri.get("id") or entri.get("media_id") or entri.get("pk")
           or entri.get("post_id") or "")
    return str(pid) if pid else None


def _kumpul_instagram_akun(username: str, kota: str | None,
                           jumlah: int, cek=None, kemajuan=None,
                           account_id: str | None = None) -> list[dict]:
    """Liker + komentator postingan @akun -> baris kanonis (R44).

    Rantai: posts --username -> ID postingan -> fetch-post-likers +
    fetch-post-comments -> user-profile per username unik. Sinyal
    ketertarikan paling kuat (mereka sudah berinteraksi dengan akun
    target). Cap 200 baris/job."""
    akun_cli = account_id or IG_ACCOUNT_ID
    target = (username or "").lstrip("@")
    if not target:
        raise SystemExit("custom scrape instagram_akun butuh @akun target")
    data = _jalan_cli(["instagram-cli", "posts", "--account-id", akun_cli,
                       "--username", target, "--limit", "5"])
    daftar_post = data.get("posts") or data.get("data") or []
    ids = [p for p in (_ambil_id_postingan(p) for p in daftar_post) if p]
    if not ids:
        raise SystemExit(f"tidak ada postingan yang bisa dibaca dari "
                         f"@{target} (akun privat / tidak ada postingan)")
    usernames: dict[str, str] = {}
    likers = _jalan_cli(["instagram-cli", "fetch-post-likers",
                         "--account-id", akun_cli,
                         "--post-ids", ",".join(ids[:10]),
                         "--limit", str(jumlah)])
    for entri in (likers.get("likers") or likers.get("users")
                  or likers.get("data") or []):
        uname = _ambil_username(entri)
        if uname and uname not in usernames:
            usernames[uname] = (entri.get("full_name") or entri.get("name")
                                or uname)
    komentar = _jalan_cli(["instagram-cli", "fetch-post-comments",
                           "--account-id", akun_cli,
                           "--post-ids", ",".join(ids[:10]),
                           "--limit", str(jumlah)])
    for entri in (komentar.get("comments") or komentar.get("data") or []):
        uname = _ambil_username(entri)
        if uname and uname not in usernames:
            usernames[uname] = (entri.get("author_name") or entri.get("name")
                                or uname)
    baris = []
    for uname, nama in list(usernames.items())[:MAKS_BARIS_CUSTOM]:
        if cek:
            cek()
        try:
            prof = _jalan_cli(["instagram-cli", "user-profile",
                               "--account-id", akun_cli,
                               "--username", uname])
            daftar = prof.get("profiles") or []
            profil = daftar[0] if daftar else {}
        except SystemExit:
            profil = {}
        profil.setdefault("username", uname)
        profil.setdefault("name", nama)
        baris.append(_profil_ke_baris(profil, "instagram", kota))
        if kemajuan:
            kemajuan(len(baris))
        _jeda_manusia()
        if len(baris) >= max(1, min(int(jumlah or 10), MAKS_BARIS_CUSTOM)):
            break
    return baris


def _kumpul_instagram_pengikut_sendiri(kota: str | None, jumlah: int,
                                       cek=None, kemajuan=None,
                                       account_id: str | None = None
                                       ) -> list[dict]:
    """Pengikut akun IG SENDIRI -> baris kanonis (R44).

    `instagram-cli followers` tanpa --user-id = follower akun yang
    ditautkan (help CLI tegas: follower akun lain tidak tersedia).
    Diurutkan follower_count dulu (yang paling berpengaruh)."""
    akun_cli = account_id or IG_ACCOUNT_ID
    data = _jalan_cli(["instagram-cli", "followers",
                       "--account-id", akun_cli,
                       "--count", str(max(1, min(int(jumlah or 10),
                                                 MAKS_BARIS_CUSTOM))),
                       "--sort-by", "follower_count"])
    entri = data.get("followers") or data.get("users") or data.get("data") or []
    baris = []
    for e in entri[:MAKS_BARIS_CUSTOM]:
        if cek:
            cek()
        uname = _ambil_username(e)
        if not uname:
            continue
        try:
            prof = _jalan_cli(["instagram-cli", "user-profile",
                               "--account-id", akun_cli,
                               "--username", uname])
            daftar = prof.get("profiles") or []
            profil = daftar[0] if daftar else {}
        except SystemExit:
            profil = {}
        profil.setdefault("username", uname)
        profil.setdefault("name", e.get("full_name") or e.get("name") or uname)
        baris.append(_profil_ke_baris(profil, "instagram", kota))
        if kemajuan:
            kemajuan(len(baris))
        _jeda_manusia()
    return baris


def _kumpul_threads_akun(username: str, kota: str | None,
                         jumlah: int, cek=None, kemajuan=None,
                         account_id: str | None = None) -> list[dict]:
    """Liker + komentator postingan @akun Threads -> baris kanonis (R44).

    Rantai: user-profile --username -> user-id -> profile-threads
    --user-id -> fetch-post-likers + fetch-post-comments. BELUM teruji
    live apakah profile-threads menerima user-id akun lain — bila CLI
    menolak / tidak ada postingan, job gagal dengan pesan jelas."""
    akun_cli = account_id or THREADS_ACCOUNT_ID
    target = (username or "").lstrip("@")
    if not target:
        raise SystemExit("custom scrape threads_akun butuh @akun target")
    prof_target = _jalan_cli(["threads-cli", "user-profile",
                              "--account-id", akun_cli,
                              "--username", target])
    daftar = (prof_target.get("profiles") or prof_target.get("users") or [])
    profil_t = daftar[0] if daftar else prof_target
    uid = str(profil_t.get("id") or profil_t.get("user_id") or "")
    if not uid:
        raise SystemExit(f"profil Threads @{target} tidak ditemukan")
    data = _jalan_cli(["threads-cli", "profile-threads",
                       "--account-id", akun_cli,
                       "--user-id", uid, "--first", "5"])
    daftar_post = (data.get("data") or {}).get("threads") or data.get("threads") or []
    ids = [p for p in (_ambil_id_postingan(p) for p in daftar_post) if p]
    if not ids:
        raise SystemExit(f"tidak ada postingan Threads yang bisa dibaca "
                         f"dari @{target} (CLI mungkin hanya mengizinkan "
                         f"akun sendiri)")
    usernames: dict[str, str] = {}
    likers = _jalan_cli(["threads-cli", "fetch-post-likers",
                         "--account-id", akun_cli,
                         "--post-ids", ",".join(ids[:10]),
                         "--limit", str(jumlah)])
    for entri in (likers.get("likers") or likers.get("users")
                  or likers.get("data") or []):
        uname = _ambil_username(entri)
        if uname and uname not in usernames:
            usernames[uname] = (entri.get("full_name") or entri.get("name")
                                or uname)
    komentar = _jalan_cli(["threads-cli", "fetch-post-comments",
                           "--account-id", akun_cli,
                           "--post-ids", ",".join(ids[:10]),
                           "--limit", str(jumlah)])
    for entri in (komentar.get("comments") or komentar.get("data") or []):
        uname = _ambil_username(entri)
        if uname and uname not in usernames:
            usernames[uname] = (entri.get("author_name") or entri.get("name")
                                or uname)
    baris = []
    for uname, nama in list(usernames.items())[:MAKS_BARIS_CUSTOM]:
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
        _jeda_manusia()
        if len(baris) >= max(1, min(int(jumlah or 10), MAKS_BARIS_CUSTOM)):
            break
    return baris


def _kumpul_threads_pengikut_sendiri(kota: str | None, jumlah: int,
                                     cek=None, kemajuan=None,
                                     account_id: str | None = None
                                     ) -> list[dict]:
    """Pengikut akun Threads SENDIRI -> baris kanonis (R44).

    `threads-cli followers` tanpa --user-id = follower akun yang
    ditautkan (default akun sendiri di help CLI)."""
    akun_cli = account_id or THREADS_ACCOUNT_ID
    data = _jalan_cli(["threads-cli", "followers",
                       "--account-id", akun_cli,
                       "--first", str(max(1, min(int(jumlah or 10),
                                                 MAKS_BARIS_CUSTOM)))])
    entri = data.get("followers") or data.get("users") or data.get("data") or []
    baris = []
    for e in entri[:MAKS_BARIS_CUSTOM]:
        if cek:
            cek()
        uname = _ambil_username(e)
        if not uname:
            continue
        try:
            prof = _jalan_cli(["threads-cli", "user-profile",
                               "--account-id", akun_cli,
                               "--username", uname])
            daftar = prof.get("profiles") or prof.get("users") or []
            profil = daftar[0] if daftar else {}
        except SystemExit:
            profil = {}
        profil.setdefault("username", uname)
        profil.setdefault("name", e.get("full_name") or e.get("name") or uname)
        baris.append(_profil_ke_baris(profil, "threads", kota))
        if kemajuan:
            kemajuan(len(baris))
        _jeda_manusia()
    return baris


def _kumpul_fb_lingkaran(kota: str | None, jumlah: int,
                         cek=None, kemajuan=None) -> list[dict]:
    """Teman Facebook akun SENDIRI -> baris kanonis (R44).

    `facebook-cli me friends` = lingkaran sendiri (spike 4 Des: FB hanya
    lingkaran sendiri). Teman FB memberi nama + id Facebook saja (tanpa
    telepon) — barisnya belum bisa jadi lead baru sebelum ada nomor
    (R20); enrichment bisa menambah website/email bila profil menautkan
    website. Filter kota/kerja tersedia di CLI tapi tidak dipakai di
    sini — lingkaran diambil apa adanya, lalu filter kontak."""
    data = _fb_cli(["me", "friends"])
    entri = data.get("friends") or data.get("data") or []
    if isinstance(data, list):
        entri = data
    baris = []
    for e in entri[:max(1, min(int(jumlah or 10), MAKS_BARIS_CUSTOM))]:
        if cek:
            cek()
        nama = (e.get("name") or "").strip()
        fid = str(e.get("id") or e.get("fbid") or "")
        if not nama and not fid:
            continue
        baris.append(scrape_mod.normalisasi_lead(
            {"name": nama or "Tanpa nama",
             "sosial": ({"facebook": fid} if fid else {}),
             "kota": kota},
            sumber="facebook", mode="lingkaran-sendiri"))
        if kemajuan:
            kemajuan(len(baris))
    return baris


def _perkaya_dan_saring(baris: list[dict], hanya_email: bool,
                        hanya_nomor: bool, cek=None) -> tuple[list[dict], dict]:
    """Enrichment + filter kontak untuk baris custom scrape (R44).

    Hanya dijalankan bila filter aktif: tiap baris yang belum punya
    kontak yang dicari melewati `enrich.jalankan_langkah` (bio_parse +
    website_crawl — bio -> wa.me/email; website -> crawl halaman utama
    -> email + sosial). Lalu saring: hanya_email -> buang tanpa email;
    hanya_nomor -> buang tanpa nomor WhatsApp (telepon valid R20).
    Tanpa filter aktif = baris dikembalikan apa adanya.
    Return (baris_lolos, ringkasan {terkumpul, diperkaya, tersaring})."""
    if not hanya_email and not hanya_nomor:
        return baris, {"terkumpul": len(baris), "diperkaya": 0,
                       "tersaring": 0}
    import enrich as enrich_mod  # noqa: PLC0415 — lazy, hindari siklus
    diperkaya = 0
    lolos = []
    for b in baris:
        if cek:
            cek()
        butuh = ((hanya_email and not b.get("email"))
                 or (hanya_nomor and not b.get("telepon")))
        if butuh:
            perubahan = enrich_mod.jalankan_langkah(
                b, ["bio_parse", "website_crawl"])
            if perubahan:
                diperkaya += 1
                kerja = dict(b)
                kerja.update(perubahan)
                sosial_baru = dict(b.get("sosial") or {})
                sosial_baru.update(perubahan.get("sosial") or {})
                kerja["sosial"] = sosial_baru
                b = kerja
        if hanya_email and not b.get("email"):
            continue
        if hanya_nomor and not b.get("telepon"):
            continue
        lolos.append(b)
    return lolos, {"terkumpul": len(baris), "diperkaya": diperkaya,
                   "tersaring": len(baris) - len(lolos)}


def _kumpul_custom(params: dict, cek=None, kemajuan=None,
                   account_id: str | None = None) -> tuple[list[dict], dict]:
    """Dispatcher custom scrape -> (baris_lolos_filter, ringkasan).

    params: {channel, target_jenis, keyword?, username?, group_id?,
    kota?, jumlah, hanya_email, hanya_nomor}. Target per channel di
    TARGET_CUSTOM. Grup WA/FB/Telegram TIDAK lewat sini (sudah ada
    kolektor grup R38/R40 + menu /grup); grup FB lewat _kumpul_fb_group
    langsung supaya filter kontak bisa dipakai di grup juga."""
    channel = (params.get("channel") or "").strip()
    target = (params.get("target_jenis") or "").strip()
    kota = params.get("kota") or None
    jumlah = max(1, min(int(params.get("jumlah") or 10), MAKS_BARIS_CUSTOM))
    if channel not in TARGET_CUSTOM:
        raise SystemExit(f"channel custom scrape tidak dikenal: {channel}")
    if target not in TARGET_CUSTOM[channel]:
        raise SystemExit(f"target {target} tidak tersedia untuk {channel} "
                         f"(pilihan: {', '.join(TARGET_CUSTOM[channel])})")
    if channel == "instagram":
        if target == "niche":
            baris = _kumpul_instagram(params.get("keyword") or "", kota,
                                      jumlah, cek=cek, kemajuan=kemajuan,
                                      account_id=account_id)
        elif target == "akun":
            baris = _kumpul_instagram_akun(params.get("username") or "",
                                           kota, jumlah, cek=cek,
                                           kemajuan=kemajuan,
                                           account_id=account_id)
        else:
            baris = _kumpul_instagram_pengikut_sendiri(
                kota, jumlah, cek=cek, kemajuan=kemajuan,
                account_id=account_id)
    elif channel == "threads":
        if target == "niche":
            baris = _kumpul_threads(params.get("keyword") or "", kota,
                                    jumlah, cek=cek, kemajuan=kemajuan,
                                    account_id=account_id)
        elif target == "akun":
            baris = _kumpul_threads_akun(params.get("username") or "",
                                         kota, jumlah, cek=cek,
                                         kemajuan=kemajuan,
                                         account_id=account_id)
        else:
            baris = _kumpul_threads_pengikut_sendiri(
                kota, jumlah, cek=cek, kemajuan=kemajuan,
                account_id=account_id)
    else:  # facebook
        if target == "grup":
            gid = params.get("group_id") or ""
            if not gid:
                raise SystemExit("custom scrape facebook grup butuh group_id")
            baris = _kumpul_fb_group(gid, kota, jumlah, cek=cek,
                                     kemajuan=kemajuan)
        else:
            baris = _kumpul_fb_lingkaran(kota, jumlah, cek=cek,
                                         kemajuan=kemajuan)
    lolos, ringkasan = _perkaya_dan_saring(
        baris, bool(params.get("hanya_email")), bool(params.get("hanya_nomor")),
        cek=cek)
    return lolos, ringkasan


def buat_job_custom(params: dict, akun_operator=None) -> str:
    """Pesan job custom scrape DB (R44) — memesan, langsung kembali.

    Gate anti-ban (ditolak SEBELUM job dipesan, dengan pesan jelas):
    1. channel + target_jenis harus ada di TARGET_CUSTOM;
    2. jumlah 1..200 (di atas 50 wajib konfirmasi volume eksplisit di
       form: params['konfirmasi_volume'] true);
    3. hanya jam aktif 08:00-21:00 WIB;
    4. instagram/threads: akun operator wajib (rotasi B-5 bila tidak
       disebut eksplisit); facebook: sesi CLI akun sendiri.
    Job menyimpan otomatis (simpan_otomatis=True — klik form = perintah
    menjalankan, seperti browse grup R39); hanya baris bertelepon yang
    bisa jadi lead baru (R20)."""
    channel = (params.get("channel") or "").strip()
    target = (params.get("target_jenis") or "").strip()
    if channel not in TARGET_CUSTOM:
        raise ValueError(f"channel custom scrape tidak dikenal: {channel}")
    if target not in TARGET_CUSTOM[channel]:
        raise ValueError(f"target {target} tidak tersedia untuk {channel}")
    jumlah = int(params.get("jumlah") or 10)
    if jumlah < 1 or jumlah > MAKS_BARIS_CUSTOM:
        raise ValueError(f"jumlah custom scrape 1..{MAKS_BARIS_CUSTOM}")
    if jumlah > BATAS_KONFIRMASI_VOLUME and not params.get("konfirmasi_volume"):
        raise ValueError(
            f"volume besar ({jumlah} baris) wajib konfirmasi eksplisit "
            f"di form (centang 'Saya sadar ini volume besar')")
    if not _jam_aktif_custom():
        raise ValueError("custom scrape hanya jam aktif 08:00-21:00 WIB "
                         "(di luar jam itu akun beristirahat — anti-ban)")
    if channel in ("instagram", "threads") and not params.get("keyword") \
            and target == "niche":
        raise ValueError("target niche butuh kata kunci")
    if target == "akun" and not (params.get("username") or "").strip():
        raise ValueError("target @akun butuh username target")
    if channel == "facebook" and target == "grup" \
            and not (params.get("group_id") or "").strip():
        raise ValueError("target grup Facebook butuh group_id")
    akun_id = None
    if channel in ("instagram", "threads"):
        akun_id = selesaikan_akun_job(channel, akun_operator)
    # facebook: sesi CLI akun sendiri (facebook-cli login Patria) —
    # tidak ada akun operator per job.
    job_id = buat_job_db("custom", dict(params, channel=channel,
                                        target_jenis=target,
                                        simpan_otomatis=True),
                         job_jenis="scrape", mode="custom",
                         akun_operator_id=akun_id)
    return job_id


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

SUMBER_DB = ("maps", "instagram", "threads", "tiktok", "wa_group", "fb_group",
             "tg_group", "custom")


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
        mode = ("keyword" if sumber == "maps" else "grup-wa"
                if sumber == "wa_group" else "grup-fb"
                if sumber == "fb_group" else "grup-tg"
                if sumber == "tg_group" else "pencarian-publik"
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


def grup_sudah_di_scrape(sumber: str, group_id: str) -> bool:
    """R39b (vonis Patria 5 Des 2026 ~23:48 WIB): satu grup dianggap sudah
    berhasil di-scrape bila ada job (sumber + group_id) berstatus selesai
    di tabel scrape_jobs. Job gagal/dibatalkan/tidak selesai tidak
    mengunci tombol. WA dan FB dinilai terpisah (sumber bagian dari kunci)
    — group_id yang sama di channel berbeda tidak saling mengunci."""
    try:
        row = db.query_one(
            "SELECT id FROM scrape_jobs WHERE sumber = %s "
            "AND parameter->>'group_id' = %s AND status = 'selesai' LIMIT 1"
            % (db.esc(sumber), db.esc(str(group_id))))
    except SystemExit:
        return False  # DB lama tanpa migrasi 007
    return row is not None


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
    """Simpan baris hasil job DB yang dicentang ke `leads` (B-2 + R20).

    Memakai simpan_lead_kanonis_rinci (kolom handle/bio/pengikut/sosial
    ikut tersimpan; nomor yang sudah ada MELENGKAPI lead itu, bukan
    membuat baris duplikat).
    Return {baru, dilengkapi, ganda, tanpa_telepon, total_baris, sumber,
    dilengkapi_rincian}."""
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
    hasil: dict = {"baru": 0, "dilengkapi": 0, "ganda": 0,
                   "tanpa_telepon": 0, "total_baris": len(pilih),
                   "sumber": job["sumber"], "dilengkapi_rincian": []}
    for b in pilih:
        rinci = scrape_mod.simpan_lead_kanonis_rinci(b)
        hasil[rinci["status"]] += 1
        if rinci["status"] == "dilengkapi":
            hasil["dilengkapi_rincian"].append(
                {"nama": b.get("nama"), "telepon": b.get("telepon"),
                 "field_baru": rinci["field_baru"]})
    _update_progres_db(
        job_id, disimpan={"baru": hasil["baru"],
                          "dilengkapi": hasil["dilengkapi"],
                          "ganda": hasil["ganda"],
                          "tanpa_telepon": hasil["tanpa_telepon"],
                          "dilengkapi_rincian": hasil["dilengkapi_rincian"],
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
        ringkasan_custom: dict = {}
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
        elif sumber in ("wa_group", "fb_group"):
            # R38: group_id di parameter (fallback keyword untuk job lama).
            gid = params.get("group_id") or params.get("keyword") or ""
            baris = _KUMPUL[sumber](gid, params.get("kota") or None,
                                    int(params.get("jumlah") or 10),
                                    cek=cek, kemajuan=kemajuan)
        elif sumber == "custom":
            # R44: dispatcher custom scrape -> baris lolos filter +
            # ringkasan enrichment/filter (dipakai progres + audit).
            baris, ringkasan_custom = _kumpul_custom(
                params, cek=cek, kemajuan=kemajuan,
                account_id=_id_eksternal_job(job))
            _tunggu_jeda_db(job_id)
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
        # R39: simpan otomatis — job dari menu browse grup (/grup) menulis
        # hasil ke DB begitu terkumpul (klik = perintah menjalankan).
        # Hanya baris bertelepon yang bisa jadi lead (R20); baris tanpa
        # telepon dihitung tanpa_telepon (FB) tanpa dipaksa disimpan.
        if params.get("simpan_otomatis"):
            try:
                valid = [i for i, b in enumerate(baris) if b.get("telepon")]
                if valid:
                    disimpan = simpan_hasil_db(job_id, valid)
                    # Baris terkumpul tanpa telepon tidak dipilih untuk
                    # disimpan — tetap hitung sebagai tanpa_telepon supaya
                    # ringkasan cocok dengan jumlah terkumpul.
                    tak_bertelepon = len(baris) - len(valid)
                    if tak_bertelepon:
                        disimpan["tanpa_telepon"] = (
                            disimpan.get("tanpa_telepon", 0) + tak_bertelepon)
                        disimpan["waktu"] = datetime.now(WIB).isoformat()
                        _update_progres_db(job_id, disimpan=disimpan)
                else:
                    _update_progres_db(job_id, disimpan={
                        "baru": 0, "dilengkapi": 0, "ganda": 0,
                        "tanpa_telepon": len(baris),
                        "dilengkapi_rincian": [],
                        "waktu": datetime.now(WIB).isoformat()})
            except Exception as e:  # noqa: BLE001 — galat simpan tampil di UI
                _update_job_db(job_id, status="gagal",
                               selesai=datetime.now(WIB).isoformat(),
                               galat=f"simpan otomatis gagal: "
                                     f"{type(e).__name__}: {e}")
        if sumber == "custom":
            # R44: gabung ringkasan enrichment/filter ke progres disimpan
            # + tulis audit trail (siapa/kapan/channel/target/berapa).
            try:
                progres = (baca_job_db(job_id) or {}).get("progres") or {}
                disimpan = dict(progres.get("disimpan") or {})
                disimpan.update(ringkasan_custom)
                _update_progres_db(job_id, disimpan=disimpan)
                catat_audit_scrape({
                    "job_id": job_id,
                    "channel": params.get("channel"),
                    "target": params.get("target_jenis"),
                    "target_detail": (params.get("keyword")
                                      or params.get("username")
                                      or params.get("group_id") or ""),
                    "jumlah_diminta": int(params.get("jumlah") or 0),
                    "terkumpul": ringkasan_custom.get("terkumpul",
                                                      len(baris)),
                    "diperkaya": ringkasan_custom.get("diperkaya", 0),
                    "tersaring": ringkasan_custom.get("tersaring", 0),
                    "disimpan_baru": disimpan.get("baru", 0),
                    "disimpan_dilengkapi": disimpan.get("dilengkapi", 0),
                    "tanpa_telepon": disimpan.get("tanpa_telepon", 0),
                    "akun_operator_id": job.get("akun_operator_id"),
                    "filter_email": bool(params.get("hanya_email")),
                    "filter_nomor": bool(params.get("hanya_nomor")),
                })
            except Exception:
                pass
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
