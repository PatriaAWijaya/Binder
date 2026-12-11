#!/usr/bin/env python3
"""Uji Fase 2 CRM Studio — stdlib unittest atas DB scratch `crm_studio_test`.

Seed: 15 lead sintetis berlabel TEST (TIDAK PERNAH di DB nyata `crm_studio`):
10 thread (satu per intent/transisi) + 5 lead bertelepon nyata J1 (untuk uji
impor embedding — teleponnya dari clusters.json, lead-nya sintetis).
Jalankan: python3 code/test_fase2.py
DB scratch dibuat ulang tiap run (drop + create + skema 001 + migrasi 002).
"""
import hashlib
import hmac as hmac_mod
import json
import os
import subprocess
import sys
import threading
import time
import unittest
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
import draft_followup as draft_mod  # noqa: E402
import funnel  # noqa: E402
import intent as intent_mod  # noqa: E402
import memory  # noqa: E402
import segment  # noqa: E402

TEST_DB = "crm_studio_test"


def su_psql(sql: str, dbname: str = "postgres") -> None:
    r = subprocess.run(["su", "postgres", "-c", f"psql -v ON_ERROR_STOP=1 -d {dbname}"],
                       input=sql, text=True, capture_output=True)
    if r.returncode != 0:
        raise SystemExit(f"su psql gagal: {r.stderr}")


def buat_db_test() -> None:
    su_psql(f"DROP DATABASE IF EXISTS {TEST_DB};")
    su_psql(f"CREATE DATABASE {TEST_DB} OWNER crm_studio;")
    su_psql("CREATE EXTENSION IF NOT EXISTS vector;", dbname=TEST_DB)
    for f in [BASE / "sql" / "001_schema_fase1.sql", BASE / "sql" / "002_fase2.sql",
              BASE / "sql" / "003_fase3.sql", BASE / "sql" / "004_fase5.sql",
              BASE / "sql" / "005_media.sql", BASE / "sql" / "006_multiakun.sql",
              BASE / "sql" / "007_fase4.sql", BASE / "sql" / "009_tunda.sql",
              BASE / "sql" / "012_balasan_realtime.sql"]:
        env = dict(os.environ, PGPASSWORD=db.read_password())
        r = subprocess.run(["psql", "-h", "127.0.0.1", "-U", "crm_studio",
                            "-d", TEST_DB, "-v", "ON_ERROR_STOP=1", "-f", str(f)],
                           env=env, text=True, capture_output=True)
        if r.returncode != 0:
            raise SystemExit(f"skema {f.name} gagal di DB test: {r.stderr}")


THREADS = [
    # (nama, telepon, balasan, intent_harapan, stage_harapan)
    ("Kopi Uji Satu", "628000000001", "Saya tertarik, boleh kirim demo?", "tertarik", "warm"),
    ("Seafood Uji Dua", "628000000002", "Berapa harganya?", "tanya_harga", "warm"),
    ("Ayam Bakar Uji Tiga", "628000000003", "Bagaimana cara join?", "tanya_join", "hot"),
    ("Resto Uji Empat", "628000000004", "Minta nomor rekeningnya dong", "tanya_rekening", "hot"),
    ("Kopi Uji Lima", "628000000005", "Saya sudah transfer ya", "transaksi", "hot"),
    ("Resto Uji Enam", "628000000006", "Tidak tertarik, terima kasih", "tolak", "blokir"),
    ("Resto Uji Tujuh", "628000000007", "Berhenti, jangan kirim lagi", "stop", "blokir"),
    ("Resto Uji Delapan", "628000000008", "Mahal banget, nggak cocok", "negatif", "cold"),
    ("Resto Uji Sembilan", "628000000009", "Ok", "tidak_jelas", "warm"),
]


def seed() -> dict:
    ids = {}
    for i, (nama, tel, _bal, _it, _st) in enumerate(THREADS):
        lid = db.insert_returning_id(
            "INSERT INTO leads (nama, telepon, kota, kategori, rating, jumlah_ulasan, "
            "sumber, mode, minat) VALUES (%s, %s, 'Surabaya', 'restoran', 4.8, 500, "
            "'maps', 'keyword', ARRAY['restoran','surabaya']) RETURNING id"
            % (db.esc(nama), db.esc(tel)))
        ids[nama] = lid
        db.exec_sql(
            "INSERT INTO lead_stages (lead_id, kategori) VALUES (%s, 'cold')"
            % db.esc(lid))
        db.exec_sql(
            "INSERT INTO messages (lead_id, arah, isi, channel, status, waktu) "
            "VALUES (%s, 'keluar', 'Halo, saya Patria dari BINDER. Boleh saya kirim contohnya?', "
            "'whatsapp', 'terkirim', now())" % db.esc(lid))
    # Lead ke-10: Warm dengan pesan lama (3 hari lalu) untuk uji timeout sweep.
    lid10 = db.insert_returning_id(
        "INSERT INTO leads (nama, telepon, kota, kategori, rating, jumlah_ulasan, "
        "sumber, mode) VALUES ('Resto Uji Sepuluh', '628000000010', 'Surabaya', "
        "'restoran', 4.6, 300, 'maps', 'keyword') RETURNING id")
    ids["Resto Uji Sepuluh"] = lid10
    db.exec_sql(
        "INSERT INTO lead_stages (lead_id, kategori, tahap_percakapan) "
        "VALUES (%s, 'warm', 1)" % db.esc(lid10))
    db.exec_sql(
        "INSERT INTO messages (lead_id, arah, isi, channel, status, waktu) "
        "VALUES (%s, 'keluar', 'Halo, saya Patria dari BINDER.', 'whatsapp', "
        "'terkirim', now() - interval '3 days')" % db.esc(lid10))
    db.exec_sql(
        "INSERT INTO messages (lead_id, arah, isi, channel, status, waktu) "
        "VALUES (%s, 'masuk', 'Boleh, kirim contohnya', 'whatsapp', 'dibalas', "
        "now() - interval '3 days')" % db.esc(lid10))
    # 5 lead bertelepon nyata J1 (untuk uji impor embedding).
    clusters = json.loads((Path.home() / "workspace" / "colab-integration" / "code"
                           / "runs" / "j1-embedding" / "clusters.json").read_text())
    for c in clusters[:5]:
        tel = db.norm_phone(c.get("telepon"))
        if not tel:
            continue
        lid_j1 = db.insert_returning_id(
            "INSERT INTO leads (nama, telepon, kota, kategori, rating, sumber, mode) "
            "VALUES (%s, %s, 'Surabaya', 'restoran', 4.7, 'maps', 'keyword') "
            "RETURNING id" % (db.esc(c["nama"]), db.esc(tel)))
        ids[f"J1-{c['nama']}"] = lid_j1
        db.exec_sql(
            "INSERT INTO lead_stages (lead_id, kategori) VALUES (%s, 'cold')"
            % db.esc(lid_j1))
    return ids


class Fase2Test(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Tegaskan DB uji di sini (bukan hanya saat impor): dalam satu
        # proses gabungan, test_tunda_b8 menimpa CRM_DB_NAME ke
        # crm_studio_test_b8 saat diimpor — tanpa baris ini seed + query
        # mendarat di DB B-8 (berisi sisa seed tunda) sehingga total_lead
        # jadi 22, bukan 16 (perbaikan gate 7 Des 2026 ~20:30 WIB).
        os.environ["CRM_DB_NAME"] = "crm_studio_test"
        buat_db_test()
        cls.ids = seed()

    def test_01_intent(self):
        kasus = [
            ("Saya tertarik, kirim demo dong", "tertarik"),
            ("Berapa biaya paketnya?", "tanya_harga"),
            ("Gimana cara join?", "tanya_join"),
            ("Minta nomor rekening", "tanya_rekening"),
            ("Sudah transfer, ini buktinya", "transaksi"),
            ("Tidak mau, terima kasih", "tolak"),
            ("STOP jangan kirim lagi", "stop"),
            ("Mahal, nggak cocok buat kami", "negatif"),
            ("Ok sip", "tidak_jelas"),
            ("", "tidak_jelas"),
        ]
        for teks, harap in kasus:
            got, conf, _ = intent_mod.classify(teks)
            self.assertEqual(got, harap, f"'{teks}' -> {got} (harap {harap})")
            self.assertGreaterEqual(conf, 0.5)

    def test_02_thread_transisi(self):
        for nama, _tel, balasan, intent_harap, stage_harap in THREADS:
            lid = self.ids[nama]
            hasil = memory.log_reply(lid, balasan)
            self.assertEqual(hasil["intent"], intent_harap, nama)
            self.assertEqual(hasil["ke"], stage_harap, nama)
            st = funnel.get_stage(lid)
            self.assertEqual(st["kategori"], stage_harap, nama)
            if stage_harap in ("warm", "hot"):
                self.assertGreaterEqual(st["tahap_percakapan"], 1, nama)
        # Negatif dari Cold: tetap Cold TAPI flag atensi menyala.
        st = funnel.get_stage(self.ids["Resto Uji Delapan"])
        self.assertTrue(st["flag_atensi"])

    def test_03_timeout_sweep(self):
        hasil = funnel.sweep_timeout(jeda_hari=2)
        self.assertEqual(len(hasil), 1)
        self.assertEqual(hasil[0]["ke"], "cold")
        st = funnel.get_stage(self.ids["Resto Uji Sepuluh"])
        self.assertEqual(st["kategori"], "cold")
        self.assertTrue(st["flag_atensi"])

    def test_04_blokir_kontak_ulang(self):
        lama = self.ids["Resto Uji Enam"]  # blokir sesudah test_02
        hasil = funnel.recontact_blocked(lama, "628000000099")
        self.assertEqual(hasil["kategori"], "cold")
        baru = db.query_one(
            "SELECT blokir_asal_id FROM leads WHERE id = %s" % db.esc(hasil["lead_baru_id"]))
        self.assertEqual(baru["blokir_asal_id"], lama)
        st_lama = funnel.get_stage(lama)
        self.assertEqual(st_lama["kategori"], "blokir")  # entri lama tetap tersimpan

    def test_05_transisi_ilegal_ditolak(self):
        # Hot -> timeout tidak diizinkan.
        lid = self.ids["Ayam Bakar Uji Tiga"]  # hot sesudah test_02
        with self.assertRaises(ValueError):
            funnel.advance_stage(lid, "timeout")

    def test_06_segmentasi_dan_skor(self):
        # 15 seed + 1 lead baru dari recontact_blocked di test_04 = 16.
        ringkas = segment.segment_leads()
        self.assertEqual(ringkas["total_lead"], 16)
        self.assertEqual(sum(ringkas["segmen_jenis"].values()), 16)
        self.assertIn("kopi-kedai", ringkas["segmen_jenis"])
        self.assertIn("seafood", ringkas["segmen_jenis"])
        skor = segment.score_all()
        self.assertEqual(skor["total"], 16)
        # Lead rating 4.8 + 500 ulasan + tanpa website/email: 48 + 5 = 53.
        s = db.query_one(
            "SELECT skor FROM leads WHERE id = %s" % db.esc(self.ids["Kopi Uji Satu"]))
        self.assertEqual(s["skor"], 53)

    def test_07_impor_embedding(self):
        hasil = segment.import_embeddings()
        self.assertGreaterEqual(hasil["cocok"], 5)
        n = db.query_scalar("SELECT count(*) FROM leads WHERE embedding IS NOT NULL")
        self.assertGreaterEqual(int(n), 5)
        # Kemiripan pgvector jalan: lead J1 punya tetangga.
        j1 = [k for k in self.ids if k.startswith("J1-")][0]
        mirip = segment.cari_mirip(self.ids[j1], k=3)
        self.assertGreaterEqual(len(mirip), 1)

    def test_08_draf_rag_nyambung(self):
        lid = self.ids["Kopi Uji Satu"]  # Warm, balasan "tertarik ... demo"
        d1 = draft_mod.draft_followup(lid, provider="template")
        self.assertIn("Kopi Uji Satu", d1["draf"])
        self.assertIn("demo", d1["draf"].lower())
        self.assertFalse(d1["fallback"])
        d2 = draft_mod.draft_followup(lid, provider="template")
        self.assertNotEqual(d1["draf"], d2["draf"])  # tidak identik beruntun
        tersimpan = db.query_scalar(
            "SELECT count(*) FROM messages WHERE lead_id = %s AND status='draf'"
            % db.esc(lid))
        self.assertGreaterEqual(int(tersimpan), 2)

    def test_09_ringkasan_thread(self):
        lid = self.ids["Ayam Bakar Uji Tiga"]
        ringkas = memory.summarize_thread(lid)
        self.assertIn("Ayam Bakar Uji Tiga", ringkas)
        self.assertIn("hot", ringkas)
        n = db.query_scalar(
            "SELECT count(*) FROM memories WHERE lead_id = %s" % db.esc(lid))
        self.assertGreaterEqual(int(n), 1)

    def test_10_webhook(self):
        env = dict(os.environ, WEBHOOK_PORT="3210")
        proc = subprocess.Popen([sys.executable, str(BASE / "webhook_server.py")],
                                env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        try:
            for _ in range(30):
                try:
                    with urllib.request.urlopen("http://127.0.0.1:3210/health",
                                                timeout=2) as r:
                        if r.status == 200:
                            break
                except Exception:
                    time.sleep(0.5)
            lid = self.ids["Seafood Uji Dua"]  # Warm sesudah test_02
            payload = {"event": "message", "session": "crm-pilot", "payload": {
                "from": "628000000002@c.us", "fromMe": False,
                "body": "Oke, kirim demo-nya", "timestamp": int(time.time())}}
            data = json.dumps(payload).encode()
            # Bila .env.webhook ada, sertakan HMAC yang benar (uji verifikasi).
            key_path = BASE / ".env.webhook"
            headers = {"Content-Type": "application/json"}
            if key_path.exists():
                key = ""
                for line in key_path.read_text().splitlines():
                    if line.startswith("WEBHOOK_HMAC_KEY="):
                        key = line.split("=", 1)[1].strip()
                if key:
                    headers["X-Webhook-Hmac"] = hmac_mod.new(
                        key.encode(), data, hashlib.sha512).hexdigest()
            req = urllib.request.Request(
                "http://127.0.0.1:3210/waha/webhook", data=data,
                headers=headers, method="POST")
            with urllib.request.urlopen(req, timeout=10) as r:
                self.assertEqual(r.status, 200)
                resp = json.loads(r.read())
            self.assertEqual(resp.get("aksi"), "diproses")
            n = db.query_scalar(
                "SELECT count(*) FROM messages WHERE lead_id = %s AND arah='masuk'"
                % db.esc(lid))
            self.assertGreaterEqual(int(n), 2)
        finally:
            proc.terminate()
            proc.wait(timeout=10)

    def test_11_mcp_smoke(self):
        proc = subprocess.Popen([sys.executable, str(BASE / "mcp_server.py")],
                                stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                text=True, env=dict(os.environ))
        try:
            def kirim(obj):
                proc.stdin.write(json.dumps(obj) + "\n")
                proc.stdin.flush()
                return json.loads(proc.stdout.readline())
            r = kirim({"jsonrpc": "2.0", "id": 1, "method": "initialize",
                       "params": {"protocolVersion": "2024-11-05",
                                  "capabilities": {}, "clientInfo": {"name": "t", "version": "0"}}})
            self.assertIn("result", r)
            r = kirim({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
            nama_tools = [t["name"] for t in r["result"]["tools"]]
            # Server tumbuh dari 8 tool (Fase 2) menjadi 20 (Fase 3: +4
            # channels; Fase 5: +4 scrape +4 dashboard) lalu 36 (Fase 4
            # build scrape: +16 tool job/enrichment/flow/mutu/sosial),
            # lalu 39 (R40: +1 scrape_telegram_group).
            # Uji Fase 2 memeriksa 8 tool Fase 2-nya ADA, bukan jumlah total.
            self.assertEqual(len(nama_tools), 39)
            for wajib in ("segment_leads", "tag_lead", "score_lead",
                          "draft_followup", "advance_stage",
                          "summarize_thread", "log_reply",
                          "get_lead_history"):
                self.assertIn(wajib, nama_tools)
            self.assertIn("draft_followup", nama_tools)
            lid = self.ids["Kopi Uji Satu"]
            r = kirim({"jsonrpc": "2.0", "id": 3, "method": "tools/call",
                       "params": {"name": "get_lead_history",
                                  "arguments": {"lead_id": lid}}})
            isi = json.loads(r["result"]["content"][0]["text"])
            self.assertEqual(isi["lead"]["nama"], "Kopi Uji Satu")
            self.assertGreaterEqual(len(isi["pesan"]), 2)
        finally:
            proc.stdin.close()
            proc.wait(timeout=10)

    def test_12_ollama_stub(self):
        class Stub(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_POST(self):
                panjang = int(self.headers.get("Content-Length") or 0)
                self.rfile.read(panjang)
                data = json.dumps({"message": {"content":
                    "Draf stub Ollama untuk Kopi Uji Satu."}}).encode()
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

        srv = ThreadingHTTPServer(("127.0.0.1", 0), Stub)
        port = srv.server_address[1]
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        try:
            draft_mod.OLLAMA_BASE = f"http://127.0.0.1:{port}"
            lid = self.ids["Kopi Uji Satu"]
            hasil = draft_mod.draft_followup(lid, provider="ollama")
            self.assertEqual(hasil["provider"], "ollama")
            self.assertFalse(hasil["fallback"])
            self.assertIn("Draf stub Ollama", hasil["draf"])
        finally:
            srv.shutdown()


if __name__ == "__main__":
    unittest.main(verbosity=2)
