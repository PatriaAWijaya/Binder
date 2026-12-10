#!/usr/bin/env python3
"""Uji Fase 4 (build scrape B-1 s.d. B-10 + S-Sosial-2/3/4) CRM Studio.

Stdlib unittest atas DB scratch `crm_studio_test` (dibangun ulang oleh
buat_db_test dari test_fase3, kini termasuk migrasi 007_fase4).
Server uji: instans `studio_server.py` di port 3401 (onboarding + sesi
diarahkan ke /tmp supaya state live tidak tersentuh).

Yang TIDAK diuji di sini (blokir/vonis): S-Sosial-1 IG CLI (V9),
S-Sosial-5 Apify (V6), S-Sosial-6 X (V7), S-Sosial-7 LinkedIn (dicoret).
B-5 rotasi sisi scrape DIUJI di sini (V5 diputuskan 4 Des 2026). Yang diuji
live: job DB Maps/IG/Threads/TikTok, jeda/lanjut/batal, metering $0,
enrichment preset + pratinjau, flow katalog, mutu sumber, kesiapan kirim,
tool MCP baru, rotasi akun operator.
Jalankan: python3 code/test_fase4_scrape.py
"""
import http.client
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
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE))
os.environ["CRM_DB_NAME"] = "crm_studio_test"

import lisensi  # noqa: E402
# R19: gerbang lisensi (MCP/Studio) + cap tier butuh lisensi aktif —
# uji memakai lisensi sementara tier A (kunci throwaway, bukan produksi).
lisensi.pasang_lisensi_uji(tier="A", hari=365)
os.environ["STUDIO_TOKEN"] = "TOKEN-UJI-F4"
os.environ["STUDIO_ONBOARDING_PATH"] = "/tmp/f4-onboarding.json"
os.environ["STUDIO_SESI_PATH"] = "/tmp/f4-sesi.json"
# R40: berkas wizard Telegram dialihkan ke /tmp supaya uji tidak menyentuh
# kredensial/sesi live (server uji mewarisi env ini).
os.environ["CRM_TELEGRAM_ENV"] = "/tmp/f4-telegram.env"
os.environ["CRM_TELEGRAM_SESSION"] = "/tmp/f4-telegram.session"
os.environ["CRM_TELEGRAM_WIZARD_STATE"] = "/tmp/f4-telegram-wizard.json"

import channels  # noqa: E402
import crm_db as db  # noqa: E402
import enrich as enrich_mod  # noqa: E402
import flows as flows_mod  # noqa: E402
import funnel  # noqa: E402
import intent as intent_mod  # noqa: E402
import scrape as scrape_mod  # noqa: E402
import scrape_jobs as jobs_mod  # noqa: E402
import telegram_wizard as tg_mod  # noqa: E402
from test_fase3 import buat_db_test  # noqa: E402

TEST_DB = "crm_studio_test"
PORT = 3401
URL = f"http://127.0.0.1:{PORT}"
# Batas tunggu klien HTTP uji: 60 dtk (bukan 15). Endpoint bulk
# /api/grup/scrape-semua memesan s.d. 14 job dan tiap buat_job_db
# meluncurkan satu worker — terukur 18,5 dtk dalam keadaan VM berbeban
# (6 Des 2026 ~09:35 WIB, beban 4,36), sehingga timeout 15 dtk
# menggugurkan test_39 padahal redirect 303-nya tetap tiba. Yang
# ditegaskan uji (303 + dilewati= + tidak ada job baru) TIDAK berubah;
# ini bukan pelonggaran asersi, hanya batas tunggu klien.
TIMEOUT_HTTP = 60
ONB_UJI = Path("/tmp/f4-onboarding.json")
SESI_UJI = Path("/tmp/f4-sesi.json")

BARIS_CONTOH = [
    {"nama": "Kopi Pagi", "telepon": "628000000311",
     "email": "halo@kopipagi.id", "website": "https://kopipagi.id",
     "kota": "Surabaya", "alamat": None, "kategori": "kopi",
     "rating": 4.5, "jumlah_ulasan": 120, "latitude": -7.25,
     "longitude": 112.75, "sumber": "maps", "mode": "keyword",
     "handle": None, "bio": None, "pengikut": None, "engagement": None},
    {"nama": "Resto Tanpa Telepon", "telepon": None, "email": None,
     "website": None, "kota": "Surabaya", "alamat": None,
     "kategori": "restoran", "rating": None, "jumlah_ulasan": 0,
     "latitude": None, "longitude": None, "sumber": "maps",
     "mode": "keyword", "handle": None, "bio": None, "pengikut": None,
     "engagement": None},
    {"nama": "Kopi Pagi", "telepon": "628000000311",
     "email": None, "website": None, "kota": "Surabaya", "alamat": None,
     "kategori": "kopi", "rating": None, "jumlah_ulasan": 0,
     "latitude": None, "longitude": None, "sumber": "maps",
     "mode": "keyword", "handle": None, "bio": None, "pengikut": None,
     "engagement": None},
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


def _tunggu_job(job_id: str, status_akhir=("selesai", "gagal", "dibatalkan"),
                batas_detik: int = 60) -> dict:
    t0 = time.time()
    while time.time() - t0 < batas_detik:
        job = jobs_mod.baca_job_db(job_id)
        if job is not None and job["status"] in status_akhir:
            return job
        time.sleep(1)
    raise AssertionError(f"job {job_id} tidak mencapai {status_akhir} "
                         f"dalam {batas_detik} detik")


class _StubSitus(BaseHTTPRequestHandler):
    """Situs contoh untuk website_crawl: satu halaman berisi email."""
    def log_message(self, *args):
        pass

    def do_GET(self):
        isi = (b"<html><body>Hubungi kami di halo@kopipagi.id "
               b"atau kunjungi kami.</body></html>")
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.send_header("Content-Length", str(len(isi)))
        self.end_headers()
        self.wfile.write(isi)


# R40: klien Telethon palsu untuk uji wizard (tanpa jaringan, tanpa login
# live). mode kelas: "ok" | "2fa" | "flood". dialogues/participants diisi
# per uji; kode benar "12345", password 2FA benar "rahasia-2fa".
def _buat_string_sesi_palsu() -> str:
    """String sesi Telethon yang VALID (parse StringSession lolos) dengan
    auth key dummy — dipakai _FakeSesiTelethon.save(). String sembarangan
    gagal di-parse (ValueError 'Not a valid string')."""
    from telethon.crypto import AuthKey
    from telethon.sessions import StringSession
    s = StringSession()
    s.set_dc(2, "127.0.0.1", 443)
    s.auth_key = AuthKey(b"\x01" * 256)
    return s.save()


_STRING_SESI_PALSU = _buat_string_sesi_palsu()


class _FakeSesiTelethon:
    def save(self):
        return _STRING_SESI_PALSU


class _FakePenggunaTelethon:
    def __init__(self, uid, depan, belakang, username, telepon, bot=False):
        self.id = uid
        self.first_name = depan
        self.last_name = belakang
        self.username = username
        self.phone = telepon
        self.bot = bot


class _FakeEntitasGrupTelethon:
    def __init__(self, gid, judul, jumlah):
        self.id = gid
        self.title = judul
        self.participants_count = jumlah


class _FakeDialogTelethon:
    def __init__(self, gid, judul, jumlah):
        self.is_group = True
        self.entity = _FakeEntitasGrupTelethon(gid, judul, jumlah)


class _FakeKodeTerkirim:
    phone_code_hash = "HASH-UJI"


class _FakeKlienTelethon:
    mode = "ok"
    dialogues = []
    participants = []

    def __init__(self, session, api_id, api_hash, timeout=None):
        self.session = _FakeSesiTelethon()
        # Sesi baru dari string tersimpan dianggap sah bila membawa
        # auth key (mirip Telethon asli: sesi tersimpan = sudah login).
        self._sah = bool(getattr(session, "auth_key", None))

    def connect(self):
        return True

    def disconnect(self):
        pass

    def is_user_authorized(self):
        return self._sah

    def send_code_request(self, phone):
        from telethon.errors import FloodWaitError
        if self.mode == "flood":
            raise FloodWaitError(request=None, capture=300)
        return _FakeKodeTerkirim()

    def sign_in(self, phone=None, code=None, password=None,
                phone_code_hash=None):
        from telethon.errors import (PasswordHashInvalidError,
                                     PhoneCodeInvalidError,
                                     SessionPasswordNeededError)
        if password is not None:
            if password == "rahasia-2fa":
                self._sah = True
                return _FakePenggunaTelethon(7, "Patria", "Uji", "patria_uji",
                                            "+6285743232808")
            raise PasswordHashInvalidError(request=None)
        if self.mode == "2fa":
            raise SessionPasswordNeededError(request=None)
        if code != "12345":
            raise PhoneCodeInvalidError(request=None)
        self._sah = True
        return _FakePenggunaTelethon(7, "Patria", "Uji", "patria_uji",
                                     "+6285743232808")

    def get_me(self):
        return _FakePenggunaTelethon(7, "Patria", "Uji", "patria_uji",
                                     "+6285743232808")

    def iter_dialogs(self):
        return list(self.dialogues)

    def get_entity(self, gid):
        for d in self.dialogues:
            if str(d.entity.id) == str(gid):
                return d.entity
        raise ValueError("grup tidak ada")

    def iter_participants(self, entity, limit=None):
        return list(self.participants)[:limit or 100]


class TestFase4Scrape(unittest.TestCase):
    server_proc: subprocess.Popen | None = None
    situs: ThreadingHTTPServer | None = None
    situs_port: int = 0
    lead_ids: dict = {}

    @classmethod
    def setUpClass(cls):
        buat_db_test()
        # R39d: cache daftar grup WA dialihkan ke /tmp supaya stub uji
        # tidak mengotori cache live (server uji mewarisi env ini).
        os.environ["CRM_GRUP_WA_CACHE"] = "/tmp/f4-cache-grup-wa.json"
        Path("/tmp/f4-cache-grup-wa.json").unlink(missing_ok=True)
        # R40: bersihkan berkas wizard Telegram uji.
        for p in ("/tmp/f4-telegram.env", "/tmp/f4-telegram.session",
                  "/tmp/f4-telegram-wizard.json"):
            Path(p).unlink(missing_ok=True)
        for p in (ONB_UJI, SESI_UJI):
            p.unlink(missing_ok=True)
        # Satu segmen uji (skema scratch kosong — campaign butuh segment_id).
        cls.segment_id = db.insert_returning_id(
            "INSERT INTO segments (nama, aturan, jumlah_lead) VALUES "
            "('Segmen Uji F4', '{}'::jsonb, 0) RETURNING id")
        # Lead contoh untuk enrichment + mutu sumber.
        def buat_lead(nama, tel, sumber="maps", handle=None, bio=None,
                      website=None, email=None):
            lid = db.insert_returning_id(
                "INSERT INTO leads (nama, telepon, website, email, kota, "
                "kategori, rating, jumlah_ulasan, sumber, mode, handle, bio) "
                "VALUES (%s, %s, %s, %s, 'Surabaya', 'restoran', 4.5, 100, "
                "%s, 'keyword', %s, %s) RETURNING id"
                % (db.esc(nama), db.esc(tel), db.esc(website),
                   db.esc(email), db.esc(sumber), db.esc(handle),
                   db.esc(bio)))
            db.exec_sql(
                "INSERT INTO lead_stages (lead_id) VALUES (%s) "
                "ON CONFLICT (lead_id) DO NOTHING" % db.esc(lid))
            return lid
        cls.lead_ids["bio_wa"] = buat_lead(
            "Resto Bio", None, handle="resto_bio",
            bio="Resto enak di Surabaya. Pesan via wa.me/628000000302 "
                "atau email halo@restobio.id")
        cls.lead_ids["tanpa_nama"] = buat_lead(
            "Tanpa nama", "628000000303", handle="dapoer_kecombrang")
        cls.lead_ids["web"] = buat_lead(
            "Kopi Web", "628000000304", website=None)
        cls.lead_ids["maps_balas"] = buat_lead(
            "Resto Balas", "628000000305")
        # Satu balasan masuk bertanda intent untuk laporan mutu sumber.
        db.exec_sql(
            "INSERT INTO messages (lead_id, arah, isi, channel, status, "
            "intent) VALUES (%s, 'masuk', 'Saya tertarik, kirim demo dong', "
            "'whatsapp', 'dibalas', 'tertarik')"
            % db.esc(cls.lead_ids["maps_balas"]))
        # Situs stub untuk website_crawl.
        cls.situs = ThreadingHTTPServer(("127.0.0.1", 0), _StubSitus)
        cls.situs_port = cls.situs.server_address[1]
        threading.Thread(target=cls.situs.serve_forever, daemon=True).start()
        db.exec_sql(
            "UPDATE leads SET website = %s WHERE id = %s"
            % (db.esc(f"http://127.0.0.1:{cls.situs_port}/"),
               db.esc(cls.lead_ids["web"])))
        # Flow uji memakai direktori /tmp (bukan data/flows live).
        flows_mod.FLOW_DIR = Path("/tmp/f4-flows")
        # Seam uji worker: baris contoh sebagai JSON (dibaca worker latar
        # lewat env SCRAPE_JOBS_STUB_ROWS — monkeypatch _KUMPUL tidak
        # menembus batas proses worker).
        Path("/tmp/f4-stub-rows.json").write_text(
            json.dumps(BARIS_CONTOH, ensure_ascii=False))
        os.environ["SCRAPE_JOBS_STUB_ROWS"] = "/tmp/f4-stub-rows.json"
        # Studio uji di port 3401.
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
            raise SystemExit("studio uji tidak nyala di port 3401")

    @classmethod
    def tearDownClass(cls):
        if cls.server_proc is not None:
            cls.server_proc.terminate()
            cls.server_proc.wait(timeout=10)
        if cls.situs is not None:
            cls.situs.shutdown()
        for p in (ONB_UJI, SESI_UJI):
            p.unlink(missing_ok=True)

    def setUp(self):
        # R39e: tiap uji mulai tanpa cache daftar grup WA — cache-first
        # tidak boleh membuat uji stub (test_34/test_40/test_42) saling
        # membaca cache uji lain; status cache di-reset juga.
        Path(os.environ["CRM_GRUP_WA_CACHE"]).unlink(missing_ok=True)
        jobs_mod.STATUS_CACHE_GRUP_WA = {
            "dipakai": False, "diperbarui": None, "jumlah": 0,
            "segar": False}

    # ---- B-2: bentuk prospek kanonis ----
    def test_01_normalisasi_lead_kanonis(self):
        maps = scrape_mod.normalisasi_lead(
            {"title": "Kopi Pagi", "phone": "08000000311",
             "website": "https://kopipagi.id", "area": "Surabaya",
             "category": "kopi", "review_rating": "4.5",
             "review_count": "120", "latitude": "-7.25",
             "longitude": "112.75"}, sumber="maps", mode="keyword")
        self.assertEqual(maps["telepon"], "628000000311")
        self.assertEqual(maps["nama"], "Kopi Pagi")
        self.assertEqual(maps["sumber"], "maps")
        self.assertIsNone(maps["handle"])
        ig = scrape_mod.normalisasi_lead(
            {"username": "dk26resto", "name": "DK26 Resto",
             "bio": "Resto Surabaya", "follower_count": 1200},
            sumber="instagram", mode="pencarian-publik")
        self.assertEqual(ig["handle"], "dk26resto")
        self.assertEqual(ig["bio"], "Resto Surabaya")
        self.assertEqual(ig["pengikut"], 1200)
        self.assertIsNone(ig["telepon"])  # tidak dikarang dari ketiadaan

    # ---- B-4: metering adil ----
    def test_02_metering_nol_untuk_sumber_gratis(self):
        meter = scrape_mod.hitung_metering(BARIS_CONTOH, "maps")
        self.assertEqual(meter["pemakaian_terukur"], 2)  # 2 baris bertelepon
        self.assertEqual(meter["biaya_usd"], 0.0)
        self.assertEqual(meter["biaya_per_kontak"], 0.0)
        self.assertIn("$0", meter["penjelasan"])

    # ---- B-1: job DB + worker stub ----
    def test_03_job_db_selesai_dengan_metering(self):
        job_id = jobs_mod.buat_job_db(
            "maps", {"keyword": "kopi", "kota": "Surabaya", "jumlah": 10})
        job = _tunggu_job(job_id)
        self.assertEqual(job["status"], "selesai")
        self.assertEqual(len(job["hasil"]), 3)
        self.assertEqual(job["pemakaian_terukur"], 2)
        self.assertEqual(float(job["biaya_per_kontak"]), 0.0)
        self.assertEqual(job["progres"]["terkumpul"], 3)

    def test_04_job_db_jeda_lanjut(self):
        os.environ["SCRAPE_JOBS_STUB_DELAY"] = "6"
        try:
            job_id = jobs_mod.buat_job_db(
                "maps", {"keyword": "kopi", "kota": "Surabaya", "jumlah": 10})
            t0 = time.time()
            while time.time() - t0 < 20:
                if (jobs_mod.baca_job_db(job_id) or {}).get("status") == "berjalan":
                    break
                time.sleep(0.5)
            jobs_mod.jeda_job_db(job_id)
            self.assertEqual(jobs_mod.baca_job_db(job_id)["status"], "jeda")
            time.sleep(3)
            # Selama jeda, worker menunggu — job belum selesai.
            self.assertNotEqual(
                jobs_mod.baca_job_db(job_id)["status"], "selesai")
            jobs_mod.lanjut_job_db(job_id)
            job = _tunggu_job(job_id)
        finally:
            os.environ.pop("SCRAPE_JOBS_STUB_DELAY", None)
        self.assertEqual(job["status"], "selesai")

    def test_05_job_db_batal(self):
        os.environ["SCRAPE_JOBS_STUB_DELAY"] = "30"
        try:
            job_id = jobs_mod.buat_job_db(
                "maps", {"keyword": "kopi", "kota": "Surabaya", "jumlah": 10})
            time.sleep(2)
            job = jobs_mod.batalkan_job_db(job_id)
        finally:
            os.environ.pop("SCRAPE_JOBS_STUB_DELAY", None)
        self.assertEqual(job["status"], "dibatalkan")
        time.sleep(1)
        self.assertEqual(
            jobs_mod.baca_job_db(job_id)["status"], "dibatalkan")

    def test_06_validate_dan_simpan_hasil_db(self):
        job_id = jobs_mod.buat_job_db(
            "maps", {"keyword": "kopi", "kota": "Surabaya", "jumlah": 10})
        _tunggu_job(job_id)
        val = jobs_mod.scrape_validate_db(job_id)
        self.assertEqual(val["total"], 3)
        self.assertEqual(val["ganda"], 1)          # telepon sama 2x
        self.assertEqual(val["tanpa_telepon"], 1)
        self.assertEqual(val["valid"], 1)
        hasil = jobs_mod.simpan_hasil_db(job_id, [0, 1, 2])
        self.assertEqual(hasil["baru"], 1)
        self.assertEqual(hasil["ganda"], 1)
        self.assertEqual(hasil["tanpa_telepon"], 1)
        tersimpan = db.query_one(
            "SELECT handle, bio, pengikut FROM leads WHERE telepon = %s "
            "AND sumber = 'maps'" % db.esc("628000000311"))
        self.assertIsNotNone(tersimpan)

    # ---- B-3: enrichment preset + pratinjau + job ----
    def test_07_preset_tersimpan(self):
        nama = [p["nama"] for p in enrich_mod.daftar_preset()]
        self.assertIn("Resto lengkap", nama)
        self.assertIn("Hemat", nama)
        self.assertEqual(enrich_mod.preset_langkah("Hemat"),
                         ["bio_parse", "tebak_nama"])
        with self.assertRaises(ValueError):
            enrich_mod.preset_langkah("Tidak ada")

    def test_08_pratinjau_tidak_menulis(self):
        prev = enrich_mod.pratinjau(
            "Hemat", lead_ids=[self.lead_ids["bio_wa"],
                               self.lead_ids["tanpa_nama"]])
        self.assertEqual(prev["preset"], "Hemat")
        self.assertEqual(prev["berubah"], 2)
        by_id = {c["lead_id"]: c for c in prev["contoh"]}
        self.assertEqual(by_id[self.lead_ids["bio_wa"]]["perubahan"]["telepon"],
                         "628000000302")
        self.assertEqual(by_id[self.lead_ids["bio_wa"]]["perubahan"]["email"],
                         "halo@restobio.id")
        self.assertEqual(by_id[self.lead_ids["tanpa_nama"]]["perubahan"]["nama"],
                         "Dapoer Kecombrang")
        # Pratinjau tidak menulis: lead bio_wa masih tanpa telepon.
        row = db.query_one(
            "SELECT telepon FROM leads WHERE id = %s"
            % db.esc(self.lead_ids["bio_wa"]))
        self.assertIsNone(row["telepon"])

    def test_09_enrichment_job_menerapkan(self):
        job_id = enrich_mod.mulai_job_enrichment(
            "Hemat", lead_ids=[self.lead_ids["bio_wa"],
                               self.lead_ids["tanpa_nama"]])
        job = _tunggu_job(job_id)
        self.assertEqual(job["status"], "selesai")
        self.assertEqual(job["pemakaian_terukur"], 2)
        row = db.query_one(
            "SELECT telepon, nama FROM leads WHERE id = %s"
            % db.esc(self.lead_ids["bio_wa"]))
        self.assertEqual(row["telepon"], "628000000302")
        row2 = db.query_one(
            "SELECT nama FROM leads WHERE id = %s"
            % db.esc(self.lead_ids["tanpa_nama"]))
        self.assertEqual(row2["nama"], "Dapoer Kecombrang")

    def test_10_website_crawl_dan_verifikasi(self):
        lead = db.query_one(
            "SELECT * FROM leads WHERE id = %s"
            % db.esc(self.lead_ids["web"]))
        perubahan = enrich_mod.jalankan_langkah(
            lead, ["website_crawl", "verifikasi"])
        self.assertEqual(perubahan.get("email"), "halo@kopipagi.id")
        self.assertIn(perubahan.get("status_email"), ("valid", "risky"))
        self.assertEqual(enrich_mod._verifikasi_email("bukan-email"), "invalid")
        # DNS sandbox bisa me-resolve nama apa pun — uji cabang risky
        # dengan getaddrinfo yang dipaksa gagal.
        import socket as _socket
        asli_getaddrinfo = _socket.getaddrinfo
        _socket.getaddrinfo = lambda *a, **k: (_ for _ in ()).throw(
            _socket.gaierror("uji"))
        try:
            self.assertEqual(
                enrich_mod._verifikasi_email("a@tidak-ada-domain-xyz12345.invalid"),
                "risky")
        finally:
            _socket.getaddrinfo = asli_getaddrinfo

    # ---- B-7: katalog flow ----
    def test_11_flow_katalog(self):
        flows = flows_mod.daftar_flow()
        nama = [f["nama"] for f in flows]
        self.assertIn("Cari resto Surabaya", nama)
        flow = flows_mod.baca_flow("Cari resto Surabaya")
        self.assertEqual(flow["sumber"], "maps")
        self.assertEqual(flow["parameter"]["kota"], "Surabaya")
        simpan = flows_mod.simpan_flow({
            "nama": "Uji Flow F4", "sumber": "maps",
            "parameter": {"keyword": "kopi", "kota": "Surabaya",
                          "jumlah": 5},
            "deskripsi": "flow uji", "preset_enrichment": "Hemat"})
        self.assertEqual(simpan["nama"], "Uji Flow F4")
        self.assertIn("Uji Flow F4",
                      [f["nama"] for f in flows_mod.daftar_flow()])

    def test_12_flow_pasang_membuat_job(self):
        job_id = flows_mod.pasang_flow("Cari resto Surabaya")
        job = _tunggu_job(job_id)
        self.assertEqual(job["status"], "selesai")
        self.assertEqual(job["parameter"]["keyword"], "resto")

    # ---- B-8: mutu sumber + label ----
    def test_13_mutu_sumber_dan_label(self):
        self.assertEqual(intent_mod.label_mailerfind("tertarik"), "interested")
        self.assertEqual(intent_mod.label_mailerfind("tanya_harga"), "pricing")
        self.assertEqual(intent_mod.classify("lagi cuti, di luar kota")[0],
                         "out_of_office")
        mutu = scrape_mod.laporan_mutu_sumber(sumber="maps")
        self.assertGreaterEqual(mutu["total_balasan"], 1)
        self.assertGreaterEqual(mutu["ringkasan"].get("interested", 0), 1)
        # out_of_office -> keadaan funnel baru `tunda` (V11 diputuskan
        # 4 Des 2026; bukan lagi fallback Cold + flag).
        hasil = funnel.advance_stage(self.lead_ids["maps_balas"], "reply",
                                     intent="out_of_office")
        self.assertEqual(hasil["ke"], "tunda")
        self.assertTrue(hasil["flag_atensi"])
        # wrong_person dari Tunda -> Cold + flag "data salah", bukan Blokir.
        hasil2 = funnel.advance_dari_label(self.lead_ids["maps_balas"],
                                           "wrong_person")
        self.assertEqual(hasil2["ke"], "cold")

    # ---- B-10: kesiapan kirim ----
    def test_14_kesiapan_kirim_whatsapp(self):
        siap = channels.kesiapan_kirim("whatsapp")
        self.assertTrue(siap["siap"])  # WAHA crm-pilot WORKING (stack hidup)
        akun_wa = db.query_one(
            "SELECT handle FROM akun_operator WHERE channel = 'whatsapp' "
            "AND default_akun")
        self.assertEqual(siap["akun"]["handle"], akun_wa["handle"])
        self.assertIn("terpakai", siap["cap"])
        siap_ig, alasan = channels.pengirim_siap_untuk_campaign(
            self._buat_campaign("instagram"))
        self.assertFalse(siap_ig)
        # R43 (vonis 7 Des 2026 ~10:01 WIB): penautan IG sudah 1 klik
        # (V9 dicabut khusus penautan), tapi jalur kirim DM IG lewat
        # campaign BELUM dibangun — tertaut != siap kirim.
        self.assertIn("belum dibangun", alasan)

    def _buat_campaign(self, channel: str) -> str:
        cid = db.insert_returning_id(
            "INSERT INTO campaigns (nama, segment_id, channel, status, "
            "aturan) VALUES (%s, %s, %s, 'draft', "
            "'{\"batch_disetujui\": true}'::jsonb) RETURNING id"
            % (db.esc(f"Uji F4 {channel}"), db.esc(self.segment_id),
               db.esc(channel)))
        return cid

    # ---- B-6: tool MCP baru ----
    def test_15_mcp_tools_plugin_crm_scrape(self):
        reqs = [
            {"jsonrpc": "2.0", "id": 1, "method": "initialize",
             "params": {"protocolVersion": "2024-11-05", "capabilities": {},
                        "clientInfo": {"name": "uji", "version": "1"}}},
            {"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}},
        ]
        env = dict(os.environ)
        proc = subprocess.run(
            [sys.executable, str(BASE / "mcp_server.py"),
             "--plugin", "crm-scrape"],
            input="\n".join(json.dumps(r) for r in reqs) + "\n",
            text=True, capture_output=True, timeout=60, env=env)
        baris = [json.loads(x) for x in proc.stdout.splitlines() if x.strip()]
        tools = baris[1]["result"]["tools"]
        nama = {t["name"] for t in tools}
        for wajib in ("scrape_start", "scrape_status", "scrape_pause",
                      "scrape_resume", "scrape_cancel", "scrape_validate",
                      "scrape_pemakaian", "scrape_social",
                      "enrichment_start", "enrichment_preview",
                      "enrichment_cancel", "enrichment_preset",
                      "flow_daftar", "flow_pasang", "flow_simpan",
                      "mutu_sumber", "scrape_maps", "import_csv"):
            self.assertIn(wajib, nama)

    # ---- S-Sosial-3: parser TikTok (fixture, tanpa jaringan) ----
    def test_16_parse_profil_tiktok(self):
        html = ('<html><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" '
                'type="application/json">'
                + json.dumps({"__DEFAULT_SCOPE__": {
                    "webapp.user-detail": {"userInfo": {
                        "user": {"uniqueId": "gojekindonesia",
                                 "nickname": "Gojek Indonesia",
                                 "signature": "Bersama, #PastiAdaJalan",
                                 "bioLink": {"link": "https://www.gojek.com/"},
                                 "verified": True, "privateAccount": False},
                        "stats": {"followerCount": 1200000,
                                  "followingCount": 65}}}}})
                + '</script></html>')
        profil = jobs_mod.parse_profil_tiktok(html)
        self.assertIsNotNone(profil)
        self.assertEqual(profil["username"], "gojekindonesia")
        self.assertEqual(profil["website"], "https://www.gojek.com/")
        self.assertEqual(profil["follower_count"], 1200000)
        self.assertIsNone(jobs_mod.parse_profil_tiktok("<html></html>"))

    # ---- Studio HTTP: B-7/B-9/B-10 tampil + job TikTok live ----
    def test_17_studio_cari_lead_dan_onboarding(self):
        kode, isi = http_get("/cari-lead")
        self.assertEqual(kode, 200)
        self.assertIn("Cari resto Surabaya", isi)
        self.assertIn("TikTok", isi)
        self.assertIn("Perkaya lead", isi)
        kode, isi = http_get("/onboarding?langkah=2")
        self.assertEqual(kode, 200)
        self.assertIn("Tujuanmu memakai Studio", isi)
        self.assertIn("Hasilnya nanti mau dipakai", isi)
        kode, _, _ = http_post("/api/onboarding/langkah2", {
            "nama_usaha": "Warung Uji F4", "kategori": "Kuliner",
            "kota": "Surabaya", "tujuan": "cari pelanggan baru",
            "alat_ekspor": "kirim ke campaign"})
        self.assertEqual(kode, 303)
        onb = json.loads(ONB_UJI.read_text())
        self.assertEqual(onb["tujuan"], "cari pelanggan baru")
        self.assertEqual(onb["alat_ekspor"], "kirim ke campaign")

    def test_18_studio_job_tiktok_live(self):
        # Job TikTok ini memakai fetch live (bukan stub): pindahkan dulu
        # berkas stub supaya worker tidak memakainya, lalu kembalikan.
        stub = Path("/tmp/f4-stub-rows.json")
        cadangan = Path("/tmp/f4-stub-rows.bak.json")
        stub.rename(cadangan)
        try:
            kode, _, headers = http_post("/api/cari-lead/mulai", {
                "sumber": "tiktok", "usernames": "gojekindonesia",
                "kota": "Surabaya"})
            self.assertEqual(kode, 303)
            job_id = headers["Location"].rsplit("/cari-lead/", 1)[-1]
            job = _tunggu_job(job_id, batas_detik=90)
        finally:
            cadangan.rename(stub)
        self.assertEqual(job["status"], "selesai")
        self.assertEqual(len(job["hasil"]), 1)
        self.assertEqual(job["hasil"][0]["handle"], "gojekindonesia")
        self.assertEqual(float(job["biaya_per_kontak"]), 0.0)
        kode, isi = http_get(f"/cari-lead/{job_id}")
        self.assertEqual(kode, 200)
        self.assertIn("Biaya per kontak", isi)
        self.assertIn("Kesiapan kirim", isi)

    def test_19_studio_start_ditolak_tanpa_pengirim(self):
        cid = self._buat_campaign("instagram")
        kode, isi, _ = http_post(f"/api/campaigns/{cid}/start", {})
        self.assertEqual(kode, 200)
        # R43: IG tertaut tapi jalur kirim DM belum dibangun.
        self.assertIn("belum dibangun", isi)
        self.assertIn("Belum bisa jalan", isi)

    # ---- B-5: rotasi + caps akun operator, sisi scrape (V5 diputuskan) ----
    def _buat_akun_uji(self, channel, handle, status="aktif",
                       mulai="2026-11-01", cap_maks=100,
                       id_eksternal=None):
        akun_id = db.insert_returning_id(
            "INSERT INTO akun_operator (channel, handle, nama_tampilan, "
            "status, default_akun, mulai, cap_maks, id_eksternal) VALUES "
            "(%s, %s, %s, %s, FALSE, date %s, %d, %s) RETURNING id"
            % (db.esc(channel), db.esc(handle), db.esc(handle),
               db.esc(status), db.esc(mulai), cap_maks,
               db.esc(id_eksternal) if id_eksternal else "NULL"))
        self.addCleanup(
            db.exec_sql,
            "DELETE FROM akun_operator WHERE id = %s" % db.esc(akun_id))
        return akun_id

    def _bekukan_akun_seed(self, channel):
        """Set status akun seed channel itu ke 'putus' sementara (DB uji
        saja), supaya rotasi hanya melihat akun uji. Dikembalikan di akhir
        via addCleanup."""
        db.exec_sql(
            "UPDATE akun_operator SET status = 'putus' WHERE channel = %s "
            "AND handle IN ('@patriabicara', '@ini.patria')"
            % db.esc(channel))
        self.addCleanup(
            db.exec_sql,
            "UPDATE akun_operator SET status = 'aktif' WHERE channel = %s "
            "AND handle IN ('@patriabicara', '@ini.patria')"
            % db.esc(channel))

    def _buat_job_selesai(self, sumber, akun_id, jumlah_baris):
        """Job DB selesai dengan `jumlah_baris` baris hasil (untuk
        menghitung pemakaian scrape hari ini)."""
        hasil = [dict(BARIS_CONTOH[0], nama=f"Uji {i}",
                      telepon=f"6280000009{i:02d}")
                 for i in range(jumlah_baris)]
        job_id = db.insert_returning_id(
            "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, "
            "status, akun_operator_id, hasil, dibuat) VALUES ('scrape', %s, "
            "'pencarian-publik', '{}'::jsonb, 'selesai', %s, %s, now()) "
            "RETURNING id"
            % (db.esc(sumber), db.esc(akun_id),
               jobs_mod._jsonb_sql(hasil)))
        self.addCleanup(
            db.exec_sql,
            "DELETE FROM scrape_jobs WHERE id = %s" % db.esc(job_id))
        return job_id

    def test_20_rotasi_memilih_akun_paling_ringan(self):
        self._bekukan_akun_seed("instagram")
        a = self._buat_akun_uji("instagram", "@uji-op-a")
        b = self._buat_akun_uji("instagram", "@uji-op-b")
        # Seri 0-0: akun yang dibuat dulu yang dipilih.
        pilih = jobs_mod.pilih_akun_scrape("instagram")
        self.assertEqual(pilih["id"], a)
        # A sudah memakai 3 profil hari ini -> giliran B.
        self._buat_job_selesai("instagram", a, 3)
        pilih = jobs_mod.pilih_akun_scrape("instagram")
        self.assertEqual(pilih["id"], b)
        # B memakai 5 profil -> giliran kembali ke A (3 < 5).
        self._buat_job_selesai("instagram", b, 5)
        pilih = jobs_mod.pilih_akun_scrape("instagram")
        self.assertEqual(pilih["id"], a)
        info = jobs_mod.cap_scrape_akun(a)
        self.assertEqual(info["terpakai"], 3)
        self.assertEqual(info["cap"], 100)
        self.assertTrue(info["boleh"])

    def test_21_rotasi_melewati_akun_cap_dan_putus(self):
        self._bekukan_akun_seed("instagram")
        a = self._buat_akun_uji("instagram", "@uji-op-a", cap_maks=2)
        b = self._buat_akun_uji("instagram", "@uji-op-b")
        c = self._buat_akun_uji("instagram", "@uji-op-c",
                                status="terbatas")
        # A mencapai cap (2/2) -> dilewati; C terbatas -> dilewati.
        self._buat_job_selesai("instagram", a, 2)
        pilih = jobs_mod.pilih_akun_scrape("instagram")
        self.assertEqual(pilih["id"], b)
        info = jobs_mod.cap_scrape_akun(a)
        self.assertFalse(info["boleh"])
        self.assertIn("cap", info["alasan"])
        # Semua tidak bisa dipakai -> None.
        self._buat_job_selesai("instagram", b, 100)
        self.assertIsNone(jobs_mod.pilih_akun_scrape("instagram"))

    def test_22_akun_eksplisit_dihormati_dan_divalidasi(self):
        self._bekukan_akun_seed("instagram")
        a = self._buat_akun_uji("instagram", "@uji-op-a")
        job_id = jobs_mod.buat_job_db(
            "instagram", {"keyword": "kopi", "kota": "Surabaya",
                          "jumlah": 3},
            akun_operator_id=a)
        job = _tunggu_job(job_id)
        self.assertEqual(job["status"], "selesai")
        self.assertEqual(job["akun_operator_id"], a)
        self.assertEqual(len(job["hasil"]), 3)
        with self.assertRaises(ValueError):
            jobs_mod.buat_job_db(
                "instagram", {"keyword": "kopi", "kota": "Surabaya"},
                akun_operator_id="00000000-0000-0000-0000-000000000000")
        putus = self._buat_akun_uji("instagram", "@uji-op-putus",
                                    status="putus")
        with self.assertRaises(ValueError):
            jobs_mod.buat_job_db(
                "instagram", {"keyword": "kopi", "kota": "Surabaya"},
                akun_operator_id=putus)

    def test_23_maps_dan_tiktok_tanpa_akun(self):
        job_id = jobs_mod.buat_job_db(
            "maps", {"keyword": "kopi", "kota": "Surabaya", "jumlah": 3})
        job = _tunggu_job(job_id)
        self.assertEqual(job["status"], "selesai")
        self.assertIsNone(job["akun_operator_id"])
        job_id = jobs_mod.buat_job_db(
            "tiktok", {"usernames": ["gojekindonesia"], "kota": "Surabaya"})
        job = _tunggu_job(job_id)
        self.assertEqual(job["status"], "selesai")
        self.assertIsNone(job["akun_operator_id"])

    def test_24_dua_job_berurutan_beda_akun(self):
        # Gate B-5: 2 job dry-run (stub) berurutan memakai akun berbeda.
        self._bekukan_akun_seed("instagram")
        a = self._buat_akun_uji("instagram", "@uji-op-a")
        b = self._buat_akun_uji("instagram", "@uji-op-b")
        job1 = jobs_mod.buat_job_db(
            "instagram", {"keyword": "kopi", "kota": "Surabaya",
                          "jumlah": 3})
        job1 = _tunggu_job(job1)
        self.assertEqual(job1["status"], "selesai")
        self.assertEqual(job1["akun_operator_id"], a)
        job2 = jobs_mod.buat_job_db(
            "instagram", {"keyword": "kopi", "kota": "Surabaya",
                          "jumlah": 3})
        job2 = _tunggu_job(job2)
        self.assertEqual(job2["status"], "selesai")
        self.assertEqual(job2["akun_operator_id"], b)
        self.assertNotEqual(job1["akun_operator_id"],
                            job2["akun_operator_id"])

    def test_25_mcp_scrape_start_dengan_akun(self):
        self._bekukan_akun_seed("instagram")
        a = self._buat_akun_uji("instagram", "@uji-op-a")
        dasar = {"jsonrpc": "2.0", "id": 1, "method": "initialize",
                 "params": {"protocolVersion": "2024-11-05",
                            "capabilities": {},
                            "clientInfo": {"name": "uji", "version": "1"}}}
        panggil = {"jsonrpc": "2.0", "id": 2, "method": "tools/call",
                    "params": {"name": "scrape_start",
                               "arguments": {"sumber": "instagram",
                                             "keyword": "kopi",
                                             "kota": "Surabaya",
                                             "jumlah": 3,
                                             "akun_operator": "@uji-op-a"}}}
        env = dict(os.environ)
        proc = subprocess.run(
            [sys.executable, str(BASE / "mcp_server.py"),
             "--plugin", "crm-scrape"],
            input="\n".join(json.dumps(r) for r in (dasar, panggil)) + "\n",
            text=True, capture_output=True, timeout=60, env=env)
        baris = [json.loads(x) for x in proc.stdout.splitlines()
                 if x.strip()]
        self.assertFalse(baris[1]["result"].get("isError"),
                         baris[1])
        hasil = json.loads(
            baris[1]["result"]["content"][0]["text"])
        job_id = hasil["job_id"]
        self.assertEqual(hasil["akun_operator_id"], a)
        self.assertEqual(hasil["akun"]["handle"], "@uji-op-a")
        job = _tunggu_job(job_id)
        self.assertEqual(job["status"], "selesai")
        self.assertEqual(job["akun_operator_id"], a)
        status = {"jsonrpc": "2.0", "id": 2, "method": "tools/call",
                  "params": {"name": "scrape_status",
                             "arguments": {"job_id": job_id}}}
        proc = subprocess.run(
            [sys.executable, str(BASE / "mcp_server.py"),
             "--plugin", "crm-scrape"],
            input="\n".join(json.dumps(r) for r in (dasar, status)) + "\n",
            text=True, capture_output=True, timeout=60, env=env)
        baris = [json.loads(x) for x in proc.stdout.splitlines()
                 if x.strip()]
        self.assertFalse(baris[1]["result"].get("isError"), baris[1])
        hasil = json.loads(baris[1]["result"]["content"][0]["text"])
        self.assertEqual(hasil["akun"]["handle"], "@uji-op-a")
        self.assertEqual(hasil["akun"]["channel"], "instagram")


    # ---- R20: melengkapi, bukan cuma menambah (5 Des 2026) ----
    def _buat_lead_r20(self, nama, tel=None, sumber="maps", **kolom):
        """Sisip lead langsung ke DB uji + stage Cold. Kolom bebas:
        email, website, alamat, kota, kategori, rating, handle, bio,
        pengikut, sosial (dict). Return id."""
        kolom.setdefault("kota", "Surabaya")
        kolom.setdefault("kategori", "restoran")
        bidang = ["nama", "telepon", "sumber"]
        nilai = [db.esc(nama), db.esc(tel), db.esc(sumber)]
        for k, v in kolom.items():
            bidang.append(k)
            if k == "sosial":
                nilai.append(db.esc(json.dumps(v, ensure_ascii=False))
                             + "::jsonb")
            elif k in ("rating",):
                nilai.append("NULL" if v is None else str(v))
            elif k in ("pengikut",):
                nilai.append("NULL" if v is None else str(int(v)))
            else:
                nilai.append(db.esc(v))
        lid = db.insert_returning_id(
            "INSERT INTO leads (%s) VALUES (%s) RETURNING id"
            % (", ".join(bidang), ", ".join(nilai)))
        db.exec_sql(
            "INSERT INTO lead_stages (lead_id) VALUES (%s) "
            "ON CONFLICT (lead_id) DO NOTHING" % db.esc(lid))
        return lid

    def test_26_melengkapi_lewat_telepon_lintas_sumber(self):
        self._buat_lead_r20("Warung 321", tel="628000000321",
                            alamat="Jl. Lama No. 1")
        ig = scrape_mod.normalisasi_lead(
            {"name": "Warung 321", "username": "warung321",
             "bio": "Warung enak di Surabaya",
             "bio_links": [{"url": "https://warung321.id"}],
             "follower_count": 500},
            sumber="instagram", mode="pencarian-publik")
        ig["telepon"] = "628000000321"
        ig["email"] = "halo@warung321.id"
        rinci = scrape_mod.simpan_lead_kanonis_rinci(ig)
        self.assertEqual(rinci["status"], "dilengkapi")
        self.assertIn("email", rinci["field_baru"])
        self.assertIn("handle", rinci["field_baru"])
        row = db.query_one(
            "SELECT * FROM leads WHERE telepon = '628000000321'")
        self.assertEqual(row["email"], "halo@warung321.id")
        self.assertEqual(row["handle"], "warung321")
        self.assertEqual(row["pengikut"], 500)
        # Alamat yang sudah terisi TIDAK ditimpa; sumber penemu tetap maps.
        self.assertEqual(row["alamat"], "Jl. Lama No. 1")
        self.assertEqual(row["sumber"], "maps")
        self.assertEqual(row["sosial"].get("instagram"), "warung321")
        self.assertEqual(int(db.query_scalar(
            "SELECT count(*) FROM leads WHERE telepon = '628000000321'")), 1)
        # Baris sama persis kedua kalinya -> ganda, bukan dilengkapi lagi.
        self.assertEqual(scrape_mod.simpan_lead_kanonis(ig), "ganda")
        # Maps mengisi rating + koordinat (masih kosong) — alamat tetap.
        maps = scrape_mod.normalisasi_lead(
            {"title": "Warung 321", "phone": "628000000321",
             "address": "Jl. Baru No. 2", "review_rating": "4.9",
             "latitude": "-7.25", "longitude": "112.75"},
            sumber="maps", mode="keyword")
        rinci2 = scrape_mod.simpan_lead_kanonis_rinci(maps)
        self.assertEqual(rinci2["status"], "dilengkapi")
        row = db.query_one(
            "SELECT * FROM leads WHERE telepon = '628000000321'")
        self.assertEqual(row["alamat"], "Jl. Lama No. 1")
        self.assertEqual(float(row["rating"]), 4.9)

    def test_27_tanpa_telepon_cocok_nama_alamat(self):
        self._buat_lead_r20("Warung Tanpa Telpon", tel=None,
                            alamat="Jl. Uji No. 1")
        cocok = scrape_mod.normalisasi_lead(
            {"name": "Warung Tanpa Telpon", "address": "Jl. Uji No. 1",
             "email": "warung@uji.id"}, sumber="instagram",
            mode="pencarian-publik")
        rinci = scrape_mod.simpan_lead_kanonis_rinci(cocok)
        self.assertEqual(rinci["status"], "dilengkapi")
        row = db.query_one(
            "SELECT * FROM leads WHERE nama = 'Warung Tanpa Telpon'")
        self.assertEqual(row["email"], "warung@uji.id")
        self.assertIsNone(row["telepon"])
        asing = scrape_mod.normalisasi_lead(
            {"name": "Tidak Ada", "address": "Jl. Lain No. 9"},
            sumber="instagram", mode="pencarian-publik")
        self.assertEqual(scrape_mod.simpan_lead_kanonis(asing),
                         "tanpa_telepon")

    def test_28_maps_menang_untuk_fakta_tempat_dan_sosial_digabung(self):
        self._buat_lead_r20("Warung 328", tel="628000000328",
                            sumber="threads", alamat="Alamat bio samar",
                            email="lama@x.id",
                            sosial={"threads": "warung328"})
        maps = scrape_mod.normalisasi_lead(
            {"title": "Warung 328", "phone": "628000000328",
             "address": "Jl. Raya No. 10", "review_rating": "4.8",
             "latitude": "-7.26", "longitude": "112.76",
             "website": "https://warung328.id",
             "bio_links": [{"url": "https://instagram.com/warung328"}]},
            sumber="maps", mode="keyword")
        maps["email"] = "baru@x.id"
        rinci = scrape_mod.simpan_lead_kanonis_rinci(maps)
        self.assertEqual(rinci["status"], "dilengkapi")
        row = db.query_one(
            "SELECT * FROM leads WHERE telepon = '628000000328'")
        # Maps menimpa fakta tempat lead non-Maps; email lama dipertahankan.
        self.assertEqual(row["alamat"], "Jl. Raya No. 10")
        self.assertEqual(float(row["rating"]), 4.8)
        self.assertEqual(row["email"], "lama@x.id")
        self.assertEqual(row["sosial"].get("threads"), "warung328")
        self.assertEqual(row["sosial"].get("instagram"), "warung328")

    def test_29_enrichment_sosial_dari_bio(self):
        lid = self._buat_lead_r20(
            "Warung Uji Sosial", tel="628000000341", sumber="instagram",
            handle="warung_uji",
            bio="Follow kami di instagram.com/warunguji "
                "dan tiktok.com/@warunguji ya!")
        prev = enrich_mod.pratinjau("Hemat", lead_ids=[lid])
        perubahan = prev["contoh"][0]["perubahan"]
        self.assertEqual(perubahan.get("sosial"),
                         {"instagram": "warunguji", "tiktok": "warunguji"})
        job_id = enrich_mod.mulai_job_enrichment("Hemat", lead_ids=[lid])
        job = _tunggu_job(job_id)
        self.assertEqual(job["status"], "selesai")
        row = db.query_one("SELECT sosial FROM leads WHERE id = %s"
                           % db.esc(lid))
        self.assertEqual(row["sosial"].get("instagram"), "warunguji")
        self.assertEqual(row["sosial"].get("tiktok"), "warunguji")

    def test_30_impor_csv_gosom_melengkapi(self):
        self._buat_lead_r20("Warung 331", tel="628000000331",
                            alamat="Alamat lama")
        csv_path = Path("/tmp/f4-gosom-lengkapi.csv")
        csv_path.write_text(
            "title,phone,website,area,address,category,review_rating,"
            "review_count,latitude,longitude\n"
            "Warung 331,628000000331,https://warung331.id,Surabaya,"
            "Alamat lama,restoran,4.9,10,-7.25,112.75\n"
            "Warung Baru 332,628000000332,https://warung332.id,Surabaya,"
            "Jl. Baru No. 3,kopi,4.5,20,-7.26,112.76\n",
            encoding="utf-8")
        hasil = scrape_mod.impor_csv_gosom(csv_path, sumber="maps")
        self.assertEqual(hasil["baru"], 1)
        self.assertEqual(hasil["dilengkapi"], 1)
        self.assertEqual(hasil["ganda"], 0)
        self.assertEqual(hasil["tanpa_telepon"], 0)
        self.assertEqual(int(db.query_scalar(
            "SELECT count(*) FROM leads WHERE telepon = '628000000331'")), 1)
        row = db.query_one(
            "SELECT website, rating, alamat FROM leads "
            "WHERE telepon = '628000000331'")
        self.assertEqual(row["website"], "https://warung331.id")
        self.assertEqual(float(row["rating"]), 4.9)
        self.assertEqual(row["alamat"], "Alamat lama")

    def test_31_mutu_sumber_menghitung_dilengkapi(self):
        baris = scrape_mod.normalisasi_lead(
            {"title": "Kopi Pagi", "phone": "628000000311",
             "website": "https://kopipagi.id", "area": "Surabaya",
             "category": "kopi", "review_rating": "4.5",
             "review_count": "120", "latitude": "-7.25",
             "longitude": "112.75"}, sumber="maps", mode="keyword")
        baris["bio"] = "Bio baru dari IG"
        baris["handle"] = "kopipagi"
        baris["pengikut"] = 777
        job_id = db.insert_returning_id(
            "INSERT INTO scrape_jobs (job_jenis, sumber, mode, parameter, "
            "status, hasil) VALUES ('scrape', 'maps', 'keyword', "
            "'{}'::jsonb, 'selesai', %s) RETURNING id"
            % jobs_mod._jsonb_sql([baris]))
        self.addCleanup(
            db.exec_sql,
            "DELETE FROM scrape_jobs WHERE id = %s" % db.esc(job_id))
        hasil = jobs_mod.simpan_hasil_db(job_id, [0])
        self.assertEqual(hasil["dilengkapi"], 1)
        self.assertEqual(hasil["baru"], 0)
        self.assertIn("bio", hasil["dilengkapi_rincian"][0]["field_baru"])
        mutu = scrape_mod.laporan_mutu_sumber(sumber="maps")
        self.assertGreaterEqual(mutu["dilengkapi"], 1)

    # ---- R21: filter Status di tabel Database (5 Des 2026) ----
    def _hitung_status_db(self, status: str) -> int:
        if status in ("cold", "warm", "hot"):
            return int(db.query_scalar(
                "SELECT count(*) FROM leads l JOIN lead_stages ls "
                "ON ls.lead_id = l.id WHERE ls.kategori = %s"
                % db.esc(status)))
        if status == "tidak_valid":
            return int(db.query_scalar(
                "SELECT count(*) FROM leads l JOIN lead_stages ls "
                "ON ls.lead_id = l.id WHERE l.telepon IS NULL "
                "OR l.telepon = '' OR l.telepon !~ '^62[0-9]{8,13}$'"))
        return int(db.query_scalar(
            "SELECT count(*) FROM leads l JOIN lead_stages ls "
            "ON ls.lead_id = l.id"))

    def _hitung_baris_dashboard(self, isi: str) -> int:
        # Satu <span class='stage ...'> per baris lead di tabel Database
        # (R27: kolom Database Dashboard sudah dihapus — hitung ini
        # dipakai untuk /database, bukan Dashboard).
        return isi.count("class='stage stage-")

    def test_32_filter_status_database(self):
        dingin = self._buat_lead_r20("Uji Status Cold", tel="628000000351")
        hangat = self._buat_lead_r20("Uji Status Warm", tel="628000000352")
        db.exec_sql("UPDATE lead_stages SET kategori = 'warm' WHERE lead_id = %s"
                    % db.esc(hangat))
        panas = self._buat_lead_r20("Uji Status Hot", tel="628000000353")
        db.exec_sql("UPDATE lead_stages SET kategori = 'hot' WHERE lead_id = %s"
                    % db.esc(panas))
        self._buat_lead_r20("Uji Status Tanpa Telepon", tel=None)
        tunda = self._buat_lead_r20("Uji Status Tunda", tel="628000000354")
        db.exec_sql("UPDATE lead_stages SET kategori = 'tunda' WHERE lead_id = %s"
                    % db.esc(tunda))
        for status in ("", "cold", "warm", "hot", "tidak_valid"):
            # R27: filter Status pindah ke /database (kolom Database
            # Dashboard sudah dihapus) — uji di sana, bukan di "/".
            kode, isi = http_get("/database?status=" + status
                                 if status else "/database")
            self.assertEqual(kode, 200, status)
            self.assertIn("Tidak valid", isi)
            harap = self._hitung_status_db(status)
            self.assertEqual(self._hitung_baris_dashboard(isi), harap,
                             f"status={status or 'semua'}")
            self.assertIn(f"Menampilkan {harap} dari {harap} lead.", isi)
        # Lead tunda tidak ikut cold/warm/hot/tidak valid — hanya di Semua.
        # Lead tanpa telepon tetap Cold (funnel) DAN "Tidak valid"
        # (tidak bisa di-follow-up) — dua sumbu yang berbeda.
        kode, isi = http_get("/database?status=cold")
        self.assertNotIn("Uji Status Tunda", isi)
        self.assertIn("Uji Status Tanpa Telepon", isi)
        self.assertIn("Uji Status Cold", isi)
        kode, isi = http_get("/database?status=tidak_valid")
        self.assertIn("Uji Status Tanpa Telepon", isi)
        self.assertNotIn("Uji Status Cold", isi)
        self.assertNotIn("Uji Status Tunda", isi)
        kode, isi = http_get("/database?status=warm")
        self.assertIn("Uji Status Warm", isi)
        self.assertNotIn("Uji Status Tanpa Telepon", isi)


    def test_33_telepon_lain_r22(self):
        # R22 (vonis Patria 5 Des 2026 ~11:02 WIB): nomor kedua yang
        # berbeda dari telepon utama disimpan di telepon_lain (migrasi
        # 011) — bukan menimpa telepon utama, bukan baris baru.
        # (a) lengkapi_lead: baris cocok lewat nama+alamat, nomornya
        # berbeda -> nomor baru itu jadi telepon_lain.
        self._buat_lead_r20("Warung 333", tel="628000000333",
                            alamat="Jl. Tiga No. 3")
        cocok = scrape_mod.normalisasi_lead(
            {"name": "Warung 333", "address": "Jl. Tiga No. 3",
             "phone": "628000000334"}, sumber="instagram",
            mode="pencarian-publik")
        rinci = scrape_mod.simpan_lead_kanonis_rinci(cocok)
        self.assertEqual(rinci["status"], "dilengkapi")
        self.assertIn("telepon lain", rinci["field_baru"])
        row = db.query_one(
            "SELECT * FROM leads WHERE telepon = '628000000333'")
        self.assertEqual(row["telepon_lain"], "628000000334")
        self.assertEqual(row["telepon"], "628000000333")
        self.assertEqual(int(db.query_scalar(
            "SELECT count(*) FROM leads WHERE telepon = '628000000333'")), 1)
        # (b) baris yang sama lagi -> ganda, telepon_lain tidak berubah.
        rinci2 = scrape_mod.simpan_lead_kanonis_rinci(cocok)
        self.assertEqual(rinci2["status"], "ganda")
        row = db.query_one(
            "SELECT * FROM leads WHERE telepon = '628000000333'")
        self.assertEqual(row["telepon_lain"], "628000000334")
        # (c) impor CSV fleksibel dengan kolom telepon_lain.
        csv_path = Path("/tmp/f4-telepon-lain.csv")
        csv_path.write_text(
            "nama,telepon,telepon_lain,kota\n"
            "Warung Baru 335,628000000335,628000000336,Surabaya\n",
            encoding="utf-8")
        hasil = scrape_mod.impor_csv_fleksibel(csv_path)
        self.assertEqual(hasil["baru"], 1)
        row = db.query_one(
            "SELECT * FROM leads WHERE telepon = '628000000335'")
        self.assertEqual(row["telepon_lain"], "628000000336")


    # ---- R38: kolektor grup WA (WAHA stub, tanpa jaringan) ----
    def test_34_kolektor_grup_wa(self):
        grup = {"120363000000000001@g.us": {
            "subject": "Grup Uji WA", "size": 5, "desc": "grup uji"}}
        peserta = [
            {"id": "628000000401@lid",
             "phoneNumber": "628000000401@s.whatsapp.net"},
            {"id": "628000000402@lid",
             "phoneNumber": "628000000402@s.whatsapp.net"},
            {"id": "628000000301@lid",
             "phoneNumber": "628000000301@s.whatsapp.net"},
            {"id": "628000000401@lid",
             "phoneNumber": "628000000401@s.whatsapp.net"},
            {"id": "628000000403@lid", "phoneNumber": ""},
        ]

        def waha_stub(path, timeout=30, jeda_ulang=(1, 2)):
            if "participants" in path:
                return peserta
            if "sessions" in path:
                return {"me": {"id": "628000000301@c.us"}}
            return grup

        lama = jobs_mod._waha_get
        jobs_mod._waha_get = waha_stub
        try:
            self.assertEqual(
                [g["nama"] for g in jobs_mod.daftar_grup_wa()],
                ["Grup Uji WA"])
            baris = jobs_mod._kumpul_wa_group(
                "120363000000000001@g.us", None, 50)
            # 5 peserta -> 2 baris: nomor sendiri + duplikat + tanpa nomor
            # dilewati; peserta hanya memberi nomor (nama tidak tersedia).
            self.assertEqual(len(baris), 2)
            self.assertEqual({b["telepon"] for b in baris},
                             {"628000000401", "628000000402"})
            self.assertTrue(all(b["nama"] == "Tanpa nama" for b in baris))
            self.assertTrue(all(b["sumber"] == "wa_group" for b in baris))
            self.assertTrue(all(b.get("asal_grup") == "Grup Uji WA"
                                for b in baris))
            # Pratinjau: satu nomor sudah ada di DB -> sudah_ada 1, baru 1.
            self._buat_lead_r20("Warung 340", tel="628000000401")
            pra = jobs_mod.pratinjau_wa_group(
                "120363000000000001@g.us")
            self.assertEqual(pra["ringkasan"]["total"], 2)
            self.assertEqual(pra["ringkasan"]["valid"], 2)
            self.assertEqual(pra["ringkasan"]["tanpa_telepon"], 0)
            self.assertEqual(pra["ringkasan"]["baru"], 1)
            self.assertEqual(pra["ringkasan"]["sudah_ada"], 1)
            # Simpan: nomor baru -> baris baru dengan asal_grup; nomor lama
            # -> dilengkapi (asal_grup terisi, bukan duplikat).
            baru = next(b for b in baris if b["telepon"] == "628000000402")
            rinci = scrape_mod.simpan_lead_kanonis_rinci(baru)
            self.assertEqual(rinci["status"], "baru")
            row = db.query_one(
                "SELECT * FROM leads WHERE telepon = '628000000402'")
            self.assertEqual(row["asal_grup"], "Grup Uji WA")
            lama_row = next(b for b in baris
                            if b["telepon"] == "628000000401")
            rinci2 = scrape_mod.simpan_lead_kanonis_rinci(lama_row)
            self.assertEqual(rinci2["status"], "dilengkapi")
            self.assertIn("asal grup", rinci2["field_baru"])
            row = db.query_one(
                "SELECT * FROM leads WHERE telepon = '628000000401'")
            self.assertEqual(row["asal_grup"], "Grup Uji WA")
        finally:
            jobs_mod._waha_get = lama

    # ---- R38: kolektor grup FB (facebook-cli stub, tanpa jaringan) ----
    def test_35_kolektor_grup_fb(self):
        def fb_stub(argv, timeout=90):
            if argv[:2] == ["groups", "search"]:
                return {"groups": [{"id": "200000000000001",
                                    "name": "Grup Uji FB",
                                    "member_count": 3,
                                    "group_url": "https://fb.test/g/1"}]}
            if argv[:2] == ["groups", "posts"]:
                return {"data": [{"id": "111"}, {"id": "222"}]}
            if argv[:2] == ["post", "read"]:
                pid = argv[argv.index("--post-id") + 1]
                pemilik = {"111": {"owner_id": "100000000001",
                                   "owner_name": "Penulis Satu",
                                   "username": "penulissatu"},
                           "222": {"owner_id": "100000000003",
                                   "owner_name": "Penulis Tiga",
                                   "username": "penulistiga"}}[pid]
                return {"posts": [pemilik]}
            if argv[:3] == ["post", "comments", "read"]:
                pid = argv[argv.index("--post-id") + 1]
                if pid == "111":
                    return {"data": [{"author_id": "100000000002",
                                      "author_name": "Komentator Dua"}]}
                return {"data": []}
            raise SystemExit(f"stub FB tidak kenal argv: {argv}")

        lama = jobs_mod._fb_cli
        jobs_mod._fb_cli = fb_stub
        try:
            self.assertEqual(
                [g["nama"] for g in jobs_mod.daftar_grup_fb()],
                ["Grup Uji FB"])
            baris = jobs_mod._kumpul_fb_group("200000000000001", None, 5)
            # 2 postingan -> 3 orang (2 penulis + 1 komentator), semua
            # tanpa telepon (FB tidak memberi nomor).
            self.assertEqual(len(baris), 3)
            self.assertEqual({b["nama"] for b in baris},
                             {"Penulis Satu", "Komentator Dua",
                              "Penulis Tiga"})
            self.assertTrue(all(b["sumber"] == "fb_group" for b in baris))
            self.assertTrue(all(not b.get("telepon") for b in baris))
            self.assertTrue(all(b.get("asal_grup") == "Grup Uji FB"
                                for b in baris))
            self.assertEqual({(b.get("sosial") or {}).get("facebook")
                              for b in baris},
                             {"100000000001", "100000000002",
                              "100000000003"})
            pra = jobs_mod.pratinjau_fb_group("200000000000001", 5)
            self.assertEqual(pra["ringkasan"]["total"], 3)
            self.assertEqual(pra["ringkasan"]["valid"], 0)
            self.assertEqual(pra["ringkasan"]["tanpa_telepon"], 3)
            self.assertEqual(pra["ringkasan"]["baru"], 3)
            self.assertEqual(pra["ringkasan"]["sudah_ada"], 0)
        finally:
            jobs_mod._fb_cli = lama

    # ---- R38: tool MCP baru + form Studio ----
    def test_36_mcp_dan_form_grup(self):
        reqs = [
            {"jsonrpc": "2.0", "id": 1, "method": "initialize",
             "params": {"protocolVersion": "2024-11-05", "capabilities": {},
                        "clientInfo": {"name": "uji", "version": "1"}}},
            {"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}},
        ]
        env = dict(os.environ)
        proc = subprocess.run(
            [sys.executable, str(BASE / "mcp_server.py"),
             "--plugin", "crm-scrape"],
            input="\n".join(json.dumps(r) for r in reqs) + "\n",
            text=True, capture_output=True, timeout=60, env=env)
        baris = [json.loads(x) for x in proc.stdout.splitlines() if x.strip()]
        tools = baris[1]["result"]["tools"]
        nama = {t["name"] for t in tools}
        self.assertIn("scrape_wa_group", nama)
        self.assertIn("scrape_fb_group", nama)
        mulai = next(t for t in tools if t["name"] == "scrape_start")
        self.assertIn("wa_group", mulai["inputSchema"]["properties"]
                      ["sumber"]["enum"])
        self.assertIn("fb_group", mulai["inputSchema"]["properties"]
                      ["sumber"]["enum"])
        kode, isi = http_get("/cari-lead")
        self.assertEqual(kode, 200)
        self.assertIn("Grup WhatsApp", isi)
        self.assertIn("Grup Facebook", isi)
        # Kartu Facebook lama ("Segera hadir — pencarian publik") hilang;
        # R40: "penarik anggota grup belum dibangun" hilang total —
        # kartu Grup Telegram kini menautkan ke wizard (sesi belum
        # terhubung di uji ini).
        self.assertNotIn("Segera hadir — pencarian publik", isi)
        self.assertEqual(
            isi.count("Segera hadir — penarik anggota grup belum dibangun"),
            0)
        self.assertIn("Buka wizard Telegram", isi)
        self.assertIn("/telegram-wizard", isi)


    def test_37_simpan_otomatis_menu_grup(self):
        # R39 — job dengan simpan_otomatis (menu browse /grup) menulis
        # hasil ke DB begitu terkumpul, tanpa langkah simpan manual.
        # Baris tanpa telepon tidak disimpan tapi tetap dihitung.
        baris = [
            {"nama": "Tanpa nama", "telepon": "628000000451",
             "sumber": "wa_group", "mode": "grup-wa",
             "asal_grup": "Grup Uji R39"},
            {"nama": "Tanpa nama", "telepon": "628000000452",
             "sumber": "wa_group", "mode": "grup-wa",
             "asal_grup": "Grup Uji R39"},
            {"nama": "Tanpa Telepon", "telepon": None,
             "sumber": "wa_group", "mode": "grup-wa",
             "asal_grup": "Grup Uji R39"},
        ]
        stub = Path("/tmp/f4-stub-rows-grup.json")
        stub.write_text(json.dumps(baris, ensure_ascii=False))
        lama = os.environ.get("SCRAPE_JOBS_STUB_ROWS")
        os.environ["SCRAPE_JOBS_STUB_ROWS"] = str(stub)
        self._buat_akun_uji("whatsapp", "628000000499")
        try:
            sebelum = db.query_one(
                "SELECT count(*) AS j FROM leads")["j"]
            job_id = jobs_mod.buat_job_db(
                "wa_group",
                {"group_id": "120363000000000099@g.us",
                 "keyword": "120363000000000099@g.us",
                 "kota": "Surabaya", "jumlah": 100,
                 "simpan_otomatis": True, "nama_grup": "Grup Uji R39"})
            job = _tunggu_job(job_id)
            self.assertEqual(job["status"], "selesai")
            # Status "selesai" ditulis worker sebelum blok simpan otomatis
            # jalan (simpan_hasil_db mensyaratkan status selesai) — tunggu
            # ringkasan simpan muncul, bukan hanya statusnya.
            # R40: ringkasan ditulis DUA kali (simpan_hasil_db menulis
            # tanpa_telepon 0 dulu, worker lalu menambah tak_bertelepon)
            # — poll harus menunggu nilai AKHIR, bukan tulisan pertama.
            t0 = time.time()
            while time.time() - t0 < 15:
                job = jobs_mod.baca_job_db(job_id)
                d = (job.get("progres") or {}).get("disimpan") or {}
                if d.get("tanpa_telepon") == 1:
                    break
                time.sleep(0.5)
            d = (job.get("progres") or {}).get("disimpan") or {}
            self.assertEqual(d.get("baru"), 2)
            self.assertEqual(d.get("ganda"), 0)
            self.assertEqual(d.get("tanpa_telepon"), 1)
            sesudah = db.query_one(
                "SELECT count(*) AS j FROM leads")["j"]
            self.assertEqual(sesudah - sebelum, 2)
            asal = db.query(
                "SELECT asal_grup FROM leads WHERE telepon IN "
                "('628000000451', '628000000452')")
            self.assertEqual(len(asal), 2)
            self.assertTrue(
                all(r["asal_grup"] == "Grup Uji R39" for r in asal))
        finally:
            if lama is None:
                os.environ.pop("SCRAPE_JOBS_STUB_ROWS", None)
            else:
                os.environ["SCRAPE_JOBS_STUB_ROWS"] = lama

    def test_38_endpoint_browse_grup(self):
        # R39 — POST /api/grup/scrape membuat job simpan_otomatis (303 ke
        # /grup?channel=wa&job=...); job selesai dengan ringkasan simpan.
        kode, isi, hdr = http_post(
            "/api/grup/scrape",
            {"sumber": "wa_group", "group_id": "120363000000000100@g.us"})
        self.assertEqual(kode, 303)
        loc = hdr.get("Location", "")
        self.assertIn("/grup?channel=wa&job=", loc)
        job_id = loc.split("job=", 1)[1]
        job = _tunggu_job(job_id)
        self.assertEqual(job["status"], "selesai")
        # Tunggu ringkasan simpan (lihat test_37: status selesai ditulis
        # sebelum blok simpan otomatis jalan).
        t0 = time.time()
        while time.time() - t0 < 15:
            job = jobs_mod.baca_job_db(job_id)
            if (job.get("progres") or {}).get("disimpan"):
                break
            time.sleep(0.5)
        d = (job.get("progres") or {}).get("disimpan") or {}
        # Stub BARIS_CONTOH sudah tersimpan di test_06: 2 baris bertelepon
        # yang sama -> ganda, 0 baru.
        self.assertEqual(d.get("baru", 0) + d.get("ganda", 0), 2)
        # Sumber tidak dikenal ditolak 400.
        kode, _, _ = http_post("/api/grup/scrape-semua",
                               {"sumber": "telegram"})
        self.assertEqual(kode, 400)
        # Halaman /grup tab Telegram (R40): sesi belum terhubung -> kartu
        # wizard, bukan blocker buntu; tanpa daftar grup palsu.
        kode, isi = http_get("/grup?channel=tg")
        self.assertEqual(kode, 200)
        self.assertIn("Grup Telegram — belum disiapkan", isi)
        self.assertIn("Buka wizard Telegram", isi)
        self.assertIn("/telegram-wizard", isi)
        self.assertNotIn("Scrape grup ini", isi)
    def test_39_tombol_scrape_grup_mati_sesudah_berhasil(self):
        # R39b — helper: job selesai mengunci tombol; job gagal tidak;
        # WA dan FB dinilai terpisah (sumber bagian dari kunci).
        def _sisip_job(sumber, gid, status):
            mode = "grup-wa" if sumber == "wa_group" else "grup-fb"
            db.exec_sql(
                "INSERT INTO scrape_jobs (job_jenis, sumber, mode, "
                "parameter, status) VALUES ('scrape', %s, %s, %s::jsonb, %s)"
                % (db.esc(sumber), db.esc(mode),
                   db.esc(json.dumps({"group_id": gid})),
                   db.esc(status)))
        gid_a = "120363000000000077@g.us"
        gid_b = "120363000000000078@g.us"
        _sisip_job("wa_group", gid_a, "selesai")
        _sisip_job("wa_group", gid_b, "gagal")
        _sisip_job("fb_group", gid_a, "selesai")
        self.assertTrue(jobs_mod.grup_sudah_di_scrape("wa_group", gid_a))
        self.assertFalse(jobs_mod.grup_sudah_di_scrape("wa_group", gid_b))
        self.assertFalse(
            jobs_mod.grup_sudah_di_scrape("wa_group", "tidak-ada"))
        self.assertFalse(jobs_mod.grup_sudah_di_scrape("fb_group", gid_b))
        self.assertTrue(jobs_mod.grup_sudah_di_scrape("fb_group", gid_a))
        # R39c — label kolom Sumber di /database: nama grup_(WA/FB),
        # fallback "Grup WA" bila asal_grup kosong; Maps tetap Google Maps.
        def _lead_grup(nama, tel, sumber, asal):
            lid = db.insert_returning_id(
                "INSERT INTO leads (nama, telepon, sumber, asal_grup, kota, "
                "kategori, mode) VALUES (%s, %s, %s, %s, 'Surabaya', "
                "'restoran', 'grup-wa') RETURNING id"
                % (db.esc(nama), db.esc(tel), db.esc(sumber),
                   db.esc(asal) if asal else "NULL"))
            db.exec_sql(
                "INSERT INTO lead_stages (lead_id) VALUES (%s) "
                "ON CONFLICT (lead_id) DO NOTHING" % db.esc(lid))
            return lid
        _lead_grup("Uji WA", "628000000771", "wa_group", "Grup Uji R39c")
        _lead_grup("Uji FB", "628000000772", "fb_group", "Grup FB Uji")
        _lead_grup("Uji WA Tanpa Asal", "628000000773", "wa_group", None)
        kode, isi = http_get("/database")
        self.assertEqual(kode, 200)
        self.assertIn("Grup Uji R39c_(WA)", isi)
        self.assertIn("Grup FB Uji_(FB)", isi)
        self.assertIn("Grup WA", isi)
        self.assertIn("Google Maps", isi)
        # UI /grup: label baru + tombol mati untuk grup yang sudah selesai.
        # Daftar live dari WAHA; bila WAHA tidak menjawab, bagian UI ini
        # dilewati (logika helper + label sudah dibuktikan di atas).
        try:
            daftar = jobs_mod.daftar_grup_wa()
        except (Exception, SystemExit):
            # SystemExit = galat WAHA (mis. rate-limit tanpa cache) —
            # bukan crash; bagian UI ini dilewati bila WAHA tidak menjawab.
            daftar = []
        if daftar:
            gid0 = str(daftar[0]["id"])
            _sisip_job("wa_group", gid0, "selesai")
            self._buat_akun_uji("whatsapp", "628000000499")
            kode, isi = http_get("/grup")
            self.assertEqual(kode, 200)
            self.assertIn("Scrape Grup", isi)
            self.assertNotIn("Scrape grup ini", isi)
            self.assertIn("btn-nonaktif", isi)
            self.assertIn("title='Sudah di-scrape'", isi)
            # Guard endpoint tunggal: tidak ada job baru, redirect dilewati.
            def _hitung_job(sumber, gid):
                return db.query_one(
                    "SELECT count(*) AS j FROM scrape_jobs WHERE sumber = %s "
                    "AND parameter->>'group_id' = %s"
                    % (db.esc(sumber), db.esc(gid)))["j"]
            sebelum = _hitung_job("wa_group", gid0)
            kode, _, hdr = http_post("/api/grup/scrape", {
                "sumber": "wa_group", "group_id": gid0})
            self.assertEqual(kode, 303)
            self.assertIn("dilewati=", hdr.get("Location", ""))
            self.assertEqual(_hitung_job("wa_group", gid0), sebelum)
            # Scrape-semua melewati grup yang sudah selesai.
            kode, _, hdr = http_post("/api/grup/scrape-semua",
                                     {"sumber": "wa_group"})
            self.assertEqual(kode, 303)
            self.assertIn("dilewati=", hdr.get("Location", ""))
            self.assertEqual(_hitung_job("wa_group", gid0), sebelum)
    def test_40_retry_dan_cache_daftar_grup_wa(self):
        # R39d — retry rate-limit + cache daftar grup WA (semua stub,
        # tanpa panggilan live ke WAHA).
        import io as _io
        import studio_server as srv_mod

        cache_uji = Path(os.environ["CRM_GRUP_WA_CACHE"])
        grup_live = {"120363000000000201@g.us": {
            "subject": "Grup Uji R39d", "size": 4, "desc": "grup uji"}}
        peserta = [
            {"id": "628000000601@lid",
             "phoneNumber": "628000000601@s.whatsapp.net"},
            {"id": "628000000602@lid",
             "phoneNumber": "628000000602@s.whatsapp.net"},
            {"id": "628000000301@lid",
             "phoneNumber": "628000000301@s.whatsapp.net"},
        ]

        class _Resp:
            def __init__(self, payload):
                self._p = payload
            def __enter__(self):
                return self
            def __exit__(self, *a):
                return False
            def read(self):
                return self._p

        # (a) Retry: 2x HTTP 500 rate-overlimit lalu sukses — jeda 60,
        # 120 (R39e: retry panjang, hanya bila tanpa cache).
        panggilan = {"n": 0}
        jeda = []

        def _urlopen_gagal_dulu(req, timeout=30):
            panggilan["n"] += 1
            if panggilan["n"] <= 2:
                raise urllib.error.HTTPError(
                    req.full_url, 500, "err", {},
                    _io.BytesIO(b'{"statusCode":500,'
                                b'"message":"rate-overlimit"}'))
            return _Resp(json.dumps(grup_live).encode())

        lama_open = urllib.request.urlopen
        lama_sleep = time.sleep
        urllib.request.urlopen = _urlopen_gagal_dulu
        time.sleep = lambda s: jeda.append(s)
        try:
            cache_uji.unlink(missing_ok=True)
            daftar = jobs_mod.daftar_grup_wa()
            self.assertEqual([g["nama"] for g in daftar],
                             ["Grup Uji R39d"])
            self.assertEqual(panggilan["n"], 3)
            self.assertEqual(jeda, [60, 120])
            self.assertFalse(jobs_mod.info_cache_grup_wa()["dipakai"])
            # Sukses menulis cache (dipakai uji berikutnya).
            self.assertTrue(cache_uji.exists())
            isi_cache = json.loads(cache_uji.read_text(encoding="utf-8"))
            self.assertEqual(
                [g["nama"] for g in isi_cache["grup"]], ["Grup Uji R39d"])
        finally:
            urllib.request.urlopen = lama_open
            time.sleep = lama_sleep

        # (b) Live gagal total -> cache dipakai; peserta tetap live.
        # R39e: cache dari (a) dibuat BASI dulu (2 jam lalu) supaya jalur
        # yang diuji benar-benar fallback sesudah live gagal — cache
        # segar kini disajikan tanpa memanggil live sama sekali (test_42).
        from datetime import datetime as _dt, timedelta as _td
        isi_cache = json.loads(cache_uji.read_text(encoding="utf-8"))
        isi_cache["diperbarui"] = (
            _dt.now(jobs_mod.WIB) - _td(hours=2)).isoformat()
        cache_uji.write_text(json.dumps(isi_cache, ensure_ascii=False),
                             encoding="utf-8")

        def _waha_cache_saja(path, timeout=30, jeda_ulang=(1, 2)):
            if "participants" in path:
                return peserta
            if "sessions" in path:
                return {"me": {"id": "628000000301@c.us"}}
            raise SystemExit("WAHA /api/crm-pilot/groups HTTP 500: "
                             "rate-overlimit")

        lama_waha = jobs_mod._waha_get
        jobs_mod._waha_get = _waha_cache_saja
        try:
            daftar = jobs_mod.daftar_grup_wa()
            self.assertEqual([g["nama"] for g in daftar],
                             ["Grup Uji R39d"])
            info = jobs_mod.info_cache_grup_wa()
            self.assertTrue(info["dipakai"])
            self.assertEqual(info["jumlah"], 1)
            self.assertTrue(info["diperbarui"])
            # _kumpul memakai nama dari cache, peserta dari live.
            baris = jobs_mod._kumpul_wa_group(
                "120363000000000201@g.us", None, 50)
            self.assertEqual(len(baris), 2)
            self.assertTrue(all(b.get("asal_grup") == "Grup Uji R39d"
                                for b in baris))
            # hal_grup menampilkan daftar cache + catatan waktu.
            isi = srv_mod.hal_grup({"channel": ["wa"]})
            self.assertIn("Grup Uji R39d", isi)
            self.assertIn("Scrape Grup", isi)
            self.assertIn("Daftar terakhir diperbarui", isi)
            self.assertIn("memakai daftar terakhir", isi)
        finally:
            jobs_mod._waha_get = lama_waha

        # (c) Tanpa cache dan live gagal -> galat seperti sebelumnya.
        cache_uji.unlink(missing_ok=True)
        jobs_mod._waha_get = _waha_cache_saja
        try:
            with self.assertRaises(SystemExit):
                jobs_mod.daftar_grup_wa()
        finally:
            jobs_mod._waha_get = lama_waha

    def test_41_wizard_telegram(self):
        # R40 — wizard Telegram 5 langkah + kolektor tg_group + tool ke-39.
        # Semua alur login memakai klien Telethon palsu (CLIENT_CLS);
        # tanpa panggilan live ke Telegram. Berkas wizard uji di /tmp.
        lama_cls = tg_mod.CLIENT_CLS
        tg_mod.CLIENT_CLS = _FakeKlienTelethon
        berkas_wizard = [Path("/tmp/f4-telegram.env"),
                         Path("/tmp/f4-telegram.session"),
                         Path("/tmp/f4-telegram-wizard.json")]
        for p in berkas_wizard:
            p.unlink(missing_ok=True)
        try:
            # (a) Kredensial: format salah ditolak; format benar disimpan
            # mode 600; api_hash TIDAK PERNAH muncul di status publik.
            ok, _ = tg_mod.simpan_kredensial("abc", "zzzz")
            self.assertFalse(ok)
            ok, _ = tg_mod.simpan_kredensial("12345678", "a" * 32)
            self.assertTrue(ok)
            self.assertEqual(tg_mod.status_wizard()["langkah"], 2)
            self.assertTrue(tg_mod.kredensial_tersimpan())
            self.assertEqual(
                oct(berkas_wizard[0].stat().st_mode & 0o777), "0o600")
            self.assertNotIn("a" * 32,
                             json.dumps(tg_mod.status_wizard()))
            # (b) Kirim kode -> langkah 3; nomor dinormalisasi +62.
            ok, _ = tg_mod.kirim_kode("085743232808")
            self.assertTrue(ok)
            st = tg_mod.status_wizard()
            self.assertEqual(st["langkah"], 3)
            self.assertEqual(st["nomor"], "+6285743232808")
            # (c) Kode salah -> galat manusia, tetap langkah 3.
            ok, pesan = tg_mod.verifikasi_kode("00000")
            self.assertFalse(ok)
            self.assertIn("Kode salah", pesan)
            self.assertEqual(tg_mod.status_wizard()["langkah"], 3)
            # (d) Kode benar -> terhubung, langkah 5, sesi tersimpan.
            ok, _ = tg_mod.verifikasi_kode("12345")
            self.assertTrue(ok)
            st = tg_mod.status_wizard()
            self.assertTrue(st["terhubung"])
            self.assertEqual(st["langkah"], 5)
            self.assertEqual(st["akun"]["nama"], "Patria Uji")
            self.assertEqual(berkas_wizard[1].read_text(),
                             _STRING_SESI_PALSU)
            # (e) Putuskan sesi -> langkah 1, berkas sesi terhapus.
            tg_mod.putuskan_sesi()
            self.assertFalse(tg_mod.status_wizard()["terhubung"])
            self.assertFalse(berkas_wizard[1].exists())
            # (f) Alur 2FA: sign-in kode minta password, lalu terhubung.
            _FakeKlienTelethon.mode = "2fa"
            ok, _ = tg_mod.kirim_kode("+6285743232808")
            self.assertTrue(ok)
            ok, pesan = tg_mod.verifikasi_kode("12345")
            self.assertFalse(ok)
            self.assertIn("verifikasi 2 langkah", pesan)
            self.assertEqual(tg_mod.status_wizard()["langkah"], 4)
            ok, pesan = tg_mod.verifikasi_2fa("salah")
            self.assertFalse(ok)
            self.assertIn("Password verifikasi 2 langkah salah", pesan)
            ok, _ = tg_mod.verifikasi_2fa("rahasia-2fa")
            self.assertTrue(ok)
            self.assertTrue(tg_mod.status_wizard()["terhubung"])
            _FakeKlienTelethon.mode = "ok"
            # (g) FloodWait: kirim kode ditolak + waktu tunggu tercatat.
            tg_mod.putuskan_sesi()
            _FakeKlienTelethon.mode = "flood"
            ok, pesan = tg_mod.kirim_kode("+6285743232808")
            self.assertFalse(ok)
            self.assertIn("jeda", pesan)
            self.assertGreater(tg_mod.status_wizard()["tunggu_detik"], 0)
            _FakeKlienTelethon.mode = "ok"
            # (h) Kirim ulang kode maks 1x per langkah.
            ok, _ = tg_mod.kirim_kode("+6285743232808")
            self.assertTrue(ok)
            ok, _ = tg_mod.kirim_ulang_kode()
            self.assertTrue(ok)
            ok, pesan = tg_mod.kirim_ulang_kode()
            self.assertFalse(ok)
            self.assertIn("1x", pesan)
            # (h2) Login lagi (kode benar) supaya kolektor di (i) punya
            # sesi tersimpan — kolektor membuat klien baru dari berkas sesi.
            ok, _ = tg_mod.verifikasi_kode("12345")
            self.assertTrue(ok)
            self.assertTrue(tg_mod.status_wizard()["terhubung"])
            # (i) Kolektor TG: bot dilewati, dedup per id user, tanpa
            # telepon -> sosial t.me, bertelepon -> telepon terisi.
            _FakeKlienTelethon.dialogues = [
                _FakeDialogTelethon(-100123, "Grup Uji TG", 3)]
            _FakeKlienTelethon.participants = [
                _FakePenggunaTelethon(11, "Andi", "", "andi_tg", None),
                _FakePenggunaTelethon(12, "Budi", "S", None, "628000000111"),
                _FakePenggunaTelethon(13, "Bot", "", "bot_tg", None, bot=True),
                _FakePenggunaTelethon(11, "Andi", "", "andi_tg", None),
            ]
            daftar = jobs_mod.daftar_grup_tg()
            self.assertEqual(len(daftar), 1)
            self.assertEqual(daftar[0]["nama"], "Grup Uji TG")
            baris = jobs_mod._kumpul_tg_group("-100123", None, 100)
            self.assertEqual(len(baris), 2)
            self.assertEqual(baris[0].get("sosial", {}).get("telegram"),
                             "t.me/andi_tg")
            self.assertIsNone(baris[0].get("telepon"))
            self.assertEqual(baris[1].get("telepon"), "628000000111")
            self.assertTrue(all(b.get("asal_grup") == "Grup Uji TG"
                                for b in baris))
            self.assertTrue(all(b.get("sumber") == "tg_group"
                                for b in baris))
            pratinjau = jobs_mod.pratinjau_tg_group("-100123", 100)
            self.assertEqual(pratinjau["ringkasan"]["total"], 2)
            self.assertEqual(pratinjau["ringkasan"]["valid"], 1)
            self.assertEqual(pratinjau["ringkasan"]["tanpa_telepon"], 1)
            # (j) MCP: total tool 38 -> 39, scrape_telegram_group ada.
            reqs = [
                {"jsonrpc": "2.0", "id": 1, "method": "initialize",
                 "params": {"protocolVersion": "2024-11-05",
                            "capabilities": {},
                            "clientInfo": {"name": "uji", "version": "1"}}},
                {"jsonrpc": "2.0", "id": 2, "method": "tools/list",
                 "params": {}},
            ]
            proc = subprocess.run(
                [sys.executable, str(BASE / "mcp_server.py")],
                input="\n".join(json.dumps(r) for r in reqs) + "\n",
                text=True, capture_output=True, timeout=60,
                env=dict(os.environ))
            baris_json = [json.loads(x) for x in proc.stdout.splitlines()
                          if x.strip()]
            nama_tools = [t["name"]
                          for t in baris_json[1]["result"]["tools"]]
            self.assertEqual(len(nama_tools), 39)
            self.assertIn("scrape_telegram_group", nama_tools)
            # (k) HTTP: halaman wizard tampil (langkah 1 sesudah putuskan
            # sesi) + tab Telegram /grup menautkan wizard. R43: kredensial
            # masih tersimpan -> langkah 1 menampilkan tombol QR, bukan
            # form my.telegram.org; form itu hanya muncul bila kredensial
            # belum tersimpan.
            tg_mod.putuskan_sesi()
            kode, isi = http_get("/telegram-wizard")
            self.assertEqual(kode, 200)
            self.assertIn("Wizard Telegram", isi)
            self.assertIn("Tampilkan kode QR", isi)
            self.assertIn("Masuk dengan kode login saja", isi)
            berkas_wizard[0].unlink(missing_ok=True)
            tg_mod.reset_wizard()
            kode, isi = http_get("/telegram-wizard")
            self.assertEqual(kode, 200)
            self.assertIn("my.telegram.org", isi)
            self.assertIn("type='password'", isi)
            tg_mod.simpan_kredensial("12345678", "a" * 32)
            kode, isi = http_get("/grup?channel=tg")
            self.assertEqual(kode, 200)
            self.assertIn("Buka wizard Telegram", isi)
            self.assertIn("/telegram-wizard", isi)
        finally:
            tg_mod.CLIENT_CLS = lama_cls
            _FakeKlienTelethon.mode = "ok"
            _FakeKlienTelethon.dialogues = []
            _FakeKlienTelethon.participants = []
            tg_mod.putuskan_sesi()
            for p in berkas_wizard:
                p.unlink(missing_ok=True)


    def test_42_cache_first_daftar_grup_wa(self):
        # R39e — cache-first: cache segar -> 0 panggilan live; cache basi
        # -> 1 panggilan; live gagal + cache ada -> cache tanpa retry;
        # tanpa cache + live gagal -> retry jeda menit (jam palsu, bukan
        # menunggu sungguhan); paksa_live -> 1 panggilan walau cache
        # segar. Semua stub, tanpa panggilan live ke WAHA.
        import io as _io
        import studio_server as srv_mod
        from datetime import datetime as _dt, timedelta as _td

        cache_uji = Path(os.environ["CRM_GRUP_WA_CACHE"])
        grup_cache = [{"id": "120363000000000301@g.us",
                       "nama": "Grup Cache", "jumlah": 7,
                       "deskripsi": "dari cache"}]
        grup_live = {"120363000000000302@g.us": {
            "subject": "Grup Live", "size": 9, "desc": "dari live"}}

        def _tulis_cache(menit_lalu):
            isi = {"diperbarui": (_dt.now(jobs_mod.WIB)
                                  - _td(minutes=menit_lalu)).isoformat(),
                   "grup": grup_cache}
            cache_uji.write_text(json.dumps(isi, ensure_ascii=False),
                                 encoding="utf-8")

        panggilan = {"n": 0, "jeda": []}

        def _waha_hitung(path, timeout=30, jeda_ulang=(1, 2)):
            panggilan["n"] += 1
            panggilan["jeda"].append(jeda_ulang)
            return grup_live

        def _waha_gagal(path, timeout=30, jeda_ulang=(1, 2)):
            panggilan["n"] += 1
            panggilan["jeda"].append(jeda_ulang)
            raise SystemExit("WAHA /api/crm-pilot/groups HTTP 500: "
                             "rate-overlimit")

        lama_waha = jobs_mod._waha_get
        try:
            # (a) Cache segar (5 menit) -> 0 panggilan live, segar=True.
            _tulis_cache(5)
            jobs_mod._waha_get = _waha_hitung
            daftar = jobs_mod.daftar_grup_wa()
            self.assertEqual([g["nama"] for g in daftar], ["Grup Cache"])
            self.assertEqual(panggilan["n"], 0)
            info = jobs_mod.info_cache_grup_wa()
            self.assertTrue(info["dipakai"])
            self.assertTrue(info["segar"])
            # hal_grup: daftar cache + catatan segar + tombol refresh.
            isi = srv_mod.hal_grup({"channel": ["wa"]})
            self.assertIn("Grup Cache", isi)
            self.assertIn("Daftar terakhir diperbarui", isi)
            self.assertIn("daftar dari cache", isi)
            self.assertIn("Muat ulang daftar", isi)
            self.assertIn("/api/grup/muat-ulang", isi)
            # (b) Cache basi (40 menit) + live sukses -> tepat 1 panggilan.
            _tulis_cache(40)
            panggilan["n"] = 0
            panggilan["jeda"] = []
            daftar = jobs_mod.daftar_grup_wa()
            self.assertEqual([g["nama"] for g in daftar], ["Grup Live"])
            self.assertEqual(panggilan["n"], 1)
            self.assertFalse(jobs_mod.info_cache_grup_wa()["dipakai"])
            # Sukses menulis ulang cache (kini segar, berisi Grup Live).
            isi_cache = json.loads(cache_uji.read_text(encoding="utf-8"))
            self.assertEqual([g["nama"] for g in isi_cache["grup"]],
                             ["Grup Live"])
            # (c) Cache basi + live gagal -> cache disajikan, 1 panggilan
            # (tanpa retry), segar=False.
            _tulis_cache(40)
            panggilan["n"] = 0
            panggilan["jeda"] = []
            jobs_mod._waha_get = _waha_gagal
            daftar = jobs_mod.daftar_grup_wa()
            self.assertEqual([g["nama"] for g in daftar], ["Grup Cache"])
            self.assertEqual(panggilan["n"], 1)
            self.assertEqual(panggilan["jeda"], [()])
            info = jobs_mod.info_cache_grup_wa()
            self.assertTrue(info["dipakai"])
            self.assertFalse(info["segar"])
            isi = srv_mod.hal_grup({"channel": ["wa"]})
            self.assertIn("Grup Cache", isi)
            self.assertIn("memakai daftar terakhir", isi)
            # (d) Tanpa cache + live gagal -> retry jeda menit, lalu galat.
            cache_uji.unlink(missing_ok=True)

            def _urlopen_gagal_selalu(req, timeout=30):
                raise urllib.error.HTTPError(
                    req.full_url, 500, "err", {},
                    _io.BytesIO(b'{"statusCode":500,'
                                b'"message":"rate-overlimit"}'))

            lama_open = urllib.request.urlopen
            lama_sleep = time.sleep
            jeda = []
            urllib.request.urlopen = _urlopen_gagal_selalu
            time.sleep = lambda s: jeda.append(s)
            jobs_mod._waha_get = lama_waha
            try:
                with self.assertRaises(SystemExit):
                    jobs_mod.daftar_grup_wa()
                self.assertEqual(jeda, [60, 120])
            finally:
                urllib.request.urlopen = lama_open
                time.sleep = lama_sleep
            # (e) paksa_live dengan cache segar -> tepat 1 panggilan live.
            _tulis_cache(5)
            panggilan["n"] = 0
            jobs_mod._waha_get = _waha_hitung
            daftar = jobs_mod.daftar_grup_wa(paksa_live=True)
            self.assertEqual([g["nama"] for g in daftar], ["Grup Live"])
            self.assertEqual(panggilan["n"], 1)
            # (f) Catatan ?muat_ulang=ok/gagal tampil di hal_grup.
            isi = srv_mod.hal_grup({"channel": ["wa"],
                                    "muat_ulang": ["ok"]})
            self.assertIn("berhasil dimuat ulang", isi)
            isi = srv_mod.hal_grup({"channel": ["wa"],
                                    "muat_ulang": ["gagal"]})
            self.assertIn("Muat ulang live gagal", isi)
        finally:
            jobs_mod._waha_get = lama_waha

    def test_43_enrichment_tanpa_batas(self):
        # Batas 50 dihapus (vonis Patria 6 Des 2026 ~18:56 WIB): job
        # enrichment atas satu sumber memproses SEMUA lead sumber itu,
        # bukan 50 terbaru. Pratinjau tetap 5 lead. Uji dengan 60 lead
        # Maps fiktif (melewati batas lama) + preset Hemat (tanpa
        # jaringan: bio_parse + tebak_nama).
        awal = db.query_one(
            "SELECT count(*) AS n FROM leads WHERE sumber = 'maps'")["n"]
        for i in range(60):
            db.exec_sql(
                "INSERT INTO leads (nama, telepon, sumber, kota, "
                "kategori) VALUES (%s, %s, 'maps', 'Surabaya', "
                "'restoran')"
                % (db.esc(f"Resto Uji Batas {i}"),
                   db.esc(f"628000009{i:03d}")))
        total = db.query_one(
            "SELECT count(*) AS n FROM leads WHERE sumber = 'maps'")["n"]
        self.assertEqual(total, int(awal) + 60)
        self.assertGreater(total, 60)
        # (a) Tanpa batas -> semua lead Maps terambil.
        semua = enrich_mod._ambil_target(sumber="maps", batas=None)
        self.assertEqual(len(semua), total)
        # (b) Default pratinjau tetap 5 lead.
        contoh = enrich_mod._ambil_target(sumber="maps")
        self.assertEqual(len(contoh), 5)
        # (c) Job penuh memproses semua lead — progres target = total.
        job_id = enrich_mod.mulai_job_enrichment("Hemat", sumber="maps")
        job = _tunggu_job(job_id)
        self.assertEqual(job["status"], "selesai")
        progres = job.get("progres") or {}
        self.assertEqual(progres.get("target"), total)
        self.assertEqual(progres.get("terkumpul"), total)


if __name__ == "__main__":
    unittest.main(verbosity=2)
