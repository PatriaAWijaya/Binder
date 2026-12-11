#!/usr/bin/env python3
"""Uji Fase 2 (G2) CRM Studio — stdlib unittest atas DB scratch `crm_studio_test`.

Server uji: instans `studio_server.py` di port 3398 + stub Telegram lokal.
Mencakup 6 butir G2 yang dibangun (Tahap 1/3/4/5/9/10); Tahap 8 (Balas)
DIBLOKIR V4 — diuji justru TIDAK adanya tombol Balas.
Jalankan: python3 code/test_g2.py
"""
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
from http.server import ThreadingHTTPServer
from pathlib import Path

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE))
os.environ["CRM_DB_NAME"] = "crm_studio_test"

import crm_db as db  # noqa: E402
import scrape as scrape_mod  # noqa: E402
import scrape_jobs as jobs_mod  # noqa: E402
from test_fase3 import StubHandler, buat_db_test  # noqa: E402

TEST_DB = "crm_studio_test"
PORT = 3398
URL = f"http://127.0.0.1:{PORT}"


def http_get(path: str):
    with urllib.request.urlopen(URL + path, timeout=10) as r:
        return r.status, r.read().decode()


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


_OPENER = urllib.request.build_opener(_NoRedirect)


def http_post(path: str, data: dict | None = None):
    body = urllib.parse.urlencode(data or {}).encode() if data is not None else b""
    req = urllib.request.Request(URL + path, data=body, method="POST")
    try:
        with _OPENER.open(req, timeout=10) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


def seed() -> dict:
    ids = {}

    def buat_lead(nama, tel, stage="cold", tg=None, skor=70):
        lid = db.insert_returning_id(
            "INSERT INTO leads (nama, telepon, telegram_chat_id, kota, kategori, "
            "rating, jumlah_ulasan, sumber, mode, skor) VALUES (%s, %s, %s, "
            "'Surabaya', 'restoran', 4.8, 500, 'maps', 'keyword', %d) RETURNING id"
            % (db.esc(nama), db.esc(tel), db.esc(tg), skor))
        ids[nama] = lid
        db.exec_sql("INSERT INTO lead_stages (lead_id, kategori) VALUES (%s, %s)"
                    % (db.esc(lid), db.esc(stage)))
        return lid

    buat_lead("Kopi G2 Satu", "628000000301")
    buat_lead("Kopi G2 Dua", "628000000302")
    buat_lead("Seafood G2 Tiga", "628000000303")
    buat_lead("Resto G2 Empat", "628000000304")
    buat_lead("Blokir G2 Lima", "628000000305", stage="blokir")
    buat_lead("Warm G2 Enam", "628000000306", stage="warm")
    db.exec_sql(
        "UPDATE lead_stages SET tahap_percakapan = 2, cta = 'kirim contoh' "
        "WHERE lead_id = %s" % db.esc(ids["Warm G2 Enam"]))
    buat_lead("Hot G2 Tujuh", "628000000307", stage="hot")
    buat_lead("TG G2 Delapan", "628000000308", tg="221008")
    buat_lead("TG G2 Sembilan", "628000000309", tg="221009")
    seg = db.insert_returning_id(
        "INSERT INTO segments (nama, aturan) VALUES ('Segmen Uji G2', '{}') "
        "RETURNING id")
    ids["segmen"] = seg
    for nama in ("Kopi G2 Satu", "Kopi G2 Dua", "Seafood G2 Tiga",
                 "Resto G2 Empat"):
        db.exec_sql("INSERT INTO lead_segments (lead_id, segment_id) VALUES (%s, %s)"
                    % (db.esc(ids[nama]), db.esc(seg)))
    camp = db.insert_returning_id(
        "INSERT INTO campaigns (nama, segment_id, channel, channels, aturan, status) "
        "VALUES ('Kampanye Uji G2 Dry', %s, 'whatsapp', ARRAY['whatsapp'], "
        "'{\"batas_harian\": 20}', 'draft') RETURNING id" % db.esc(seg))
    ids["campaign_dry"] = camp
    seg_tg = db.insert_returning_id(
        "INSERT INTO segments (nama, aturan) VALUES ('Segmen Uji G2 TG', '{}') "
        "RETURNING id")
    ids["segmen_tg"] = seg_tg
    for nama in ("TG G2 Delapan", "TG G2 Sembilan"):
        db.exec_sql("INSERT INTO lead_segments (lead_id, segment_id) VALUES (%s, %s)"
                    % (db.esc(ids[nama]), db.esc(seg_tg)))
    camp_kill = db.insert_returning_id(
        "INSERT INTO campaigns (nama, segment_id, channel, channels, aturan, status) "
        "VALUES ('Kampanye Uji G2 Kill', %s, 'telegram', ARRAY['telegram'], "
        "'{\"batas_harian\": 20, \"batch_disetujui\": true}', 'berjalan') RETURNING id"
        % db.esc(seg_tg))
    ids["campaign_kill"] = camp_kill
    return ids


IDS = {}


class TestG2(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        buat_db_test()
        global IDS
        IDS = seed()
        cls.stub = ThreadingHTTPServer(("127.0.0.1", 0), StubHandler)
        cls.stub_port = cls.stub.server_address[1]
        cls.stub_thread = threading.Thread(target=cls.stub.serve_forever,
                                           daemon=True)
        cls.stub_thread.start()
        env = dict(os.environ,
                   CRM_DB_NAME=TEST_DB, STUDIO_PORT=str(PORT),
                   TELEGRAM_BOT_TOKEN="TESTTOKEN123",
                   TELEGRAM_API_BASE=f"http://127.0.0.1:{cls.stub_port}")
        cls.server = subprocess.Popen(
            [sys.executable, str(BASE / "studio_server.py")],
            env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(30):
            try:
                code, _ = http_get("/health")
                if code == 200:
                    break
            except Exception:
                time.sleep(0.5)
        else:
            raise SystemExit("studio server uji tidak jalan")

    @classmethod
    def tearDownClass(cls):
        cls.server.terminate()
        cls.server.wait(timeout=10)
        cls.stub.shutdown()

    # -- Tahap 1: Cari lead --
    def test_01_cari_lead_page(self):
        code, body = http_get("/cari-lead")
        self.assertEqual(code, 200)
        self.assertIn("Google Maps", body)
        self.assertIn("Instagram", body)
        self.assertIn("Threads", body)
        # R40/R43: kartu Grup Telegram yang belum disiapkan menautkan
        # wizard (dulu "Segera hadir" sebelum R40) — bukan lagi lencana
        # "Segera hadir".
        self.assertIn("Buka wizard Telegram", body)
        self.assertNotIn("Segera hadir", body)
        self.assertIn("Cari lead", body)
        # R44 (vonis Patria 7 Des ~10:10 WIB): LinkedIn kini ADA di
        # /cari-lead — BUKAN sebagai sumber scrape (tetap dicoret untuk
        # scrape, ToS §8.2), melainkan sebagai impor MANUAL satu per
        # satu (buka pencarian LinkedIn + bookmarklet / tempel URL).
        # Tidak ada form scrape yang mengirim sumber=linkedin.
        self.assertIn("LinkedIn — cari di LinkedIn, impor satu per satu",
                      body)
        self.assertIn("Impor satu profil (bookmarklet)", body)
        self.assertNotIn("value='linkedin'", body)

    def test_02_baca_hasil_maps_csv(self):
        p = Path("/tmp/g2-fixture-gosom.csv")
        p.write_text(
            "title,phone,website,area,address,category,review_rating,"
            "review_count,latitude,longitude\n"
            "Kopi Fixture,08000000001,https://kopi.example,Surabaya,"
            "Jl. Fixture 1,restoran,4.9,120,-7.28,112.74\n"
            "Tanpa Telepon,,https://x.example,Surabaya,Jl. X,restoran,4.0,5,,\n",
            encoding="utf-8")
        rows = scrape_mod.baca_hasil_maps_csv(p)
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0]["nama"], "Kopi Fixture")
        self.assertEqual(rows[0]["telepon"], "628000000001")
        self.assertAlmostEqual(rows[0]["latitude"], -7.28)
        self.assertIsNone(rows[1]["telepon"])

    def test_03_simpan_hasil_job(self):
        job_id = "uji-simpan-001-maps"
        jobs_mod._tulis(job_id, {
            "id": job_id, "sumber": "maps",
            "params": {"keyword": "kopi", "kota": "Surabaya"},
            "status": "selesai", "dimulai": "2026-12-04T10:00:00+07:00",
            "selesai": "2026-12-04T10:01:00+07:00", "pid": None,
            "baris": [
                {"nama": "Job Simpan Satu", "telepon": "628000000401",
                 "email": None, "website": None, "kota": "Surabaya",
                 "alamat": None, "kategori": "restoran", "rating": 4.9,
                 "jumlah_ulasan": 10, "latitude": None, "longitude": None,
                 "sumber": "maps", "mode": "keyword", "handle": None,
                 "bio": None, "pengikut": None},
                {"nama": "Job Simpan Dua", "telepon": None,
                 "email": None, "website": None, "kota": "Surabaya",
                 "alamat": None, "kategori": "restoran", "rating": None,
                 "jumlah_ulasan": 0, "latitude": None, "longitude": None,
                 "sumber": "maps", "mode": "keyword", "handle": None,
                 "bio": None, "pengikut": None},
            ], "error": None, "disimpan": None})
        hasil = jobs_mod.simpan_hasil(job_id, [0, 1])
        self.assertEqual(hasil["baru"], 1)
        self.assertEqual(hasil["tanpa_telepon"], 1)
        row = db.query_one(
            "SELECT * FROM leads WHERE telepon = '628000000401'")
        self.assertIsNotNone(row)
        self.assertEqual(row["nama"], "Job Simpan Satu")
        stage = db.query_one(
            "SELECT kategori FROM lead_stages WHERE lead_id = %s"
            % db.esc(row["id"]))
        self.assertEqual(stage["kategori"], "cold")

    def test_04_ekstrak_kontak_sosial(self):
        k = jobs_mod.ekstrak_kontak("Hubungi halo@resto.id ya",
                                    ["https://wa.me/62800000001"])
        self.assertEqual(k, {"email": "halo@resto.id",
                             "telepon": "62800000001"})
        b = jobs_mod._profil_ke_baris(
            {"name": "Resto X", "username": "restox",
             "bio": "Halo halo@x.id",
             "bio_links": [{"url": "https://wa.me/628000000002"}],
             "follower_count": 100}, "instagram", "Surabaya")
        self.assertEqual(b["telepon"], "628000000002")
        self.assertEqual(b["handle"], "restox")
        self.assertEqual(b["sumber"], "instagram")

    # -- Tahap 3: Segmen --
    def test_05_segmen_page(self):
        code, body = http_get("/segmen")
        self.assertEqual(code, 200)
        self.assertIn("Buat segmen", body)
        self.assertIn("Segmen Uji G2", body)
        self.assertIn("Tinggi", body)  # label skor, bukan angka

    def test_06_buat_segmen_dropdown(self):
        code, _ = http_post("/api/segmen/buat",
                            {"jenis": "kopi-kedai", "kota": "Surabaya",
                             "minat": ""})
        self.assertEqual(code, 303)
        row = db.query_one(
            "SELECT * FROM segments WHERE nama = 'Kopi Kedai — Surabaya'")
        self.assertIsNotNone(row)
        n = int(db.query_scalar(
            "SELECT count(*) FROM lead_segments WHERE segment_id = %s"
            % db.esc(row["id"])))
        self.assertEqual(n, 2)  # Kopi G2 Satu + Dua
        code, body = http_get(f"/segmen/{row['id']}")
        self.assertEqual(code, 200)
        self.assertIn("Buat campaign dari segmen ini", body)
        self.assertIn("Kopi G2 Satu", body)

    # -- Tahap 3->5: campaign baru + draf + approval generik --
    def test_07_buat_campaign_dari_segmen(self):
        seg = db.query_one(
            "SELECT id FROM segments WHERE nama = 'Kopi Kedai — Surabaya'")
        code, _ = http_post("/api/campaigns/buat",
                            {"segment_id": seg["id"],
                             "nama": "Kampanye Uji G2 Baru",
                             "channel": "telegram"})
        self.assertEqual(code, 303)
        camp = db.query_one(
            "SELECT * FROM campaigns WHERE nama = 'Kampanye Uji G2 Baru'")
        self.assertIsNotNone(camp)
        IDS["campaign_baru"] = camp["id"]
        code, body = http_get(f"/campaigns/{camp['id']}")
        self.assertEqual(code, 200)
        self.assertIn("Approval batch pertama", body)
        self.assertIn("Belum ada draf", body)
        self.assertNotIn("Setujui Batch Ini", body)  # belum ada draf

    def test_08_buat_draf_dan_edit(self):
        cid = IDS["campaign_baru"]
        code, _ = http_post(f"/api/campaigns/{cid}/draf/buat", {})
        self.assertEqual(code, 303)
        n = int(db.query_scalar(
            "SELECT count(*) FROM messages WHERE campaign_id = %s "
            "AND status='draf'" % db.esc(cid)))
        self.assertEqual(n, 2)  # 2 anggota segmen Kopi Kedai
        code, body = http_get(f"/campaigns/{cid}/draf")
        self.assertEqual(code, 200)
        self.assertIn("Buat draf", body)
        self.assertIn("Kopi G2 Satu", body)
        draf = db.query_one(
            "SELECT id, isi FROM messages WHERE campaign_id = %s "
            "AND status='draf' ORDER BY waktu LIMIT 1" % db.esc(cid))
        code, _ = http_post(f"/api/draf/{draf['id']}/edit",
                            {"isi": "Draf edit uji G2.",
                             "next": f"/campaigns/{cid}/draf"})
        self.assertEqual(code, 303)
        row = db.query_one("SELECT isi FROM messages WHERE id = %s"
                           % db.esc(draf["id"]))
        self.assertEqual(row["isi"], "Draf edit uji G2.")

    def test_09_approval_generik_sekali(self):
        cid = IDS["campaign_baru"]
        code, body = http_get(f"/campaigns/{cid}")
        self.assertIn("Setujui Batch Ini", body)  # kini ada draf -> bisa disetujui
        code, _ = http_post(f"/api/campaigns/{cid}/approve", {})
        self.assertEqual(code, 303)
        row = db.query_one("SELECT aturan FROM campaigns WHERE id = %s"
                           % db.esc(cid))
        self.assertTrue((row["aturan"] or {}).get("batch_disetujui"))
        code, body = http_get(f"/campaigns/{cid}")
        self.assertEqual(code, 200)
        self.assertIn("Disetujui", body)
        self.assertNotIn("Setujui Batch Ini", body)  # tidak bisa 2x
        # Approve ulang tetap 303 + flag tetap true (idempotent).
        code, _ = http_post(f"/api/campaigns/{cid}/approve", {})
        self.assertEqual(code, 303)
        row = db.query_one("SELECT aturan FROM campaigns WHERE id = %s"
                           % db.esc(cid))
        self.assertTrue((row["aturan"] or {}).get("batch_disetujui"))

    # -- Tahap 9: Funnel --
    def test_10_funnel_page(self):
        code, body = http_get("/funnel")
        self.assertEqual(code, 200)
        self.assertIn("Tabel Cold Prospect", body)
        self.assertIn("Tabel Warm Prospect", body)
        self.assertIn("Tabel Hot Prospect", body)
        self.assertIn("Daftar Blokir", body)
        # R34 (vonis Patria 5 Des 2026 ~16:17 WIB): strip "Ringkasan
        # funnel" DIHAPUS dari /funnel — teks "Konversi Cold→Warm"
        # dan "Konversi Warm→Hot" ikut hilang bersama stripnya;
        # angkanya tetap tampil di grafik funnel (R31). Bukan regresi.
        self.assertNotIn("Konversi Cold→Warm", body)
        self.assertNotIn("Konversi Warm→Hot", body)
        self.assertIn("Grafik funnel", body)
        self.assertIn("Kopi G2 Satu", body)   # Cold
        self.assertIn("Warm G2 Enam", body)   # Warm
        self.assertIn("Hot G2 Tujuh", body)   # Hot
        self.assertIn("Blokir G2 Lima", body)  # Blokir
        self.assertIn("Hubungi lagi dengan akun/nomor baru", body)

    def test_11_recontact_blokir(self):
        lid = IDS["Blokir G2 Lima"]
        code, body = http_post(f"/api/leads/{lid}/recontact",
                               {"telepon_baru": "628000000501"})
        self.assertEqual(code, 200)
        self.assertIn("Lead baru dibuat", body)
        baru = db.query_one(
            "SELECT * FROM leads WHERE blokir_asal_id = %s" % db.esc(lid))
        self.assertIsNotNone(baru)
        self.assertEqual(baru["telepon"], "628000000501")
        stage = db.query_one(
            "SELECT kategori FROM lead_stages WHERE lead_id = %s"
            % db.esc(baru["id"]))
        self.assertEqual(stage["kategori"], "cold")
        lama = db.query_one(
            "SELECT kategori FROM lead_stages WHERE lead_id = %s" % db.esc(lid))
        self.assertEqual(lama["kategori"], "blokir")  # riwayat tetap

    # -- Tahap 10: Memori --
    def test_12_perbarui_ringkasan(self):
        lid = IDS["Kopi G2 Satu"]
        sebelum = int(db.query_scalar(
            "SELECT count(*) FROM memories WHERE lead_id = %s" % db.esc(lid)))
        code, body = http_get(f"/leads/{lid}")
        self.assertEqual(code, 200)
        self.assertIn("Perbarui ringkasan", body)
        self.assertIn("Memori tersimpan", body)
        code, _ = http_post(f"/api/leads/{lid}/ringkasan", {})
        self.assertEqual(code, 303)
        sesudah = int(db.query_scalar(
            "SELECT count(*) FROM memories WHERE lead_id = %s" % db.esc(lid)))
        self.assertEqual(sesudah, sebelum + 1)

    # -- Tahap 1 R48: balas manual + takeover SUDAH tersedia --
    # (V4 lama "tanpa tombol Balas" DICABUT oleh Tahap 1 — vonis Patria
    # 7 Des 2026 17:42 WIB "lanjutkan sampai selesai".)
    def test_13_inbox_balas_manual_tersedia(self):
        code, body = http_get("/inbox")
        self.assertEqual(code, 200)
        self.assertIn("Balasan manual + takeover tersedia", body)
        self.assertIn("Tinjauan balasan AI", body)
        self.assertNotIn("menunggu keputusan Patria", body)

    # -- Alur penuh: approve -> jalankan (stub) -> berhenti (kill switch) --
    def test_14_kill_switch_campaign_baru(self):
        cid = IDS["campaign_kill"]
        code, _ = http_post(f"/api/campaigns/{cid}/start", {})
        self.assertEqual(code, 303)
        for _ in range(60):
            time.sleep(0.5)
            n = int(db.query_scalar(
                "SELECT count(*) FROM messages WHERE campaign_id = %s "
                "AND status='terkirim'" % db.esc(cid)))
            if n >= 1:
                break
        self.assertGreaterEqual(n, 1, "runner tidak mengirim ke stub")
        pid_file = BASE / "data" / f"runner-{cid}.pid"
        self.assertTrue(pid_file.exists())
        pid = int(pid_file.read_text().strip())
        t0 = time.time()
        code, _ = http_post(f"/api/campaigns/{cid}/stop", {})
        self.assertEqual(code, 303)
        mati = None
        for _ in range(120):
            time.sleep(0.5)
            try:
                os.kill(pid, 0)
            except OSError:
                mati = time.time() - t0
                break
        self.assertIsNotNone(mati, "runner tidak mati sesudah Berhenti")
        self.assertLess(mati, 60, f"kill switch {mati:.1f} detik (>60)")
        status = db.query_scalar("SELECT status FROM campaigns WHERE id = %s"
                                 % db.esc(cid))
        self.assertEqual(status, "berhenti")
        (BASE / "data" / f"stop-{cid}.txt").unlink(missing_ok=True)
        pid_file.unlink(missing_ok=True)


if __name__ == "__main__":
    unittest.main(verbosity=2)
