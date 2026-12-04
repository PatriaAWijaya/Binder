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

import channels  # noqa: E402
import crm_db as db  # noqa: E402
import enrich as enrich_mod  # noqa: E402
import flows as flows_mod  # noqa: E402
import funnel  # noqa: E402
import intent as intent_mod  # noqa: E402
import scrape as scrape_mod  # noqa: E402
import scrape_jobs as jobs_mod  # noqa: E402
from test_fase3 import buat_db_test  # noqa: E402

TEST_DB = "crm_studio_test"
PORT = 3401
URL = f"http://127.0.0.1:{PORT}"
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
    with urllib.request.urlopen(req, timeout=15) as r:
        return r.status, r.read().decode()


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


_OPENER = urllib.request.build_opener(_NoRedirect)


def http_post(path: str, data: dict | None = None):
    body = urllib.parse.urlencode(data or {}).encode() if data is not None else b""
    req = urllib.request.Request(URL + path, data=body, method="POST")
    try:
        with _OPENER.open(req, timeout=15) as r:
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


class TestFase4Scrape(unittest.TestCase):
    server_proc: subprocess.Popen | None = None
    situs: ThreadingHTTPServer | None = None
    situs_port: int = 0
    lead_ids: dict = {}

    @classmethod
    def setUpClass(cls):
        buat_db_test()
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
        self.assertIn("Sambungkan", alasan)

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
        self.assertIn("Sambungkan", isi)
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


if __name__ == "__main__":
    unittest.main(verbosity=2)
