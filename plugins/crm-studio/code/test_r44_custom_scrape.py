#!/usr/bin/env python3
"""Uji R44 (custom scrape + impor manual LinkedIn) CRM Studio.

Stdlib unittest atas DB scratch `crm_studio_test` (dibangun ulang oleh
buat_db_test dari test_fase3). Server uji: instans `studio_server.py`
di port 3405 (onboarding + sesi diarahkan ke /tmp supaya state live
tidak tersentuh; audit scrape dialihkan ke /tmp).

Yang diuji: URL pencarian LinkedIn (kata kunci + title + lokasi),
bookmarklet (javascript:, endpoint impor, baca h1), impor_lead
(baru/dilengkapi/ganda/tersaring + pengecualian tanpa-telepon),
gate buat_job_custom (channel/target, cap 200, konfirmasi volume >50,
jam aktif, akun operator), enrichment + filter kontak
(_perkaya_dan_saring — stub enrich), dispatcher custom scrape
(_kumpul_custom — stub CLI), anti-ban (jeda manusia, 429 -> berhenti),
HTTP (/cari-lead memuat form Custom Scrape + LinkedIn; /api/linkedin/cari
-> 303 ke linkedin.com; impor GET/POST; job custom end-to-end via seam
stub SCRAPE_JOBS_STUB_ROWS + audit JSONL).

Uji scrape memakai STUB — tidak ada panggilan live ke platform mana pun.
Jalankan: TZ=Asia/Jakarta python3 code/test_r44_custom_scrape.py
"""
import http.client  # noqa: F401 — simetri dengan test_fase4
import json
import os
import subprocess
import sys
import threading
import time
import unittest
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE))
os.environ["CRM_DB_NAME"] = "crm_studio_test"
os.environ["CRM_AUDIT_SCRAPE_PATH"] = "/tmp/r44-audit-scrape.jsonl"
os.environ["CRM_GRUP_WA_CACHE"] = "/tmp/r44-cache-grup-wa.json"
os.environ["CRM_TELEGRAM_ENV"] = "/tmp/r44-telegram.env"
os.environ["CRM_TELEGRAM_SESSION"] = "/tmp/r44-telegram.session"
os.environ["CRM_TELEGRAM_WIZARD_STATE"] = "/tmp/r44-telegram-wizard.json"

import lisensi  # noqa: E402
lisensi.pasang_lisensi_uji(tier="A", hari=365)
os.environ["STUDIO_TOKEN"] = "TOKEN-UJI-R44"
os.environ["STUDIO_ONBOARDING_PATH"] = "/tmp/r44-onboarding.json"
os.environ["STUDIO_SESI_PATH"] = "/tmp/r44-sesi.json"

import crm_db as db  # noqa: E402
import enrich as enrich_mod  # noqa: E402
import linkedin_import as li_mod  # noqa: E402
import scrape_jobs as jobs_mod  # noqa: E402
from test_fase3 import buat_db_test  # noqa: E402

TEST_DB = "crm_studio_test"
PORT = 3405
URL = f"http://127.0.0.1:{PORT}"
TIMEOUT_HTTP = 60
ONB_UJI = Path("/tmp/r44-onboarding.json")
SESI_UJI = Path("/tmp/r44-sesi.json")
AUDIT_UJI = Path("/tmp/r44-audit-scrape.jsonl")

BARIS_STUB = [
    {"nama": "Kopi Uji", "telepon": "628000000401",
     "email": "halo@kopiuji.id", "website": "https://kopiuji.id",
     "kota": "Surabaya", "alamat": None, "kategori": "kopi",
     "rating": 4.5, "jumlah_ulasan": 10, "latitude": -7.25,
     "longitude": 112.75, "sumber": "instagram", "mode": "custom",
     "handle": "kopiuji", "bio": "Kopi enak", "pengikut": 100,
     "engagement": None},
    {"nama": "Tanpa Telepon", "telepon": None, "email": None,
     "website": None, "kota": "Surabaya", "alamat": None,
     "kategori": "kopi", "rating": None, "jumlah_ulasan": 0,
     "latitude": None, "longitude": None, "sumber": "instagram",
     "mode": "custom", "handle": "tanpatelepon", "bio": None,
     "pengikut": None, "engagement": None},
]


def http_get(path: str):
    req = urllib.request.Request(URL + path)
    with urllib.request.urlopen(req, timeout=TIMEOUT_HTTP) as r:
        return r.status, r.read().decode()


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


_OPENER = urllib.request.build_opener(_NoRedirect)


def http_post(path: str, data: dict | None = None):
    body = urllib.parse.urlencode(data or {}).encode() if data is not None else b""
    req = urllib.request.Request(URL + path, data=body, method="POST")
    try:
        with _OPENER.open(req, timeout=TIMEOUT_HTTP) as r:
            return r.status, r.read().decode(), dict(r.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(), dict(e.headers)


def _tunggu_job(job_id: str, batas_detik: int = 60) -> dict:
    """Tunggu job selesai DAN ringkasan simpan akhir tertulis.

    Status 'selesai' ditulis worker SEBELUM blok simpan otomatis
    (pola lama R39 — ringkasan menyusul <1 detik sesudahnya); menunggu
    status saja memberi progres.disimpan=None (test_37 fase4 mengalami
    hal yang sama). Jadi tunggu sampai disimpan ada / status gagal."""
    t0 = time.time()
    while time.time() - t0 < batas_detik:
        job = jobs_mod.baca_job_db(job_id)
        if job is not None and job.get("status") in (
                "selesai", "gagal", "dibatalkan"):
            progres = job.get("progres") or {}
            if job.get("status") != "selesai" or progres.get("disimpan") is not None:
                # Tulis-dua-kali: simpan_hasil_db menulis disimpan dulu
                # (tanpa_telepon=0), worker lalu menulis lagi dengan
                # tak_bertelepon ditambahkan — jeda 2 dtk supaya yang
                # dibaca adalah nilai AKHIR, bukan tulisan pertama.
                time.sleep(2)
                return jobs_mod.baca_job_db(job_id) or job
        time.sleep(0.5)
    raise AssertionError(f"job {job_id} tidak selesai dalam {batas_detik} dtk")


# ---------------- stub CLI (tanpa panggilan live) ----------------

def _cli_palsu(argv: list[str]) -> dict:
    """Jawaban CLI palsu untuk dispatcher custom scrape."""
    cmd = argv[0]
    if cmd == "instagram-cli" and "account-search" in argv:
        return {"users": [{"username": "kopiuji",
                           "full_name": "Kopi Uji"}]}
    if cmd == "instagram-cli" and "user-profile" in argv:
        return {"profiles": [{"username": "kopiuji", "name": "Kopi Uji",
                              "bio": "Kopi enak. wa.me/628000000401",
                              "website": "https://kopiuji.id",
                              "follower_count": 100}]}
    if cmd == "instagram-cli" and "posts" in argv:
        return {"posts": [{"id": "17890000000000001"}]}
    if cmd == "instagram-cli" and "fetch-post-likers" in argv:
        return {"likers": [{"username": "kopiuji",
                            "full_name": "Kopi Uji"}]}
    if cmd == "instagram-cli" and "fetch-post-comments" in argv:
        return {"comments": []}
    if cmd == "instagram-cli" and "followers" in argv:
        return {"followers": [{"username": "kopiuji",
                               "full_name": "Kopi Uji",
                               "follower_count": 100}]}
    if cmd == "threads-cli" and "search" in argv:
        return {"data": {"searchResults": {"edges": [
            {"node": {"thread": {"thread_items": [
                {"post": {"user": {"username": "kopiuji",
                                   "full_name": "Kopi Uji"}}}]}}}]}}}
    if cmd == "threads-cli" and "user-profile" in argv:
        return {"profiles": [{"username": "kopiuji", "name": "Kopi Uji",
                              "bio": "Kopi enak",
                              "website": "https://kopiuji.id"}]}
    if cmd == "threads-cli" and "followers" in argv:
        return {"followers": [{"username": "kopiuji",
                               "full_name": "Kopi Uji"}]}
    if cmd == "threads-cli" and "profile-threads" in argv:
        return {"data": {"threads": [{"id": "1234567890"}]}}
    if cmd == "threads-cli" and "fetch-post-likers" in argv:
        return {"likers": [{"username": "kopiuji",
                            "full_name": "Kopi Uji"}]}
    if cmd == "threads-cli" and "fetch-post-comments" in argv:
        return {"comments": []}
    raise AssertionError(f"panggilan CLI tak terduga di uji: {argv}")


def _fb_palsu(argv: list[str], timeout: int = 90) -> dict:
    if argv[:2] == ["me", "friends"]:
        return {"friends": [{"id": "100000000000001", "name": "Teman Uji"},
                            {"id": "100000000000002", "name": "Teman Dua"}]}
    if argv[:2] == ["groups", "search"]:
        return {"groups": [{"id": "111", "name": "Grup Uji FB",
                            "member_count": 5,
                            "group_url": "https://facebook.com/groups/111"}]}
    raise AssertionError(f"panggilan FB CLI tak terduga di uji: {argv}")


def _enrich_palsu(lead: dict, langkah: list[str]) -> dict:
    """Enrichment palsu: website kopiuji.id -> email; lainnya kosong."""
    if (lead.get("website") or "") == "https://kopiuji.id":
        return {"email": "halo@kopiuji.id"}
    return {}


class TestR44(unittest.TestCase):
    server_proc: subprocess.Popen | None = None

    @classmethod
    def setUpClass(cls):
        buat_db_test()
        for p in (ONB_UJI, SESI_UJI, AUDIT_UJI):
            p.unlink(missing_ok=True)
        Path("/tmp/r44-cache-grup-wa.json").unlink(missing_ok=True)
        # Satu akun operator IG aktif (rotasi B-5 untuk job custom IG).
        # ON CONFLICT: scratch DB dipakai bersama file uji lain — akun
        # yang sama mungkin sudah disiapkan test_fase4/test_r43.
        db.exec_sql(
            "INSERT INTO akun_operator (channel, handle, nama_tampilan, "
            "status, default_akun, mulai, cap_maks) VALUES ('instagram', "
            "'@patriabicara', 'Patria Bicara', 'aktif', true, "
            "CURRENT_DATE, 1000) "
            "ON CONFLICT (channel, handle) DO NOTHING")
        cls.akun_ig = db.query_scalar(
            "SELECT id FROM akun_operator WHERE channel = 'instagram' "
            "AND handle = '@patriabicara'")
        # Seam uji worker: baris contoh sebagai JSON (worker latar
        # membacanya lewat env — monkeypatch _KUMPUL tidak menembus
        # batas proses worker).
        Path("/tmp/r44-stub-rows.json").write_text(
            json.dumps(BARIS_STUB, ensure_ascii=False))
        os.environ["SCRAPE_JOBS_STUB_ROWS"] = "/tmp/r44-stub-rows.json"
        # Studio uji di port 3405.
        env = dict(os.environ, STUDIO_PORT=str(PORT))
        cls.server_proc = subprocess.Popen(
            [sys.executable, str(BASE / "studio_server.py")],
            env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        t0 = time.time()
        while time.time() - t0 < 30:
            try:
                kode, _ = http_get("/health")
                if kode == 200:
                    break
            except Exception:
                time.sleep(0.5)
        else:
            raise SystemExit("studio uji tidak nyala di port 3405")

    @classmethod
    def tearDownClass(cls):
        if cls.server_proc is not None:
            cls.server_proc.terminate()
            cls.server_proc.wait(timeout=10)
        for p in (ONB_UJI, SESI_UJI):
            p.unlink(missing_ok=True)

    def setUp(self):
        # Stub tanpa efek samping: jeda manusia dimatikan (uji tidak
        # boleh tidur 2-5 dtk per profil); CLI + enrich dipalsukan.
        self._jeda_asli = jobs_mod._jeda_manusia
        jobs_mod._jeda_manusia = lambda: None
        self._cli_asli = jobs_mod._jalan_cli
        jobs_mod._jalan_cli = _cli_palsu
        self._fb_asli = jobs_mod._fb_cli
        jobs_mod._fb_cli = _fb_palsu
        self._enrich_asli = enrich_mod.jalankan_langkah
        enrich_mod.jalankan_langkah = _enrich_palsu

    def tearDown(self):
        jobs_mod._jeda_manusia = self._jeda_asli
        jobs_mod._jalan_cli = self._cli_asli
        jobs_mod._fb_cli = self._fb_asli
        enrich_mod.jalankan_langkah = self._enrich_asli

    # -- test_01: URL pencarian LinkedIn --
    def test_01_url_pencarian_linkedin(self):
        url = li_mod.bangun_url_pencarian("resto", jabatan="Owner",
                                          lokasi="Surabaya")
        self.assertTrue(url.startswith(
            "https://www.linkedin.com/search/results/people/?"))
        q = urllib.parse.parse_qs(urllib.parse.urlparse(url).query)
        self.assertEqual(q["keywords"], ['resto AND "Surabaya"'])
        self.assertEqual(q["title"], ["Owner"])
        self.assertEqual(q["origin"], ["FACETED_SEARCH"])
        # Tanpa lokasi/jabatan: hanya keywords + origin.
        url2 = li_mod.bangun_url_pencarian("kopi")
        q2 = urllib.parse.parse_qs(urllib.parse.urlparse(url2).query)
        self.assertEqual(q2["keywords"], ["kopi"])
        self.assertNotIn("title", q2)
        self.assertNotIn("geoUrn", q2)
        with self.assertRaises(ValueError):
            li_mod.bangun_url_pencarian("   ")

    # -- test_02: bookmarklet --
    def test_02_bookmarklet(self):
        js = li_mod.bookmarklet_js("http://127.0.0.1:3300")
        self.assertTrue(js.startswith("javascript:"))
        self.assertIn("/api/import/linkedin", js)
        self.assertIn("querySelector('h1')", js)
        self.assertIn("window.open", js)
        # Tidak ada fetch/XHR ke linkedin.com di bookmarklet.
        self.assertNotIn("fetch(", js)
        self.assertNotIn("XMLHttpRequest", js)

    # -- test_03: impor_lead baru + ganda + URL tidak valid --
    def test_03_impor_lead_baru_dan_ganda(self):
        data = {"url": "https://www.linkedin.com/in/budi-santoso/?trk=abc",
                "nama": "Budi Santoso", "headline": "Owner Resto",
                "perusahaan": "Resto Budi", "lokasi": "Surabaya"}
        hasil = li_mod.impor_lead(data)
        self.assertEqual(hasil["status"], "baru")
        lead = db.query_one(
            "SELECT * FROM leads WHERE id = %s" % db.esc(hasil["lead_id"]))
        self.assertIsNotNone(lead)
        self.assertIsNone(lead["telepon"])
        self.assertEqual(lead["sumber"], "linkedin")
        self.assertEqual(lead["mode"], "impor-manual")
        self.assertEqual(lead["sosial"]["linkedin"],
                         "https://www.linkedin.com/in/budi-santoso")
        self.assertEqual(lead["nama"], "Budi Santoso")
        self.assertIn("Owner Resto", lead["bio"] or "")
        # Impor ulang URL sama (dengan query berbeda) -> ganda/dilengkapi.
        hasil2 = li_mod.impor_lead(data)
        self.assertIn(hasil2["status"], ("ganda", "dilengkapi"))
        self.assertEqual(hasil2["lead_id"], hasil["lead_id"])
        with self.assertRaises(ValueError):
            li_mod.impor_lead({"url": "https://example.com/in/x",
                               "nama": "X"})
        with self.assertRaises(ValueError):
            li_mod.impor_lead({"url": "https://www.linkedin.com/in/x",
                               "nama": "   "})

    # -- test_04: impor_lead filter kontak + enrichment --
    def test_04_impor_lead_filter_kontak(self):
        # Tanpa website + filter email -> tersaring, tidak tersimpan.
        hasil = li_mod.impor_lead(
            {"url": "https://www.linkedin.com/in/tanpa-email",
             "nama": "Tanpa Email"}, hanya_email=True)
        self.assertEqual(hasil["status"], "tersaring")
        self.assertIsNone(hasil["lead_id"])
        n = db.query_scalar(
            "SELECT COUNT(*) FROM leads WHERE sosial->>'linkedin' = "
            "'https://www.linkedin.com/in/tanpa-email'")
        self.assertEqual(int(n), 0)
        # Dengan website kopiuji.id -> enrichment palsu memberi email.
        hasil2 = li_mod.impor_lead(
            {"url": "https://www.linkedin.com/in/dengan-email",
             "nama": "Dengan Email",
             "website": "https://kopiuji.id"}, hanya_email=True)
        self.assertEqual(hasil2["status"], "baru")
        lead = db.query_one(
            "SELECT * FROM leads WHERE id = %s" % db.esc(hasil2["lead_id"]))
        self.assertEqual(lead["email"], "halo@kopiuji.id")
        # Filter nomor: profil LinkedIn tanpa telepon selalu tersaring.
        hasil3 = li_mod.impor_lead(
            {"url": "https://www.linkedin.com/in/tanpa-nomor",
             "nama": "Tanpa Nomor"}, hanya_nomor=True)
        self.assertEqual(hasil3["status"], "tersaring")

    # -- test_05: gate buat_job_custom --
    def test_05_gate_buat_job_custom(self):
        with self.assertRaises(ValueError):
            jobs_mod.buat_job_custom({"channel": "x", "target_jenis": "niche",
                                      "jumlah": 10})
        with self.assertRaises(ValueError):
            jobs_mod.buat_job_custom({"channel": "instagram",
                                      "target_jenis": "grup", "jumlah": 10})
        with self.assertRaises(ValueError):
            jobs_mod.buat_job_custom({"channel": "instagram",
                                      "target_jenis": "niche",
                                      "keyword": "resto", "jumlah": 201})
        with self.assertRaises(ValueError):
            jobs_mod.buat_job_custom({"channel": "instagram",
                                      "target_jenis": "niche",
                                      "keyword": "resto", "jumlah": 60})
        with self.assertRaises(ValueError):
            jobs_mod.buat_job_custom({"channel": "instagram",
                                      "target_jenis": "akun", "jumlah": 10})
        with self.assertRaises(ValueError):
            jobs_mod.buat_job_custom({"channel": "instagram",
                                      "target_jenis": "niche",
                                      "jumlah": 10})
        # Di luar jam aktif -> ditolak (jam dipalsukan).
        asli = jobs_mod._jam_aktif_custom
        jobs_mod._jam_aktif_custom = lambda skrg=None: False
        try:
            with self.assertRaises(ValueError):
                jobs_mod.buat_job_custom({"channel": "facebook",
                                          "target_jenis": "lingkaran",
                                          "jumlah": 10})
        finally:
            jobs_mod._jam_aktif_custom = asli
        # Jam aktif: facebook lingkaran lolos gate (tanpa akun operator).
        asli = jobs_mod._jam_aktif_custom
        jobs_mod._jam_aktif_custom = lambda skrg=None: True
        try:
            job_id = jobs_mod.buat_job_custom(
                {"channel": "facebook", "target_jenis": "lingkaran",
                 "jumlah": 5})
        finally:
            jobs_mod._jam_aktif_custom = asli
        job = _tunggu_job(job_id)
        self.assertEqual(job["status"], "selesai")
        self.assertEqual(job["sumber"], "custom")
        self.assertEqual(job["mode"], "custom")

    # -- test_06: enrichment + filter kontak --
    def test_06_perkaya_dan_saring(self):
        baris = [
            {"nama": "A", "telepon": None, "email": None,
             "website": "https://kopiuji.id", "sosial": {}},
            {"nama": "B", "telepon": "628000000402", "email": None,
             "website": None, "sosial": {}},
            {"nama": "C", "telepon": None, "email": None,
             "website": None, "sosial": {}},
        ]
        lolos, ring = jobs_mod._perkaya_dan_saring(baris, True, False)
        self.assertEqual(ring["terkumpul"], 3)
        self.assertEqual(ring["diperkaya"], 1)
        self.assertEqual(ring["tersaring"], 2)
        self.assertEqual(len(lolos), 1)
        self.assertEqual(lolos[0]["email"], "halo@kopiuji.id")
        # Tanpa filter: semua lolos, tanpa enrichment.
        lolos2, ring2 = jobs_mod._perkaya_dan_saring(baris, False, False)
        self.assertEqual(len(lolos2), 3)
        self.assertEqual(ring2["diperkaya"], 0)
        # Filter nomor saja.
        lolos3, ring3 = jobs_mod._perkaya_dan_saring(baris, False, True)
        self.assertEqual(len(lolos3), 1)
        self.assertEqual(lolos3[0]["nama"], "B")

    # -- test_07: dispatcher custom scrape (stub CLI) --
    def test_07_kumpul_custom_dispatch(self):
        baris, ring = jobs_mod._kumpul_custom(
            {"channel": "instagram", "target_jenis": "niche",
             "keyword": "kopi", "jumlah": 10})
        self.assertEqual(len(baris), 1)
        self.assertEqual(baris[0]["handle"], "kopiuji")
        self.assertEqual(baris[0]["sumber"], "instagram")
        baris, _ = jobs_mod._kumpul_custom(
            {"channel": "instagram", "target_jenis": "akun",
             "username": "kopiuji", "jumlah": 10})
        self.assertEqual(len(baris), 1)
        self.assertEqual(baris[0]["handle"], "kopiuji")
        baris, _ = jobs_mod._kumpul_custom(
            {"channel": "instagram", "target_jenis": "pengikut_sendiri",
             "jumlah": 10})
        self.assertEqual(len(baris), 1)
        baris, _ = jobs_mod._kumpul_custom(
            {"channel": "threads", "target_jenis": "niche",
             "keyword": "kopi", "jumlah": 10})
        self.assertEqual(len(baris), 1)
        self.assertEqual(baris[0]["sumber"], "threads")
        baris, _ = jobs_mod._kumpul_custom(
            {"channel": "threads", "target_jenis": "pengikut_sendiri",
             "jumlah": 10})
        self.assertEqual(len(baris), 1)
        baris, _ = jobs_mod._kumpul_custom(
            {"channel": "facebook", "target_jenis": "lingkaran",
             "jumlah": 10})
        self.assertEqual(len(baris), 2)
        self.assertEqual(baris[0]["sosial"]["facebook"], "100000000000001")
        with self.assertRaises(SystemExit):
            jobs_mod._kumpul_custom({"channel": "instagram",
                                     "target_jenis": "grup", "jumlah": 10})

    # -- test_08: anti-ban — 429 berhenti, jeda manusia acak --
    def test_08_anti_ban(self):
        self.assertTrue(jobs_mod._cek_dibatasi(
            "Error 429: too many requests"))
        self.assertTrue(jobs_mod._cek_dibatasi("rate limit exceeded"))
        self.assertTrue(jobs_mod._cek_dibatasi("login required"))
        self.assertFalse(jobs_mod._cek_dibatasi("ok"))
        self.assertFalse(jobs_mod._cek_dibatasi(""))
        # _jalan_cli asli menolak keluaran rate-limit sebagai SystemExit
        # (bukan retry): dipalsukan lewat subprocess.
        import subprocess as _sp
        asli_run = _sp.run

        class _R:
            returncode = 1
            stdout = ""
            stderr = "429 Too Many Requests — rate limit"

        _sp.run = lambda *a, **k: _R()
        try:
            with self.assertRaises(SystemExit) as cm:
                self._cli_asli(["instagram-cli", "accounts"])
            self.assertIn("membatasi akun", str(cm.exception))
        finally:
            _sp.run = asli_run
        # Jeda manusia berada di rentang 2-5 detik (diukur kasar: dua
        # panggilan berurutan berjeda, bukan 0 dan bukan >5).
        t0 = time.time()
        self._jeda_asli()
        self._jeda_asli()
        dt = time.time() - t0
        self.assertGreaterEqual(dt, 4.0)
        self.assertLess(dt, 11.0)

    # -- test_09: HTTP — /cari-lead memuat form Custom + LinkedIn --
    def test_09_http_cari_lead(self):
        kode, html = http_get("/cari-lead")
        self.assertEqual(kode, 200)
        self.assertIn("Custom Scrape", html)
        self.assertIn("Hanya simpan yang punya email", html)
        self.assertIn("Hanya simpan yang punya nomor WhatsApp", html)
        self.assertIn("Cari di LinkedIn", html)
        self.assertIn("Impor satu profil (bookmarklet)", html)
        self.assertIn("Impor manual (tempel URL profil)", html)
        self.assertIn("/api/import/linkedin", html)
        self.assertIn("/api/linkedin/cari", html)

    # -- test_10: HTTP — cari LinkedIn + impor GET/POST --
    def test_10_http_linkedin(self):
        kode, _, hdr = http_post("/api/linkedin/cari",
                                 {"keywords": "resto", "lokasi": "Surabaya"})
        self.assertEqual(kode, 303)
        lokasi = hdr.get("Location") or ""
        self.assertTrue(lokasi.startswith(
            "https://www.linkedin.com/search/results/people/?"))
        self.assertIn("keywords=resto", urllib.parse.unquote(lokasi))
        kode, html = http_get(
            "/api/import/linkedin?url="
            "https%3A%2F%2Fwww.linkedin.com%2Fin%2Fhttp-uji&nama=Uji+HTTP")
        self.assertEqual(kode, 200)
        self.assertIn("Impor profil LinkedIn", html)
        self.assertIn("Uji HTTP", html)
        kode, html, _ = http_post("/api/import/linkedin",
                                  {"url": "https://www.linkedin.com/in/http-uji",
                                   "nama": "Uji HTTP",
                                   "headline": "Owner"})
        self.assertEqual(kode, 200)
        self.assertIn("Lead tersimpan", html)
        n = db.query_scalar(
            "SELECT COUNT(*) FROM leads WHERE sosial->>'linkedin' = "
            "'https://www.linkedin.com/in/http-uji'")
        self.assertEqual(int(n), 1)

    # -- test_11: HTTP — job custom end-to-end (stub) + audit --
    def test_11_http_job_custom_dan_audit(self):
        AUDIT_UJI.unlink(missing_ok=True)
        # Baris stub dengan nomor BERBEDA dari test_05 (uji berbagi DB
        # scratch — nomor yang sama akan terhitung ganda, bukan baru).
        baris = [dict(BARIS_STUB[0], telepon="628000000402",
                      email="halo2@kopiuji.id"),
                 dict(BARIS_STUB[1])]
        Path("/tmp/r44-stub-rows.json").write_text(
            json.dumps(baris, ensure_ascii=False))
        kode, _, hdr = http_post("/api/cari-lead/mulai",
                                 {"sumber": "custom",
                                  "channel": "facebook",
                                  "target_jenis": "lingkaran",
                                  "kota": "Surabaya", "jumlah": "5"})
        self.assertEqual(kode, 303)
        job_id = (hdr.get("Location") or "").rsplit("/", 1)[-1]
        self.assertTrue(job_id)
        job = _tunggu_job(job_id)
        self.assertEqual(job["status"], "selesai")
        progres = job.get("progres") or {}
        disimpan = progres.get("disimpan") or {}
        # Baris stub: 1 bertelepon (baru) + 1 tanpa telepon.
        self.assertEqual(disimpan.get("baru"), 1)
        self.assertEqual(disimpan.get("tanpa_telepon"), 1)
        self.assertTrue(AUDIT_UJI.exists())
        entri = [json.loads(b) for b in
                 AUDIT_UJI.read_text(encoding="utf-8").splitlines() if b.strip()]
        cocok = [e for e in entri if e.get("job_id") == job_id]
        self.assertEqual(len(cocok), 1)
        self.assertEqual(cocok[0]["channel"], "facebook")
        self.assertEqual(cocok[0]["target"], "lingkaran")
        self.assertEqual(cocok[0]["disimpan_baru"], 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
