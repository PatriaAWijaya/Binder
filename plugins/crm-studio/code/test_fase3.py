#!/usr/bin/env python3
"""Uji Fase 3 CRM Studio — stdlib unittest atas DB scratch `crm_studio_test`.

Seed: lead sintetis berlabel TEST (TIDAK PERNAH di DB nyata `crm_studio`).
Kirim nyata Telegram/Messenger diuji lewat STUB server lokal (bukan API asli)
— membuktikan bentuk request + penanganan respons tanpa kredensial.
Jalankan: python3 code/test_fase3.py
DB scratch dibuat ulang tiap run (drop + create + skema 001-012).
"""
import json
import os
import subprocess
import sys
import threading
import time
import unittest
import urllib.request
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from zoneinfo import ZoneInfo

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE))
os.environ["CRM_DB_NAME"] = "crm_studio_test"

import lisensi  # noqa: E402
# R19: gerbang lisensi (MCP/Studio) + cap tier butuh lisensi aktif —
# uji memakai lisensi sementara tier A (kunci throwaway, bukan produksi).
lisensi.pasang_lisensi_uji(tier="A", hari=365)

import campaign_runner as runner_mod  # noqa: E402
import channels  # noqa: E402
import crm_db as db  # noqa: E402
import funnel  # noqa: E402
import inbox as inbox_mod  # noqa: E402
import mcp_server  # noqa: E402
import memory  # noqa: E402
import webhook_server as webhook_mod  # noqa: E402

WIB = ZoneInfo("Asia/Jakarta")
TEST_DB = "crm_studio_test"
JAM10 = datetime(2026, 11, 30, 10, 0, tzinfo=WIB)   # dalam jam aktif
JAM22 = datetime(2026, 11, 30, 22, 0, tzinfo=WIB)   # jam tenang


def su_psql(sql: str, dbname: str = "postgres") -> None:
    r = subprocess.run(["su", "postgres", "-c", f"psql -v ON_ERROR_STOP=1 -d {dbname}"],
                       input=sql, text=True, capture_output=True)
    if r.returncode != 0:
        raise SystemExit(f"su psql gagal: {r.stderr}")


def buat_db_test() -> None:
    su_psql(f"DROP DATABASE IF EXISTS {TEST_DB};")
    su_psql(f"CREATE DATABASE {TEST_DB} OWNER crm_studio;")
    su_psql("CREATE EXTENSION IF NOT EXISTS vector;", dbname=TEST_DB)
    for f in [BASE / "sql" / "001_schema_fase1.sql",
              BASE / "sql" / "002_fase2.sql", BASE / "sql" / "003_fase3.sql",
              BASE / "sql" / "004_fase5.sql", BASE / "sql" / "005_media.sql",
              BASE / "sql" / "006_multiakun.sql",
              BASE / "sql" / "007_fase4.sql",
              BASE / "sql" / "008_b5.sql",
              BASE / "sql" / "009_tunda.sql",
              BASE / "sql" / "010_lengkapi.sql",
              BASE / "sql" / "011_telepon_lain.sql",
              BASE / "sql" / "012_balasan_realtime.sql"]:
        env = dict(os.environ, PGPASSWORD=db.read_password())
        r = subprocess.run(["psql", "-h", "127.0.0.1", "-U", "crm_studio",
                            "-d", TEST_DB, "-v", "ON_ERROR_STOP=1", "-f", str(f)],
                           env=env, text=True, capture_output=True)
        if r.returncode != 0:
            raise SystemExit(f"skema {f.name} gagal di DB test: {r.stderr}")


class StubHandler(BaseHTTPRequestHandler):
    """Stub API Telegram + Messenger: membalas bentuk respons asli."""
    def log_message(self, *args):
        pass

    def do_POST(self):
        panjang = int(self.headers.get("Content-Length") or 0)
        body = json.loads(self.rfile.read(panjang) or b"{}")
        if self.path.startswith("/bot") and self.path.endswith("/sendMessage"):
            resp = {"ok": True, "result": {"message_id": 42,
                                           "chat": {"id": body.get("chat_id")},
                                           "text": body.get("text")}}
        elif self.path.startswith("/me/messages"):
            resp = {"recipient_id": (body.get("recipient") or {}).get("id"),
                    "message_id": "mid.test123"}
        else:
            resp = {"error": "tidak dikenal"}
            self._kirim(404, resp)
            return
        self._kirim(200, resp)

    def do_GET(self):
        # Fase 4 B-10: kesiapan kirim memanggil getMe sebelum start
        # campaign mode send — stub menjawab seperti API asli.
        if self.path.startswith("/bot") and self.path.endswith("/getMe"):
            self._kirim(200, {"ok": True,
                              "result": {"id": 1, "username": "mybinder_bot",
                                         "first_name": "MyBinder"}})
            return
        self._kirim(404, {"error": "tidak dikenal"})

    def _kirim(self, kode, obj):
        data = json.dumps(obj).encode()
        self.send_response(kode)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def seed() -> dict:
    ids = {}

    def buat_lead(nama, telepon=None, tg=None, psid=None, stage="cold"):
        lid = db.insert_returning_id(
            "INSERT INTO leads (nama, telepon, telegram_chat_id, messenger_psid, "
            "kota, kategori, rating, jumlah_ulasan, sumber, mode) VALUES "
            "(%s, %s, %s, %s, 'Surabaya', 'restoran', 4.8, 500, 'maps', 'keyword') "
            "RETURNING id" % (db.esc(nama), db.esc(telepon), db.esc(tg), db.esc(psid)))
        ids[nama] = lid
        db.exec_sql("INSERT INTO lead_stages (lead_id, kategori) VALUES (%s, %s)"
                    % (db.esc(lid), db.esc(stage)))
        return lid

    buat_lead("WA Uji", telepon="628000000101")
    buat_lead("TG Uji", telepon="628000000102", tg="111001")
    buat_lead("MS Uji", telepon="628000000103", psid="psid-001")
    buat_lead("Multi Uji", telepon="628000000104", tg="111004", psid="psid-004")
    buat_lead("Tanpa Identitas Uji", telepon=None)
    buat_lead("Blokir Uji", telepon="628000000106", stage="blokir")
    # Segmen + campaign 2 channel (whatsapp + telegram), status berjalan.
    seg = db.insert_returning_id(
        "INSERT INTO segments (nama, aturan) VALUES ('Segmen Uji Fase 3', '{}') "
        "RETURNING id")
    ids["segmen"] = seg
    for nama in ("WA Uji", "TG Uji", "MS Uji", "Multi Uji"):
        db.exec_sql("INSERT INTO lead_segments (lead_id, segment_id) VALUES (%s, %s)"
                    % (db.esc(ids[nama]), db.esc(seg)))
    camp = db.insert_returning_id(
        "INSERT INTO campaigns (nama, segment_id, channel, channels, aturan, status) "
        "VALUES ('Kampanye Uji 2 Channel', %s, 'whatsapp', "
        "ARRAY['whatsapp','telegram'], '{\"batas_harian\": 20}', 'berjalan') "
        "RETURNING id" % db.esc(seg))
    ids["campaign"] = camp
    # Campaign B: urutan channel dibalik (telegram dulu) — untuk uji routing
    # runner 2 channel: lead ber-Telegram -> telegram, sisanya -> whatsapp.
    camp_b = db.insert_returning_id(
        "INSERT INTO campaigns (nama, segment_id, channel, channels, aturan, status) "
        "VALUES ('Kampanye Uji 2 Channel B', %s, 'telegram', "
        "ARRAY['telegram','whatsapp'], '{\"batas_harian\": 20}', 'berjalan') "
        "RETURNING id" % db.esc(seg))
    ids["campaign_b"] = camp_b
    # Campaign draft (untuk uji guard status) + campaign batas 1/hari.
    camp_draft = db.insert_returning_id(
        "INSERT INTO campaigns (nama, channel, status) VALUES "
        "('Kampanye Uji Draft', 'whatsapp', 'draft') RETURNING id")
    ids["campaign_draft"] = camp_draft
    camp_cap = db.insert_returning_id(
        "INSERT INTO campaigns (nama, channel, aturan, status) VALUES "
        "('Kampanye Uji Cap', 'telegram', '{\"batas_harian\": 1}', 'berjalan') "
        "RETURNING id")
    ids["campaign_cap"] = camp_cap
    db.exec_sql(
        "INSERT INTO messages (lead_id, campaign_id, arah, isi, channel, status, waktu) "
        "VALUES (%s, %s, 'keluar', 'Pesan cap sudah terkirim', 'telegram', "
        "'terkirim', now())" % (db.esc(ids["TG Uji"]), db.esc(camp_cap)))
    return ids


IDS = {}


class TestFase3(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        buat_db_test()
        global IDS
        IDS = seed()
        # Stub server untuk Telegram + Messenger.
        cls.stub = ThreadingHTTPServer(("127.0.0.1", 0), StubHandler)
        cls.port = cls.stub.server_address[1]
        cls.thread = threading.Thread(target=cls.stub.serve_forever, daemon=True)
        cls.thread.start()
        # Token uji via env (bukan file .env — file aslinya BELUM ADA).
        os.environ["TELEGRAM_BOT_TOKEN"] = "TESTTOKEN123"
        os.environ["TELEGRAM_API_BASE"] = f"http://127.0.0.1:{cls.port}"
        os.environ["MESSENGER_PAGE_TOKEN"] = "TESTPAGETOKEN"
        os.environ["MESSENGER_API_BASE"] = f"http://127.0.0.1:{cls.port}"

    @classmethod
    def tearDownClass(cls):
        cls.stub.shutdown()
        # Bersihkan file stop uji (jangan tertinggal di code/data/).
        for nama in ("stop-%s.txt" % IDS.get("campaign", ""),):
            p = BASE / "data" / nama
            if p.exists():
                p.unlink()

    def test_01_migrasi_kolom(self):
        cols = [r["column_name"] for r in db.query(
            "SELECT column_name FROM information_schema.columns "
            "WHERE table_name IN ('leads','campaigns') AND column_name IN "
            "('telegram_chat_id','messenger_psid','channels')")]
        self.assertIn("telegram_chat_id", cols)
        self.assertIn("messenger_psid", cols)
        self.assertIn("channels", cols)

    def test_02_routing_channel(self):
        wa = db.query_one("SELECT * FROM leads WHERE id = %s" % db.esc(IDS["WA Uji"]))
        tg = db.query_one("SELECT * FROM leads WHERE id = %s" % db.esc(IDS["TG Uji"]))
        multi = db.query_one("SELECT * FROM leads WHERE id = %s" % db.esc(IDS["Multi Uji"]))
        kosong = db.query_one("SELECT * FROM leads WHERE id = %s"
                              % db.esc(IDS["Tanpa Identitas Uji"]))
        self.assertEqual(channels.channel_untuk_lead(wa, ["whatsapp", "telegram"]),
                         "whatsapp")
        self.assertEqual(channels.channel_untuk_lead(tg, ["telegram", "whatsapp"]),
                         "telegram")
        self.assertEqual(channels.channel_untuk_lead(tg, ["messenger", "telegram"]),
                         "telegram")
        self.assertEqual(channels.channel_untuk_lead(multi, ["messenger", "telegram"]),
                         "messenger")
        self.assertIsNone(channels.channel_untuk_lead(
            kosong, ["whatsapp", "telegram", "messenger"]))

    def test_03_guard_jam_tenang(self):
        alasan = channels._cek_guard(IDS["WA Uji"], "Halo uji", IDS["campaign"],
                                     "whatsapp", now=JAM22)
        self.assertIn("di luar jam aktif", alasan or "")

    def test_04_guard_blokir(self):
        alasan = channels._cek_guard(IDS["Blokir Uji"], "Halo uji", IDS["campaign"],
                                     "whatsapp", now=JAM10)
        self.assertIn("Blokir", alasan or "")

    def test_05_guard_campaign_bukan_berjalan(self):
        alasan = channels._cek_guard(IDS["WA Uji"], "Halo uji",
                                     IDS["campaign_draft"], "whatsapp", now=JAM10)
        self.assertIn("draft", alasan or "")

    def test_06_guard_batas_harian(self):
        alasan = channels._cek_guard(IDS["TG Uji"], "Pesan baru",
                                     IDS["campaign_cap"], "telegram", now=JAM10)
        self.assertIn("batas harian", alasan or "")

    def test_07_guard_identik_beruntun(self):
        # "Pesan sama persis" sudah terkirim untuk WA Uji di campaign ini;
        # guard identik diuji pada lead LAIN (TG Uji) dengan teks yang sama —
        # anti-duplikat hanya berlaku untuk lead yang sama.
        db.exec_sql(
            "INSERT INTO messages (lead_id, campaign_id, arah, isi, channel, status) "
            "VALUES (%s, %s, 'keluar', 'Pesan sama persis', 'whatsapp', 'terkirim')"
            % (db.esc(IDS["WA Uji"]), db.esc(IDS["campaign"])))
        alasan = channels._cek_guard(IDS["TG Uji"], "Pesan sama persis",
                                     IDS["campaign"], "telegram", now=JAM10)
        self.assertIn("identik", alasan or "")
        alasan2 = channels._cek_guard(IDS["TG Uji"], "Pesan berbeda",
                                      IDS["campaign"], "telegram", now=JAM10)
        self.assertIsNone(alasan2)

    def test_08_kirim_telegram_stub(self):
        r = channels.kirim(IDS["TG Uji"], "Halo uji Telegram",
                           "telegram", campaign_id=IDS["campaign"],
                           dry_run=False, now=JAM10)
        self.assertEqual(r["status"], "terkirim")
        self.assertIn("message_id 42", r.get("info", ""))
        row = db.query_one(
            "SELECT channel, status FROM messages WHERE lead_id = %s AND isi = %s "
            "ORDER BY waktu DESC LIMIT 1"
            % (db.esc(IDS["TG Uji"]), db.esc("Halo uji Telegram")))
        self.assertEqual((row["channel"], row["status"]), ("telegram", "terkirim"))

    def test_09_kirim_messenger_stub(self):
        r = channels.kirim(IDS["MS Uji"], "Halo uji Messenger",
                           "messenger", campaign_id=IDS["campaign"],
                           dry_run=False, now=JAM10)
        self.assertEqual(r["status"], "terkirim")
        self.assertIn("mid.test123", r.get("info", ""))

    def test_10_kirim_tanpa_token(self):
        # Multi Uji belum pernah dikirim di campaign ini (TG/MS Uji sudah
        # terkirim di test_08/09 — anti-duplikat akan menolak mereka duluan).
        # Sejak gate Telegram 30 Nov 2026, telegram_token() juga mencoba
        # surrogate konektor custom.telegram; agar uji "tanpa token" tetap
        # menguji ketiadaan SEMUA sumber token, surrogate dimatikan di sini.
        del os.environ["TELEGRAM_BOT_TOKEN"]
        del os.environ["MESSENGER_PAGE_TOKEN"]
        _surrogate_asli = channels._surrogate_telegram_token
        channels._surrogate_telegram_token = lambda: None
        try:
            r = channels.kirim(IDS["Multi Uji"], "Halo tanpa token",
                               "telegram", campaign_id=IDS["campaign"],
                               dry_run=False, now=JAM10)
            self.assertEqual(r["status"], "gagal")
            self.assertIn("TELEGRAM_BOT_TOKEN tidak ditemukan", r.get("info", ""))
            r2 = channels.kirim(IDS["Multi Uji"], "Halo tanpa token",
                                "messenger", campaign_id=IDS["campaign"],
                                dry_run=False, now=JAM10)
            self.assertEqual(r2["status"], "gagal")
            self.assertIn("MESSENGER_PAGE_TOKEN tidak ditemukan", r2.get("info", ""))
        finally:
            channels._surrogate_telegram_token = _surrogate_asli
            os.environ["TELEGRAM_BOT_TOKEN"] = "TESTTOKEN123"
            os.environ["MESSENGER_PAGE_TOKEN"] = "TESTPAGETOKEN"

    def test_11_kirim_dry_run(self):
        r = channels.kirim(IDS["TG Uji"], "Draf uji saja",
                           "telegram", campaign_id=IDS["campaign"], dry_run=True)
        self.assertEqual(r["status"], "draf")

    def test_12_webhook_telegram(self):
        update = {"update_id": 9001,
                  "message": {"message_id": 7,
                              "from": {"id": 111001, "is_bot": False,
                                       "first_name": "TG Uji"},
                              "chat": {"id": 111001, "type": "private"},
                              "date": 1796000000,
                              "text": "Saya tertarik, boleh kirim demo?"}}
        hasil = webhook_mod.tangani_telegram(update)
        self.assertEqual(hasil["aksi"], "diproses")
        self.assertEqual(hasil["intent"], "tertarik")
        self.assertEqual(hasil["ke"], "warm")
        row = db.query_one(
            "SELECT channel, intent FROM messages WHERE lead_id = %s AND arah='masuk' "
            "ORDER BY waktu DESC LIMIT 1" % db.esc(IDS["TG Uji"]))
        self.assertEqual((row["channel"], row["intent"]), ("telegram", "tertarik"))

    def test_13_webhook_messenger(self):
        data = {"object": "page", "entry": [
            {"id": "PAGE1", "time": 1796000000, "messaging": [
                {"sender": {"id": "psid-001"}, "recipient": {"id": "PAGE1"},
                 "timestamp": 1796000000,
                 "message": {"mid": "m1", "text": "Berapa harganya?"}}]}]}
        hasil = webhook_mod.tangani_messenger(data)
        self.assertEqual(hasil["diproses"], 1)
        stage = funnel.get_stage(IDS["MS Uji"])
        self.assertEqual(stage["kategori"], "warm")
        row = db.query_one(
            "SELECT channel, intent FROM messages WHERE lead_id = %s AND arah='masuk' "
            "ORDER BY waktu DESC LIMIT 1" % db.esc(IDS["MS Uji"]))
        self.assertEqual((row["channel"], row["intent"]), ("messenger", "tanya_harga"))

    def test_14_webhook_tidak_dikenal(self):
        update = {"update_id": 9002,
                  "message": {"message_id": 8,
                              "from": {"id": 999999, "is_bot": False},
                              "chat": {"id": 999999, "type": "private"},
                              "date": 1796000000, "text": "Halo?"}}
        hasil = webhook_mod.tangani_telegram(update)
        self.assertEqual(hasil["aksi"], "abaikan")

    def test_15_inbox_lintas_channel(self):
        terbaru = inbox_mod.inbox_terbaru(limit=10)
        chans = {r["channel"] for r in terbaru}
        self.assertIn("telegram", chans)
        self.assertIn("messenger", chans)
        thread = inbox_mod.thread_lead(IDS["TG Uji"])
        self.assertTrue(any(p["channel"] == "telegram" for p in thread["pesan"]))

    def test_16_runner_dry_run_2_channel(self):
        # Campaign B: telegram dulu — TG + Multi -> telegram, WA + MS -> whatsapp.
        # Pesan masuk dari test_12/test_13 adalah RIWAYAT, bukan percakapan
        # live — mundurkan >24 jam supaya aturan R48-K14 (runner mengalah
        # ke chat live <24 jam) tidak melewati mereka di uji ini; K14
        # sendiri diuji di test_balasan_realtime.py test_16.
        db.exec_sql(
            "UPDATE messages SET waktu = now() - interval '25 hours' "
            "WHERE arah = 'masuk'")
        hasil = runner_mod.jalankan(IDS["campaign_b"], dry_run=True, maks=None)
        self.assertEqual(hasil["mode"], "DRY-RUN")
        self.assertEqual(hasil["terkirim"], 0)
        self.assertGreaterEqual(hasil["draf"], 4)
        self.assertIn("whatsapp", hasil["per_channel"])
        self.assertIn("telegram", hasil["per_channel"])
        self.assertEqual(hasil["per_channel"]["telegram"], 2)
        self.assertEqual(hasil["per_channel"]["whatsapp"], 2)

    def test_17_kill_switch(self):
        camp = IDS["campaign"]
        self.assertFalse(runner_mod.harus_berhenti(camp))
        t0 = time.time()
        wadah: dict = {}

        def tidur():
            wadah["hasil"] = runner_mod._tidur(camp, 120)

        th = threading.Thread(target=tidur)
        th.start()
        time.sleep(1)
        runner_mod.minta_berhenti(camp)
        th.join(timeout=15)
        dt = time.time() - t0
        self.assertFalse(wadah.get("hasil", True))
        self.assertLess(dt, 15, f"kill switch terdeteksi sesudah {dt:.1f} detik (>15)")
        self.assertTrue(runner_mod.harus_berhenti(camp))
        status = db.query_scalar("SELECT status FROM campaigns WHERE id = %s"
                                 % db.esc(camp))
        self.assertEqual(status, "berhenti")

    def test_18_mcp_tools_fase3(self):
        tools = mcp_server._panggil("inbox", {"limit": 5})
        self.assertIn("masuk_terbaru", tools)
        r = mcp_server._panggil("send_telegram", {
            "lead_id": IDS["TG Uji"], "isi": "Draf via MCP",
            "campaign_id": IDS["campaign"], "dry_run": True})
        self.assertEqual(r["status"], "draf")


if __name__ == "__main__":
    unittest.main(verbosity=2)
