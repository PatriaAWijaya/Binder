#!/usr/bin/env python3
"""Uji Fase 4 CRM Studio — Studio UI end-to-end (stdlib unittest).

Server uji: instans `studio_server.py` di port 3399 dengan
CRM_DB_NAME=crm_studio_test + stub Telegram lokal (bukan API asli).
DB scratch dibuat ulang tiap run (001 + 002 + 003, seed sintetis TEST).
Jalankan: python3 code/test_fase4.py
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
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE))
os.environ["CRM_DB_NAME"] = "crm_studio_test"

import lisensi  # noqa: E402
# R19: gerbang lisensi (MCP/Studio) + cap tier butuh lisensi aktif —
# uji memakai lisensi sementara tier A (kunci throwaway, bukan produksi).
lisensi.pasang_lisensi_uji(tier="A", hari=365)

import crm_db as db  # noqa: E402
from test_fase3 import StubHandler, buat_db_test  # noqa: E402

TEST_DB = "crm_studio_test"
PORT = 3399
URL = f"http://127.0.0.1:{PORT}"


def http_get(path: str):
    with urllib.request.urlopen(URL + path, timeout=10) as r:
        return r.status, r.read().decode()


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    """Jangan ikuti redirect — uji butuh melihat kode 303 aslinya."""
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

    def buat_lead(nama, tel, tg=None):
        lid = db.insert_returning_id(
            "INSERT INTO leads (nama, telepon, telegram_chat_id, kota, kategori, "
            "rating, jumlah_ulasan, sumber, mode) VALUES (%s, %s, %s, 'Surabaya', "
            "'restoran', 4.8, 500, 'maps', 'keyword') RETURNING id"
            % (db.esc(nama), db.esc(tel), db.esc(tg)))
        ids[nama] = lid
        db.exec_sql("INSERT INTO lead_stages (lead_id, kategori) VALUES (%s, 'cold')"
                    % db.esc(lid))
        return lid

    buat_lead("TG Kill Satu", "628000000201", tg="211001")
    buat_lead("TG Kill Dua", "628000000202", tg="211002")
    buat_lead("TG Kill Tiga", "628000000203", tg="211003")
    buat_lead("WA Uji Empat", "628000000204")
    seg = db.insert_returning_id(
        "INSERT INTO segments (nama, aturan) VALUES ('Segmen Uji Fase 4', '{}') "
        "RETURNING id")
    ids["segmen"] = seg
    for nama in ("TG Kill Satu", "TG Kill Dua", "TG Kill Tiga", "WA Uji Empat"):
        db.exec_sql("INSERT INTO lead_segments (lead_id, segment_id) VALUES (%s, %s)"
                    % (db.esc(ids[nama]), db.esc(seg)))
    camp_kill = db.insert_returning_id(
        "INSERT INTO campaigns (nama, segment_id, channel, channels, aturan, status) "
        "VALUES ('Kampanye Uji Kill Switch', %s, 'telegram', ARRAY['telegram'], "
        "'{\"batas_harian\": 20, \"batch_disetujui\": true}', 'berjalan') RETURNING id"
        % db.esc(seg))
    ids["campaign_kill"] = camp_kill
    camp_dry = db.insert_returning_id(
        "INSERT INTO campaigns (nama, segment_id, channel, channels, aturan, status) "
        "VALUES ('Kampanye Uji Dry Run', %s, 'whatsapp', "
        "ARRAY['whatsapp','telegram'], '{\"batas_harian\": 20}', 'draft') RETURNING id"
        % db.esc(seg))
    ids["campaign_dry"] = camp_dry
    return ids


IDS = {}


class TestFase4(unittest.TestCase):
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

    def test_01_health(self):
        code, body = http_get("/health")
        self.assertEqual(code, 200)
        self.assertEqual(json.loads(body), {"ok": True})

    def test_02_dashboard(self):
        code, body = http_get("/")
        self.assertEqual(code, 200)
        # R34 (vonis Patria 5 Des 2026 ~16:17 WIB): strip "Ringkasan
        # funnel" DIHAPUS dari Dashboard — angkanya tetap tampil di
        # kartu grafik Status leads. Bukan regresi — produk berubah.
        self.assertNotIn("Ringkasan funnel", body)
        self.assertIn("Status leads", body)
        self.assertIn("Grafik visual", body)

    def test_03_campaigns(self):
        code, body = http_get("/campaigns")
        self.assertEqual(code, 200)
        self.assertIn("Kampanye Uji Kill Switch", body)
        self.assertIn("Kampanye Uji Dry Run", body)

    def test_04_campaign_detail(self):
        code, body = http_get(f"/campaigns/{IDS['campaign_dry']}")
        self.assertEqual(code, 200)
        self.assertIn("Arahan Campaign", body)
        self.assertIn("Jalankan", body)
        self.assertIn("Berhenti", body)
        self.assertIn("dry-run (batch belum disetujui)", body)

    def test_05_inbox(self):
        code, body = http_get("/inbox")
        self.assertEqual(code, 200)
        self.assertIn("Total balasan masuk: 0", body)

    def test_06_export_csv(self):
        code, body = http_get("/api/export?scope=cold")
        self.assertEqual(code, 200)
        lines = body.strip().splitlines()
        self.assertTrue(lines[0].startswith("nama,telepon"))
        self.assertEqual(len(lines), 5)  # header + 4 lead Cold

    def test_07_lead_timeline(self):
        code, body = http_get(f"/leads/{IDS['TG Kill Satu']}")
        self.assertEqual(code, 200)
        self.assertIn("TG Kill Satu", body)
        self.assertIn("Timeline", body)

    def test_08_arahan_dan_approve(self):
        code, _ = http_post(f"/api/campaigns/{IDS['campaign_dry']}/arahan",
                            {"arahan": "Tema uji: pelanggan lama balik lagi."})
        self.assertEqual(code, 303)
        row = db.query_one("SELECT arahan FROM campaigns WHERE id = %s"
                           % db.esc(IDS["campaign_dry"]))
        self.assertEqual(row["arahan"], "Tema uji: pelanggan lama balik lagi.")
        code, _ = http_post(f"/api/campaigns/{IDS['campaign_dry']}/approve", {})
        self.assertEqual(code, 303)
        row = db.query_one("SELECT aturan FROM campaigns WHERE id = %s"
                           % db.esc(IDS["campaign_dry"]))
        self.assertTrue((row["aturan"] or {}).get("batch_disetujui"))

    def test_09_start_dry_run(self):
        # Campaign baru TANPA approval batch: Jalankan harus jalan dry-run
        # (draf tercatat, 0 terkirim) — bukan kirim nyata.
        seg = IDS["segmen"]
        cid = db.insert_returning_id(
            "INSERT INTO campaigns (nama, segment_id, channel, channels, aturan, "
            "status) VALUES ('Kampanye Uji Start Dry', %s, 'whatsapp', "
            "ARRAY['whatsapp'], '{\"batas_harian\": 20}', 'draft') RETURNING id"
            % db.esc(seg))
        code, _ = http_post(f"/api/campaigns/{cid}/start", {})
        self.assertEqual(code, 303)
        for _ in range(20):
            time.sleep(0.5)
            n = int(db.query_scalar(
                "SELECT count(*) FROM messages WHERE campaign_id = %s "
                "AND status='draf'" % db.esc(cid)))
            if n >= 1:
                break
        self.assertGreaterEqual(n, 1, "runner dry-run tidak membuat draf")
        terkirim = int(db.query_scalar(
            "SELECT count(*) FROM messages WHERE campaign_id = %s "
            "AND status='terkirim'" % db.esc(cid)))
        self.assertEqual(terkirim, 0, "dry-run tidak boleh mengirim")

    def test_10_kill_switch_end_to_end(self):
        cid = IDS["campaign_kill"]
        code, _ = http_post(f"/api/campaigns/{cid}/start", {})
        self.assertEqual(code, 303)
        # Tunggu kiriman pertama ke stub.
        for _ in range(60):
            time.sleep(0.5)
            n = int(db.query_scalar(
                "SELECT count(*) FROM messages WHERE campaign_id = %s "
                "AND status='terkirim'" % db.esc(cid)))
            if n >= 1:
                break
        self.assertGreaterEqual(n, 1, "runner tidak mengirim ke stub")
        pid_file = BASE / "data" / f"runner-{cid}.pid"
        self.assertTrue(pid_file.exists(), "file PID runner tidak ada")
        pid = int(pid_file.read_text().strip())
        t0 = time.time()
        code, _ = http_post(f"/api/campaigns/{cid}/stop", {})
        self.assertEqual(code, 303)
        # Runner harus mati <60 detik (R9).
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
        stop_file = BASE / "data" / f"stop-{cid}.txt"
        self.assertTrue(stop_file.exists(), "file stop tidak ada")
        terkirim = int(db.query_scalar(
            "SELECT count(*) FROM messages WHERE campaign_id = %s "
            "AND status='terkirim'" % db.esc(cid)))
        time.sleep(3)
        terkirim2 = int(db.query_scalar(
            "SELECT count(*) FROM messages WHERE campaign_id = %s "
            "AND status='terkirim'" % db.esc(cid)))
        self.assertEqual(terkirim, terkirim2,
                         "masih ada kiriman sesudah Berhenti")
        # Bersihkan file stop/PID uji.
        stop_file.unlink(missing_ok=True)
        pid_file.unlink(missing_ok=True)


if __name__ == "__main__":
    unittest.main(verbosity=2)
