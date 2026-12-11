#!/usr/bin/env python3
"""Uji balasan real-time R48 Tahap 1 (worker + webhook + Inbox/takeover).

Seed: lead sintetis berlabel UJI (TIDAK PERNAH di DB nyata `crm_studio`).
Kirim nyata WA diuji lewat STUB server lokal (bukan WAHA asli); model
diuji lewat STUB Ollama lokal (bukan MacBook) — kecuali uji model-mati
yang memakai port tertutup. Server Studio uji di port 3406.
Jalankan: TZ=Asia/Jakarta python3 code/test_balasan_realtime.py
Uji kirim (balasan otomatis worker) TIDAK butuh jam aktif: setUp menambal
konstanta jam worker + channels ke 0-24 (pola yang sama dipakai test_14
untuk menguji luar jam) supaya suite hijau kapan pun dijalankan.
Pengecualian: langkah balas manual HTTP di test_17 memanggil server
Studio uji (subproses port 3406) yang konstantanya tidak bisa ditambal
dari proses uji — langkah itu tetap butuh jam aktif 09:00-20:00 WIB.
DB scratch dibuat ulang tiap run (buat_db_test: 001-012).
"""

import http.client
import json
import os
import subprocess
import sys
import threading
import time
import unittest
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from zoneinfo import ZoneInfo

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE))
os.environ["CRM_DB_NAME"] = "crm_studio_test"

WIB = ZoneInfo("Asia/Jakarta")
PORT_STUDIO = 3406
TOKEN_UJI = "TOKEN-UJI-BALASAN-3406"
ONB_UJI = "/tmp/onboarding-uji-balasan.json"
SESI_UJI = "/tmp/sesi-uji-balasan.json"

# Respons model yang akan diberikan stub Ollama, berurutan (pop per
# panggilan). Bila kosong, stub menjawab tafsiran tidak_jelas default.
OLAMA_RESPONSES: list[str] = []
WAHA_DITERIMA: list[dict] = []


class StubHandler(BaseHTTPRequestHandler):
    """Stub WAHA (/api/sendText) + Ollama (/api/chat) untuk uji."""

    def log_message(self, *args):
        pass

    def _kirim(self, kode: int, obj: dict) -> None:
        data = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(kode)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        panjang = int(self.headers.get("Content-Length") or 0)
        body = json.loads(self.rfile.read(panjang) or b"{}")
        if self.path == "/api/sendText":
            WAHA_DITERIMA.append(body)
            self._kirim(200, {"messageId": f"wamid.stub{len(WAHA_DITERIMA)}"})
            return
        if self.path == "/api/chat":
            if OLAMA_RESPONSES:
                isi = OLAMA_RESPONSES.pop(0)
            else:
                isi = json.dumps({"niat": "tidak_jelas", "confidence": 0.9,
                                  "butuh_manusia": True,
                                  "alasan": "jawaban default stub"})
            self._kirim(200, {"model": "qwen2.5:3b",
                              "message": {"role": "assistant", "content": isi},
                              "done": True})
            return
        self._kirim(404, {"error": "tidak dikenal"})


def _tafsir_json(niat: str, confidence: float = 0.9,
                 butuh_manusia: bool = False) -> str:
    return json.dumps({"niat": niat, "confidence": confidence,
                       "butuh_manusia": butuh_manusia,
                       "alasan": f"stub: {niat}"}, ensure_ascii=False)


import lisensi  # noqa: E402
lisensi.pasang_lisensi_uji(tier="A", hari=365)

import balasan_realtime as worker  # noqa: E402
import campaign_runner as runner_mod  # noqa: E402
import channels  # noqa: E402
import crm_db as db  # noqa: E402
import funnel  # noqa: E402
import memory  # noqa: E402
import webhook_server as webhook_mod  # noqa: E402
from test_fase3 import buat_db_test  # noqa: E402


def _buat_lead(nama: str, telepon: str, stage: str = "cold") -> str:
    lid = db.insert_returning_id(
        "INSERT INTO leads (nama, telepon, kota, kategori, rating, "
        "jumlah_ulasan, sumber, mode, skor) VALUES (%s, %s, 'Surabaya', "
        "'restoran', 4.8, 500, 'maps', 'keyword', 70) RETURNING id"
        % (db.esc(nama), db.esc(telepon)))
    db.exec_sql("INSERT INTO lead_stages (lead_id, kategori) VALUES (%s, %s)"
                % (db.esc(lid), db.esc(stage)))
    return lid


def _pesan_masuk(lead_id: str, isi: str, detik_lalu: int = 20) -> str:
    """Sisipkan pesan masuk + baris antrean (dibuat detik_lalu yang lalu
    supaya jendela debounce 15 dtk sudah tertutup). Return id pesan."""
    intent, _conf, _cocok = __import__("intent").classify(isi)
    mid = db.insert_returning_id(
        "INSERT INTO messages (lead_id, arah, isi, channel, status, intent, "
        "waktu) VALUES (%s, 'masuk', %s, 'whatsapp', 'dibalas', %s, "
        "now() - interval '%s seconds') RETURNING id"
        % (db.esc(lead_id), db.esc(isi), db.esc(intent), detik_lalu))
    db.exec_sql(
        "INSERT INTO antrean_balasan (message_masuk_id, provider_msg_id, "
        "lead_id, channel, dibuat) VALUES (%s, %s, %s, 'whatsapp', "
        "now() - interval '%s seconds')"
        % (db.esc(mid), db.esc("whatsapp:wamid.uji-" + mid[:8]),
           db.esc(lead_id), detik_lalu))
    return mid


def _lewati_jeda(lead_id: str) -> None:
    """Mundurkan terakhir_dibalas_ai 60 detik (simulasikan waktu berlalu)
    supaya gerbang jeda 30 detik antar balasan AI tidak menahan siklus
    berikutnya dalam satu uji."""
    db.exec_sql(
        "UPDATE lead_stages SET terakhir_dibalas_ai = "
        "now() - interval '60 seconds' WHERE lead_id = %s"
        % db.esc(lead_id))


def _hapus_lead(lead_id: str) -> None:
    for tabel in ("balasan_ai", "antrean_balasan", "closing",
                  "pemicu_panggilan", "memories", "messages",
                  "mode_lead_ai", "lead_segments", "lead_stages"):
        try:
            db.exec_sql("DELETE FROM %s WHERE lead_id = %s"
                        % (tabel, db.esc(lead_id)))
        except SystemExit:
            pass
    try:
        db.exec_sql("DELETE FROM leads WHERE id = %s" % db.esc(lead_id))
    except SystemExit:
        pass


def _keluar_terkirim(lead_id: str) -> list[dict]:
    return db.query(
        "SELECT * FROM messages WHERE lead_id = %s AND arah = 'keluar' "
        "ORDER BY waktu" % db.esc(lead_id))


def _balasan_ai(lead_id: str) -> list[dict]:
    return db.query(
        "SELECT * FROM balasan_ai WHERE lead_id = %s ORDER BY waktu"
        % db.esc(lead_id))


class TestBalasanRealtime(unittest.TestCase):
    server: subprocess.Popen | None = None
    cookie: str = ""

    @classmethod
    def setUpClass(cls):
        # Tegaskan DB uji di sini (bukan hanya saat impor): dalam satu
        # proses gabungan, test_tunda_b8 menimpa CRM_DB_NAME ke
        # crm_studio_test_b8 saat diimpor — tanpa baris ini semua query
        # proses uji mendarat di DB B-8 sementara subproses (runner,
        # server Studio) memakai TEST_DB eksplisit (perbaikan gate 7 Des
        # 2026 ~20:30 WIB).
        os.environ["CRM_DB_NAME"] = "crm_studio_test"
        buat_db_test()
        # Stub WAHA + Ollama (port acak).
        cls.stub = ThreadingHTTPServer(("127.0.0.1", 0), StubHandler)
        cls.port_stub = cls.stub.server_address[1]
        cls.thread = threading.Thread(target=cls.stub.serve_forever,
                                      daemon=True)
        cls.thread.start()
        # Simpan nilai lama (perbaikan gate 7 Des 2026): stub WAHA +
        # Ollama ini menimpa env proses-global + atribut modul; tanpa
        # pemulihan, suite berikut (g3, lisensi_ui, fase4_scrape) mewarisi
        # URL stub yang sudah mati -> "server WAHA tidak menjawab" dan
        # kesiapan_kirim False di gate penuh, padahal lolos bila jalan
        # sendiri. Dipulihkan di tearDownClass.
        cls._waha_url_env_lama = os.environ.get("WAHA_URL")
        cls._ollama_url_env_lama = os.environ.get("OLLAMA_BASE_URL")
        cls._waha_url_modul_lama = channels.WAHA_URL
        cls._ollama_base_modul_lama = worker.OLLAMA_BASE
        os.environ["WAHA_URL"] = f"http://127.0.0.1:{cls.port_stub}"
        os.environ["OLLAMA_BASE_URL"] = f"http://127.0.0.1:{cls.port_stub}"
        # Modul worker sudah ter-import di atas (env dibaca saat import) —
        # arahkan ulang konstantanya ke stub (impor terjadi sebelum stub
        # hidup, jadi nilai default masih menunjuk 127.0.0.1:3000/11434).
        channels.WAHA_URL = f"http://127.0.0.1:{cls.port_stub}"
        worker.OLLAMA_BASE = f"http://127.0.0.1:{cls.port_stub}"
        # Server Studio uji (subproses, port 3406).
        for p in (ONB_UJI, SESI_UJI):
            Path(p).unlink(missing_ok=True)
        env = dict(os.environ, CRM_DB_NAME="crm_studio_test",
                   STUDIO_PORT=str(PORT_STUDIO),
                   STUDIO_ONBOARDING_PATH=ONB_UJI, STUDIO_SESI_PATH=SESI_UJI,
                   WAHA_URL=f"http://127.0.0.1:{cls.port_stub}")
        env["STUDIO_TOKEN"] = TOKEN_UJI
        env["CRM_LICENCE_FILE"] = os.environ["CRM_LICENCE_FILE"]
        env["CRM_LICENCE_PUBKEY"] = os.environ["CRM_LICENCE_PUBKEY"]
        cls.server = subprocess.Popen(
            [sys.executable, str(BASE / "studio_server.py")], env=env,
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(40):
            try:
                conn = http.client.HTTPConnection("127.0.0.1", PORT_STUDIO,
                                                  timeout=5)
                conn.request("GET", "/health")
                resp = conn.getresponse()
                resp.read()
                conn.close()
                if resp.status == 200:
                    break
            except Exception:
                time.sleep(0.5)
        else:
            raise SystemExit("studio server uji balasan tidak jalan")
        # Login owner -> cookie sesi.
        conn = http.client.HTTPConnection("127.0.0.1", PORT_STUDIO, timeout=15)
        body = urllib.parse.urlencode(
            {"akun_binder": "patria", "kode": TOKEN_UJI}).encode()
        conn.request("POST", "/api/masuk", body=body, headers={
            "Content-Type": "application/x-www-form-urlencoded"})
        resp = conn.getresponse()
        resp.read()
        assert resp.status == 303, f"login uji gagal: {resp.status}"
        cookie = resp.headers.get("Set-Cookie") or ""
        conn.close()
        cls.cookie = cookie.split(";")[0]

    @classmethod
    def tearDownClass(cls):
        if cls.server is not None:
            cls.server.terminate()
            try:
                cls.server.wait(timeout=10)
            except subprocess.TimeoutExpired:
                cls.server.kill()
            cls.server = None
        cls.stub.shutdown()
        # Pulihkan env + atribut modul yang ditimpa setUpClass (lihat
        # komentar di atas): suite berikut harus kembali ke WAHA/Ollama
        # live, bukan stub yang sudah mati.
        if hasattr(cls, "_waha_url_env_lama"):
            for nama, lama in (("WAHA_URL", cls._waha_url_env_lama),
                               ("OLLAMA_BASE_URL", cls._ollama_url_env_lama)):
                if lama is None:
                    os.environ.pop(nama, None)
                else:
                    os.environ[nama] = lama
            channels.WAHA_URL = cls._waha_url_modul_lama
            worker.OLLAMA_BASE = cls._ollama_base_modul_lama
        for p in (ONB_UJI, SESI_UJI):
            Path(p).unlink(missing_ok=True)

    def setUp(self):
        OLAMA_RESPONSES.clear()
        WAHA_DITERIMA.clear()
        # Tambal jam aktif ke 0-24 (worker + channels): uji kirim menguji
        # logika balasan (debounce, niat, template, cap), bukan jam.
        # Perilaku luar jam tetap diuji test_14 (0,0). Simpan nilai asli
        # untuk dikembalikan di tearDown.
        self._jam_worker = (worker.JAM_MULAI, worker.JAM_SELESAI)
        self._jam_channels = (channels.JAM_MULAI, channels.JAM_SELESAI)
        worker.JAM_MULAI, worker.JAM_SELESAI = 0, 24
        channels.JAM_MULAI, channels.JAM_SELESAI = 0, 24

    def tearDown(self):
        worker.JAM_MULAI, worker.JAM_SELESAI = self._jam_worker
        channels.JAM_MULAI, channels.JAM_SELESAI = self._jam_channels

    def _http(self, metode: str, path: str, fields: dict | None = None):
        conn = http.client.HTTPConnection("127.0.0.1", PORT_STUDIO, timeout=15)
        body = (urllib.parse.urlencode(fields or {}).encode()
                if fields is not None else None)
        headers = {"Cookie": self.cookie}
        if body is not None:
            headers["Content-Type"] = "application/x-www-form-urlencoded"
        conn.request(metode, path, body=body, headers=headers)
        resp = conn.getresponse()
        data = resp.read().decode(errors="replace")
        conn.close()
        return resp.status, data

    # -- 1.1 migrasi --
    def test_01_migrasi_012(self):
        tabel = {r["table_name"] for r in db.query(
            "SELECT table_name FROM information_schema.tables WHERE "
            "table_name IN ('balasan_ai','mode_lead_ai','closing',"
            "'pemicu_panggilan','antrean_balasan')")}
        for t in ("balasan_ai", "mode_lead_ai", "closing",
                  "pemicu_panggilan", "antrean_balasan"):
            self.assertIn(t, tabel, f"tabel {t} tidak ada")
        cols = {r["column_name"] for r in db.query(
            "SELECT column_name FROM information_schema.columns WHERE "
            "table_name = 'messages' AND column_name IN ('asal',"
            "'playbook_versi','provider_msg_id')")}
        self.assertEqual(cols, {"asal", "playbook_versi", "provider_msg_id"})
        cols = {r["column_name"] for r in db.query(
            "SELECT column_name FROM information_schema.columns WHERE "
            "table_name = 'lead_stages' AND column_name IN "
            "('persetujuan_suara','izin_wa','terakhir_dibalas_ai')")}
        self.assertEqual(cols, {"persetujuan_suara", "izin_wa",
                                "terakhir_dibalas_ai"})

    # -- dedup webhook --
    def test_02_webhook_dedup(self):
        lid = _buat_lead("UJI Dedup", "628000000210")
        try:
            payload = {"from": "628000000210@c.us", "body": "halo",
                       "id": "wamid.dedup1"}
            r1 = webhook_mod.tangani_pesan(payload)
            self.assertEqual(r1["aksi"], "diproses")
            r2 = webhook_mod.tangani_pesan(payload)
            self.assertEqual(r2["aksi"], "duplikat")
            masuk = db.query(
                "SELECT * FROM messages WHERE lead_id = %s AND arah = 'masuk'"
                % db.esc(lid))
            self.assertEqual(len(masuk), 1, "duplikat ikut tercatat")
            antre = db.query(
                "SELECT * FROM antrean_balasan WHERE lead_id = %s"
                % db.esc(lid))
            self.assertEqual(len(antre), 1, "duplikat ikut diantrekan")
        finally:
            _hapus_lead(lid)

    # -- debounce: 3 pesan beruntun -> 1 balasan --
    def test_03_debounce_batch(self):
        lid = _buat_lead("UJI Debounce", "628000000211")
        try:
            OLAMA_RESPONSES.append(_tafsir_json("tidak_jelas"))
            for isi in ("halo", "masih ada?", "saya mau tanya"):
                _pesan_masuk(lid, isi)
            hasil = worker._siklus()
            self.assertEqual(hasil["diproses"], 1)
            self.assertEqual(len(_keluar_terkirim(lid)), 1,
                             "3 pesan beruntun harus dijawab sekali")
            self.assertEqual(_keluar_terkirim(lid)[0]["isi"], worker.T1)
            antre = db.query(
                "SELECT status FROM antrean_balasan WHERE lead_id = %s"
                % db.esc(lid))
            self.assertTrue(all(a["status"] == "selesai" for a in antre))
            self.assertEqual(len(antre), 3)
            self.assertEqual(len(WAHA_DITERIMA), 1)
        finally:
            _hapus_lead(lid)

    # -- debounce: jendela masih terbuka -> belum diproses --
    def test_04_debounce_window_open(self):
        lid = _buat_lead("UJI Window", "628000000212")
        try:
            _pesan_masuk(lid, "halo", detik_lalu=0)
            hasil = worker._siklus()
            self.assertEqual(hasil["diproses"], 0)
            self.assertEqual(len(_keluar_terkirim(lid)), 0)
            antre = db.query_one(
                "SELECT status FROM antrean_balasan WHERE lead_id = %s"
                % db.esc(lid))
            self.assertEqual(antre["status"], "menunggu")
        finally:
            _hapus_lead(lid)

    # -- rule dulu: stop tidak bisa dibalik model --
    def test_05_rule_dulu_stop(self):
        lid = _buat_lead("UJI Stop", "628000000213")
        try:
            # Model (stub) berbohong: membaca "berhenti" sebagai tertarik.
            OLAMA_RESPONSES.append(_tafsir_json("tertarik", 0.99))
            # Jalur webhook asli: log_reply mengklasifikasi + funnel ke Blokir.
            r = webhook_mod.tangani_pesan(
                {"from": "628000000213@c.us", "body": "berhenti",
                 "id": "wamid.stop5"})
            self.assertEqual(r["aksi"], "diproses")
            db.exec_sql(
                "UPDATE antrean_balasan SET dibuat = now() - interval "
                "'20 seconds' WHERE lead_id = %s" % db.esc(lid))
            hasil = worker._siklus()
            self.assertEqual(hasil["diproses"], 1)
            self.assertEqual(len(_keluar_terkirim(lid)), 0,
                             "stop tidak boleh dibalas")
            self.assertEqual(len(WAHA_DITERIMA), 0)
            stage = funnel.get_stage(lid)
            self.assertEqual(stage["kategori"], "blokir")
            ba = _balasan_ai(lid)
            self.assertEqual(len(ba), 1)
            self.assertEqual(ba[0]["keputusan"], "ditolak")
            self.assertIsNone(ba[0]["tafsiran_model"],
                              "model tidak boleh dipanggil untuk niat aman")
            self.assertEqual(len(OLAMA_RESPONSES), 1,
                             "model tidak boleh dipanggil untuk niat aman")
        finally:
            _hapus_lead(lid)

    # -- tidak_jelas pertama -> T1 + tafsiran tercatat --
    def test_06_tidak_jelas_pertama(self):
        lid = _buat_lead("UJI TidakJelas1", "628000000214")
        try:
            OLAMA_RESPONSES.append(_tafsir_json("tidak_jelas"))
            _pesan_masuk(lid, "halo")
            worker._siklus()
            keluar = _keluar_terkirim(lid)
            self.assertEqual(len(keluar), 1)
            self.assertEqual(keluar[0]["isi"], worker.T1)
            self.assertEqual(keluar[0]["asal"], "balasan_ai")
            ba = _balasan_ai(lid)
            self.assertEqual(len(ba), 1)
            self.assertEqual(ba[0]["keputusan"], "kirim")
            self.assertEqual(ba[0]["intent_masuk"], "tidak_jelas")
            self.assertIsNotNone(ba[0]["tafsiran_model"])
            self.assertEqual(ba[0]["tafsiran_model"]["niat"], "tidak_jelas")
            self.assertEqual(ba[0]["model"], "qwen2.5:3b")
        finally:
            _hapus_lead(lid)

    # -- tidak_jelas 2x beruntun -> T2 + jeda_manusia --
    def test_07_tidak_jelas_kedua(self):
        lid = _buat_lead("UJI TidakJelas2", "628000000215")
        try:
            # Balasan tidak_jelas SEBELUMNYA (60 dtk lalu — harus lebih
            # tua dari pesan batch ini supaya terhitung "beruntun").
            db.exec_sql(
                "INSERT INTO messages (lead_id, arah, isi, channel, status, "
                "intent, waktu) VALUES (%s, 'masuk', 'halo', 'whatsapp', "
                "'dibalas', 'tidak_jelas', now() - interval '60 seconds')"
                % db.esc(lid))
            OLAMA_RESPONSES.append(_tafsir_json("tidak_jelas"))
            _pesan_masuk(lid, "halo")
            worker._siklus()
            keluar = _keluar_terkirim(lid)
            self.assertEqual(len(keluar), 1)
            self.assertEqual(keluar[0]["isi"], worker.T2)
            mode = db.query_one(
                "SELECT mode FROM mode_lead_ai WHERE lead_id = %s"
                % db.esc(lid))
            self.assertEqual(mode["mode"], "jeda_manusia")
        finally:
            _hapus_lead(lid)

    # -- tanya_harga -> T2 + draf model (bukan harga karangan) --
    def test_08_tanya_harga(self):
        lid = _buat_lead("UJI Harga", "628000000216")
        try:
            OLAMA_RESPONSES.append(
                "Baik, saya sambungkan ke tim kami untuk info paket dan "
                "harganya ya — mohon tunggu sebentar.")
            _pesan_masuk(lid, "berapa harganya?")
            worker._siklus()
            keluar = _keluar_terkirim(lid)
            self.assertEqual(len(keluar), 1)
            self.assertEqual(keluar[0]["isi"], worker.T2,
                             "jawaban harga TIDAK dikirim otomatis")
            ba = _balasan_ai(lid)
            self.assertEqual(ba[0]["keputusan"], "kirim")
            self.assertIsNotNone(ba[0]["draf_teks"])
            self.assertIn("tim kami", ba[0]["draf_teks"])
        finally:
            _hapus_lead(lid)

    # -- transaksi -> T4 + closing (nominal NULL) --
    def test_09_transaksi(self):
        lid = _buat_lead("UJI Transaksi", "628000000217")
        try:
            _pesan_masuk(lid, "sudah transfer ya")
            worker._siklus()
            keluar = _keluar_terkirim(lid)
            self.assertEqual(len(keluar), 1)
            self.assertEqual(keluar[0]["isi"], worker.T4)
            closing = db.query(
                "SELECT * FROM closing WHERE lead_id = %s" % db.esc(lid))
            self.assertEqual(len(closing), 1)
            self.assertEqual(closing[0]["jenis"], "transaksi")
            self.assertIsNone(closing[0]["nominal"],
                              "nominal tidak diekstrak otomatis dari teks")
        finally:
            _hapus_lead(lid)

    # -- model mati -> fallback template, bukan galat --
    def test_10_model_mati(self):
        lid = _buat_lead("UJI ModelMati", "628000000218")
        lama = worker.OLLAMA_BASE
        try:
            worker.OLLAMA_BASE = "http://127.0.0.1:9"  # port tertutup
            _pesan_masuk(lid, "halo")
            hasil = worker._siklus()
            self.assertEqual(hasil["diproses"], 1)
            keluar = _keluar_terkirim(lid)
            self.assertEqual(len(keluar), 1)
            self.assertEqual(keluar[0]["isi"], worker.T1)
            ba = _balasan_ai(lid)
            self.assertIsNone(ba[0]["tafsiran_model"])
            # tanya_harga dengan model mati: T2 tetap terkirim, draf kosong.
            _lewati_jeda(lid)
            _pesan_masuk(lid, "berapa harganya?")
            worker._siklus()
            keluar = _keluar_terkirim(lid)
            self.assertEqual(len(keluar), 2)
            self.assertEqual(keluar[1]["isi"], worker.T2)
            ba = _balasan_ai(lid)
            self.assertIsNone(ba[1]["draf_teks"])
        finally:
            worker.OLLAMA_BASE = lama
            _hapus_lead(lid)

    # -- larangan confidence-gate: model tidak bisa membalik rule-based --
    def test_11_confidence_bukan_gerbang(self):
        lid = _buat_lead("UJI Confidence", "628000000219")
        try:
            # Model mengklaim "tertarik" confidence 0.99 untuk "halo".
            OLAMA_RESPONSES.append(_tafsir_json("tertarik", 0.99))
            _pesan_masuk(lid, "halo")
            worker._siklus()
            keluar = _keluar_terkirim(lid)
            self.assertEqual(len(keluar), 1)
            self.assertEqual(keluar[0]["isi"], worker.T1,
                             "tidak_jelas TIDAK BOLEH jadi tertarik")
            ba = _balasan_ai(lid)
            self.assertEqual(ba[0]["tafsiran_model"]["niat"], "tertarik",
                             "klaim model tercatat — tapi tidak diikuti")
            self.assertEqual(ba[0]["confidence"], 0.5,
                             "confidence yang dicatat = rule-based, bukan model")
        finally:
            _hapus_lead(lid)
        # Niat jelas (tertarik) pada lead SEGAR tidak memanggil model sama
        # sekali — walau stub sudah disiapkan jawaban "stop".
        lid2 = _buat_lead("UJI Confidence2", "628000000219")
        try:
            OLAMA_RESPONSES.append(_tafsir_json("stop", 0.1))
            _pesan_masuk(lid2, "boleh, kirim dulu")
            worker._siklus()
            keluar = _keluar_terkirim(lid2)
            self.assertEqual(len(keluar), 1)
            self.assertEqual(keluar[0]["isi"], worker.T1)
            self.assertEqual(len(OLAMA_RESPONSES), 1,
                             "model tidak boleh dipanggil untuk niat jelas")
            ba = _balasan_ai(lid2)
            self.assertIsNone(ba[0]["tafsiran_model"])
        finally:
            _hapus_lead(lid2)

    # -- takeover: manusia_saja -> tanpa balasan --
    def test_12_takeover_manusia_saja(self):
        lid = _buat_lead("UJI ManusiaSaja", "628000000220")
        try:
            db.exec_sql(
                "INSERT INTO mode_lead_ai (lead_id, mode, diubah_oleh, alasan) "
                "VALUES (%s, 'manusia_saja', 'operator', 'uji') "
                "ON CONFLICT (lead_id) DO UPDATE SET mode = 'manusia_saja'"
                % db.esc(lid))
            _pesan_masuk(lid, "halo")
            worker._siklus()
            self.assertEqual(len(_keluar_terkirim(lid)), 0)
            ba = _balasan_ai(lid)
            self.assertEqual(ba[0]["keputusan"], "ditolak")
            self.assertIn("manusia_saja", ba[0]["alasan"])
        finally:
            _hapus_lead(lid)

    # -- jeda_manusia kedaluwarsa (>24 jam) -> kembali ke AI --
    def test_13_jeda_kedaluwarsa(self):
        lid = _buat_lead("UJI JedaKedaluwarsa", "628000000221")
        try:
            db.exec_sql(
                "INSERT INTO mode_lead_ai (lead_id, mode, diubah_oleh, "
                "diubah_waktu, alasan) VALUES (%s, 'jeda_manusia', 'operator', "
                "now() - interval '25 hours', 'uji') "
                "ON CONFLICT (lead_id) DO UPDATE SET mode = 'jeda_manusia', "
                "diubah_waktu = now() - interval '25 hours'"
                % db.esc(lid))
            OLAMA_RESPONSES.append(_tafsir_json("tidak_jelas"))
            _pesan_masuk(lid, "halo")
            worker._siklus()
            mode = db.query_one(
                "SELECT mode FROM mode_lead_ai WHERE lead_id = %s"
                % db.esc(lid))
            self.assertEqual(mode["mode"], "ai_aktif")
            self.assertEqual(len(_keluar_terkirim(lid)), 1)
        finally:
            _hapus_lead(lid)

    # -- di luar jam aktif -> antrekan (proses_sesudah terisi) --
    def test_14_di_luar_jam(self):
        lid = _buat_lead("UJI LuarJam", "628000000222")
        lama_mulai, lama_selesai = worker.JAM_MULAI, worker.JAM_SELESAI
        lama_c_mulai, lama_c_selesai = (channels.JAM_MULAI,
                                       channels.JAM_SELESAI)
        try:
            # setUp menambal jam ke 0-24; uji ini menimpa jadi 0,0 (jam
            # aktif kosong) di worker + channels.
            worker.JAM_MULAI, worker.JAM_SELESAI = 0, 0
            channels.JAM_MULAI, channels.JAM_SELESAI = 0, 0
            _pesan_masuk(lid, "halo")
            worker._siklus()
            self.assertEqual(len(_keluar_terkirim(lid)), 0)
            ba = _balasan_ai(lid)
            self.assertEqual(ba[0]["keputusan"], "antrekan")
            antre = db.query_one(
                "SELECT status, proses_sesudah FROM antrean_balasan "
                "WHERE lead_id = %s" % db.esc(lid))
            self.assertEqual(antre["status"], "menunggu")
            self.assertIsNotNone(antre["proses_sesudah"])
        finally:
            worker.JAM_MULAI, worker.JAM_SELESAI = lama_mulai, lama_selesai
            channels.JAM_MULAI, channels.JAM_SELESAI = (lama_c_mulai,
                                                       lama_c_selesai)
            _hapus_lead(lid)

    # -- cap harian habis -> antrekan --
    # Catatan: migrasi 006/008 menyemai akun default di DB uji, jadi gerbang
    # cap worker memakai cap PER AKUN (boleh_kirim_akun), bukan tabel
    # pengirim. Uji ini mengecilkan cap akun default WA jadi 1.
    def test_15_cap_harian(self):
        lid = _buat_lead("UJI Cap", "628000000223")
        akun = channels.akun_default("whatsapp")
        assert akun is not None, "akun default WA tidak ada di DB uji"
        asli = db.query_one(
            "SELECT cap_maks, mulai FROM akun_operator WHERE id = %s"
            % db.esc(akun["id"]))
        try:
            db.exec_sql(
                "UPDATE akun_operator SET cap_maks = 1, mulai = CURRENT_DATE "
                "WHERE id = %s" % db.esc(akun["id"]))
            db.exec_sql(
                "INSERT INTO messages (lead_id, arah, isi, channel, status, "
                "waktu) VALUES (%s, 'keluar', 'pesan lama', 'whatsapp', "
                "'terkirim', now())" % db.esc(lid))
            _pesan_masuk(lid, "halo")
            worker._siklus()
            self.assertEqual(len(_keluar_terkirim(lid)), 1,
                             "hanya pesan lama — tidak ada balasan baru")
            ba = _balasan_ai(lid)
            self.assertEqual(ba[0]["keputusan"], "antrekan")
            self.assertIn("cap", ba[0]["alasan"])
        finally:
            db.exec_sql(
                "UPDATE akun_operator SET cap_maks = %s, mulai = %s WHERE id = %s"
                % (db.esc(asli["cap_maks"]), db.esc(asli["mulai"]),
                   db.esc(akun["id"])))
            _hapus_lead(lid)

    # -- runner mengalah pada chat live (R48-K14) --
    def test_16_runner_mengalah(self):
        seg = db.insert_returning_id(
            "INSERT INTO segments (nama, aturan) VALUES ('Segmen Uji Balasan', '{}') "
            "RETURNING id")
        camp = db.insert_returning_id(
            "INSERT INTO campaigns (nama, segment_id, channel, channels, "
            "aturan, status) VALUES ('Kampanye Uji Balasan', %s, 'whatsapp', "
            "ARRAY['whatsapp'], '{\"batas_harian\": 20}', 'berjalan') "
            "RETURNING id" % db.esc(seg))
        lid_live = _buat_lead("UJI RunnerLive", "628000000224")
        lid_tenang = _buat_lead("UJI RunnerTenang", "628000000225")
        try:
            for lid in (lid_live, lid_tenang):
                db.exec_sql(
                    "INSERT INTO lead_segments (lead_id, segment_id) VALUES (%s, %s)"
                    % (db.esc(lid), db.esc(seg)))
            memory.log_reply(lid_live, "halo", channel="whatsapp")
            hasil = runner_mod.jalankan(camp, dry_run=True, maks=None)
            self.assertEqual(hasil["dilewati"], 1,
                             "lead dengan chat live <24 jam harus dilewati")
            self.assertEqual(hasil["draf"], 1,
                             "lead tanpa chat live tetap dibuatkan draf")
        finally:
            for lid in (lid_live, lid_tenang):
                _hapus_lead(lid)
            db.exec_sql("DELETE FROM campaigns WHERE id = %s" % db.esc(camp))
            db.exec_sql("DELETE FROM segments WHERE id = %s" % db.esc(seg))

    # -- HTTP: Inbox + balas manual + takeover + tinjau --
    def test_17_http_inbox(self):
        lid = _buat_lead("UJI HTTP", "628000000226")
        try:
            webhook_mod.tangani_pesan(
                {"from": "628000000226@c.us", "body": "halo",
                 "id": "wamid.http17"})
            code, body = self._http("GET", "/inbox")
            self.assertEqual(code, 200)
            self.assertIn("Tinjauan balasan AI", body)
            self.assertIn("Ambil alih", body)
            code, _ = self._http("POST", "/api/inbox/ambil-alih",
                                 {"lead_id": lid, "kembali": "/inbox"})
            self.assertEqual(code, 303)
            mode = db.query_one(
                "SELECT mode FROM mode_lead_ai WHERE lead_id = %s"
                % db.esc(lid))
            self.assertEqual(mode["mode"], "jeda_manusia")
            code, body = self._http("GET", f"/leads/{lid}")
            self.assertEqual(code, 200)
            self.assertIn("Serahkan ke AI", body)
            self.assertIn("Dijeda", body)
            code, _ = self._http("POST", "/api/inbox/balas",
                                 {"lead_id": lid, "channel": "whatsapp",
                                  "isi": "Halo, ini tim BINDER. Ada yang bisa dibantu?",
                                  "kembali": f"/leads/{lid}"})
            self.assertEqual(code, 303)
            keluar = _keluar_terkirim(lid)
            self.assertEqual(len(keluar), 1)
            self.assertEqual(keluar[0]["asal"], "manual")
            self.assertEqual(len(WAHA_DITERIMA), 1)
            self.assertIn("tim BINDER", WAHA_DITERIMA[0]["text"])
            code, _ = self._http("POST", "/api/inbox/serahkan-ai",
                                 {"lead_id": lid, "kembali": "/inbox"})
            self.assertEqual(code, 303)
            mode = db.query_one(
                "SELECT mode FROM mode_lead_ai WHERE lead_id = %s"
                % db.esc(lid))
            self.assertEqual(mode["mode"], "ai_aktif")
            # Antrean webhook dari langkah 2 sudah berumur detik — mundurkan
            # supaya jendela debounce 15 detik tertutup sebelum siklus.
            db.exec_sql(
                "UPDATE antrean_balasan SET dibuat = now() - interval "
                "'20 seconds' WHERE lead_id = %s" % db.esc(lid))
            OLAMA_RESPONSES.append(_tafsir_json("tidak_jelas"))
            worker._siklus()
            ba = _balasan_ai(lid)
            self.assertEqual(len(ba), 1)
            code, _ = self._http("POST", "/api/inbox/tinjau",
                                 {"balasan_id": ba[0]["id"]})
            self.assertEqual(code, 303)
            ba = _balasan_ai(lid)
            self.assertTrue(ba[0]["ditinjau"])
        finally:
            _hapus_lead(lid)


if __name__ == "__main__":
    unittest.main(verbosity=2)
