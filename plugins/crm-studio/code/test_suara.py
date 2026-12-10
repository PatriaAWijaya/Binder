#!/usr/bin/env python3
"""Uji worker panggilan suara R48 Tahap 2 (crm_voice.py).

Seed: lead sintetis berlabel UJI (TIDAK PERNAH di DB nyata `crm_studio`).
Server suara diuji lewat STUB lokal port 3408 (bukan Asterisk/server
nyata); tidak ada panggilan Asterisk sungguhan di suite ini.
Jalankan: TZ=Asia/Jakarta python3 code/test_suara.py
DB scratch dibuat ulang tiap run (buat_db_test: 001-012 + 013 di sini).
Jam aktif ditambal ke 0-24 supaya suite hijau kapan pun dijalankan
(kecuali test_007 yang sengaja menguji luar jam).
"""
import json
import os
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from zoneinfo import ZoneInfo

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE))
os.environ["CRM_DB_NAME"] = "crm_studio_test"
os.environ["CRM_VOICE_SERVER_URL"] = "http://127.0.0.1:3408"

WIB = ZoneInfo("Asia/Jakarta")
PORT_STUB = 3408
TARGET_UJI = "Local/2001@spike-caller"

# Antrean hasil yang akan diberikan stub server suara, berurutan (pop per
# panggilan). Bila kosong, stub menjawab minat default.
HASIL_STUB: list[dict] = []
KONTEKS_DITERIMA: list[dict] = []


def _hasil_default() -> dict:
    return {"status": "selesai", "hasil": "minat", "durasi_detik": 31,
            "ringkasan": "Lead bertanya tentang paket dan terlibat.",
            "transkrip": [{"arah": "lead", "teks": "halo",
                           "wib": "11:00:00"}],
            "waktu_janji": None, "waktu_callback": None, "galat": None,
            "rekaman_path": None}


class StubSuaraHandler(BaseHTTPRequestHandler):
    """Stub server agen suara: GET /health + POST /panggil."""

    def log_message(self, *args):
        pass

    def _kirim(self, kode: int, obj: dict) -> None:
        data = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(kode)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == "/health":
            self._kirim(200, {"ok": True, "sibuk": False})
            return
        self._kirim(404, {"error": "tidak dikenal"})

    def do_POST(self):
        panjang = int(self.headers.get("Content-Length") or 0)
        body = json.loads(self.rfile.read(panjang) or b"{}")
        if self.path == "/panggil":
            KONTEKS_DITERIMA.append(body)
            hasil = dict(HASIL_STUB.pop(0) if HASIL_STUB else _hasil_default())
            hasil["id_panggilan"] = body.get("id_panggilan")
            hasil["lead_id"] = body.get("lead_id")
            self._kirim(200, {"ok": True, "hasil": hasil})
            return
        self._kirim(404, {"error": "tidak dikenal"})


import channels  # noqa: E402
import crm_db as db  # noqa: E402
import lisensi  # noqa: E402

# Lisensi uji dipasang SEBELUM import worker (pola test_balasan): worker
# membaca env CRM_LICENCE_FILE saat import.
lisensi.pasang_lisensi_uji(tier="A", hari=365)

import crm_voice as worker  # noqa: E402
from test_fase3 import buat_db_test  # noqa: E402


def _buat_lead(nama: str, telepon: str, stage: str = "cold",
               setuju: bool = False) -> str:
    lid = db.insert_returning_id(
        "INSERT INTO leads (nama, telepon, kota, kategori, rating, "
        "jumlah_ulasan, sumber, mode, skor) VALUES (%s, %s, 'Surabaya', "
        "'restoran', 4.8, 500, 'maps', 'keyword', 70) RETURNING id"
        % (db.esc(nama), db.esc(telepon)))
    db.exec_sql(
        "INSERT INTO lead_stages (lead_id, kategori, persetujuan_suara) "
        "VALUES (%s, %s, %s)"
        % (db.esc(lid), db.esc(stage), "TRUE" if setuju else "FALSE"))
    return lid


def _buat_pesan(lead_id: str, isi: str, arah: str = "masuk") -> str:
    return db.insert_returning_id(
        "INSERT INTO messages (lead_id, arah, isi, channel, status) "
        "VALUES (%s, %s, %s, 'whatsapp', 'dibalas') RETURNING id"
        % (db.esc(lead_id), db.esc(arah), db.esc(isi)))


def _buat_pemicu(lead_id: str, pemicu: str, pesan_id: str | None = None,
                 ringkasan: str = "ringkasan thread uji") -> str:
    return db.insert_returning_id(
        "INSERT INTO pemicu_panggilan (lead_id, pemicu, pesan_pemicu_id, "
        "ringkasan_thread) VALUES (%s, %s, %s, %s) RETURNING id"
        % (db.esc(lead_id), db.esc(pemicu),
           db.esc(pesan_id) if pesan_id else "NULL", db.esc(ringkasan)))


def _ambil_pemicu(pemicu_id: str) -> dict:
    rows = worker._pemicu_menunggu()
    for r in rows:
        if str(r["id"]) == str(pemicu_id):
            return r
    return db.query_one(
        "SELECT p.*, l.nama, l.telepon, l.kategori AS kategori_lead, "
        "l.kota, s.kategori AS kategori_stage, s.persetujuan_suara "
        "FROM pemicu_panggilan p JOIN leads l ON l.id = p.lead_id "
        "LEFT JOIN lead_stages s ON s.lead_id = p.lead_id "
        "WHERE p.id = %s" % db.esc(pemicu_id))


class TestSuara(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        buat_db_test()
        db.exec_file(BASE / "sql" / "013_panggilan_suara.sql")
        cls._jam_mulai = channels.JAM_MULAI
        cls._jam_selesai = channels.JAM_SELESAI
        channels.JAM_MULAI = 0
        channels.JAM_SELESAI = 24
        cls.stub = ThreadingHTTPServer(("127.0.0.1", PORT_STUB),
                                       StubSuaraHandler)
        cls._thread = threading.Thread(target=cls.stub.serve_forever,
                                       daemon=True)
        cls._thread.start()
        worker.STOP_FILE.unlink(missing_ok=True)

    @classmethod
    def tearDownClass(cls):
        cls.stub.shutdown()
        cls.stub.server_close()
        channels.JAM_MULAI = cls._jam_mulai
        channels.JAM_SELESAI = cls._jam_selesai
        worker.STOP_FILE.unlink(missing_ok=True)

    def setUp(self):
        HASIL_STUB.clear()
        KONTEKS_DITERIMA.clear()

    def test_001_frasa_persetujuan_sama_dengan_p1(self):
        import balasan_realtime as br
        import suara_naskah
        self.assertEqual(suara_naskah.FRASA_PERSETUJUAN,
                         br.FRASA_P1_TELEPON)

    def test_002_p1_setuju_dial_minat(self):
        lid = _buat_lead("UJI Suara 002", "628000000002")
        mid = _buat_pesan(lid, "Halo, tolong telepon saya ya")
        pid = _buat_pemicu(lid, "P1", mid)
        r = worker._proses_pemicu(_ambil_pemicu(pid), TARGET_UJI)
        self.assertEqual(r["keputusan"], "ditelepon")
        self.assertEqual(r["hasil"], "minat")
        st = db.query_one("SELECT persetujuan_suara, kategori FROM "
                          "lead_stages WHERE lead_id = %s" % db.esc(lid))
        self.assertTrue(st["persetujuan_suara"])
        self.assertEqual(st["kategori"], "warm")
        pg = db.query_one("SELECT status, hasil, jalur FROM panggilan_suara "
                          "WHERE pemicu_id = %s" % db.esc(pid))
        self.assertEqual(pg["status"], "selesai")
        self.assertEqual(pg["hasil"], "minat")
        self.assertEqual(pg["jalur"], "loopback")
        self.assertEqual(len(KONTEKS_DITERIMA), 1)
        self.assertEqual(KONTEKS_DITERIMA[0]["target"], TARGET_UJI)
        self.assertEqual(KONTEKS_DITERIMA[0]["nomor"], "628000000002")
        msg = db.query_one("SELECT channel, asal FROM messages WHERE "
                           "lead_id = %s AND channel = 'suara'"
                           % db.esc(lid))
        self.assertIsNotNone(msg)
        self.assertEqual(msg["asal"], "panggilan_suara")
        mem = db.query_one("SELECT ringkasan FROM memories WHERE lead_id = %s"
                           % db.esc(lid))
        self.assertIsNotNone(mem)
        # Mode uji menolak lead bukan nomor uji (tidak pernah didial).
        # Nomor sengaja BUKAN 628... (awalan 08): pola nomor nyata di
        # verifikasi paket (build_package.POLA_TELEPON) menolak 62[89]...
        # yang bukan 628000000xxx, jadi nomor 62... di sini mematahkan
        # test_07. Worker tetap menolaknya (bukan awalan 628000000).
        lid2 = _buat_lead("UJI Suara 002b", "081234567890")
        mid2 = _buat_pesan(lid2, "telepon saya dong")
        pid2 = _buat_pemicu(lid2, "P1", mid2)
        r2 = worker._proses_pemicu(_ambil_pemicu(pid2), TARGET_UJI)
        self.assertEqual(r2["keputusan"], "dilewati")
        n = db.query_scalar("SELECT count(*) FROM panggilan_suara "
                            "WHERE lead_id = %s" % db.esc(lid2))
        self.assertEqual(int(n), 0)
        db.exec_sql("DELETE FROM pemicu_panggilan WHERE id = %s"
                    % db.esc(pid2))

    def test_003_p1_tanpa_frasa_dibatalkan(self):
        lid = _buat_lead("UJI Suara 003", "628000000003")
        mid = _buat_pesan(lid, "halo, ada apa?")
        pid = _buat_pemicu(lid, "P1", mid)
        r = worker._proses_pemicu(_ambil_pemicu(pid), TARGET_UJI)
        self.assertEqual(r["keputusan"], "ditolak")
        st = db.query_one("SELECT status FROM pemicu_panggilan WHERE id = %s"
                          % db.esc(pid))
        self.assertEqual(st["status"], "dibatalkan")
        n = db.query_scalar("SELECT count(*) FROM panggilan_suara "
                            "WHERE lead_id = %s" % db.esc(lid))
        self.assertEqual(int(n), 0)

    def test_004_p2_tanpa_persetujuan_dibatalkan(self):
        lid = _buat_lead("UJI Suara 004", "628000000004", stage="hot")
        pid = _buat_pemicu(lid, "P2")
        r = worker._proses_pemicu(_ambil_pemicu(pid), TARGET_UJI)
        self.assertEqual(r["keputusan"], "ditolak")
        st = db.query_one("SELECT status FROM pemicu_panggilan WHERE id = %s"
                          % db.esc(pid))
        self.assertEqual(st["status"], "dibatalkan")

    def test_005_p2_aturan_48_jam(self):
        lid = _buat_lead("UJI Suara 005", "628000000005", stage="hot",
                         setuju=True)
        mid = _buat_pesan(lid, "nanti saya kabari")
        db.exec_sql("UPDATE messages SET waktu = now() - interval '10 hours' "
                    "WHERE id = %s" % db.esc(mid))
        pid = _buat_pemicu(lid, "P2")
        r = worker._proses_pemicu(_ambil_pemicu(pid), TARGET_UJI)
        self.assertEqual(r["keputusan"], "dijadwalkan")
        st = db.query_one("SELECT status, waktu_diminta FROM pemicu_panggilan "
                          "WHERE id = %s" % db.esc(pid))
        self.assertEqual(st["status"], "dijadwalkan")
        # Sesudah 48 jam berlalu, pemicu yang sama boleh didial.
        db.exec_sql("UPDATE messages SET waktu = now() - interval '3 days' "
                    "WHERE id = %s" % db.esc(mid))
        db.exec_sql("UPDATE pemicu_panggilan SET status = 'menunggu' "
                    "WHERE id = %s" % db.esc(pid))
        r2 = worker._proses_pemicu(_ambil_pemicu(pid), TARGET_UJI)
        self.assertEqual(r2["keputusan"], "ditelepon")
        self.assertEqual(r2["hasil"], "minat")

    def test_006_cap_dan_satu_pemicu_per_hari(self):
        lid = _buat_lead("UJI Suara 006", "628000000006", setuju=True)
        mid = _buat_pesan(lid, "telepon saya")
        pid = _buat_pemicu(lid, "P1", mid)
        dummy = _buat_pemicu(lid, "P2")
        try:
            for i in range(20):
                db.exec_sql(
                    "INSERT INTO panggilan_suara (pemicu_id, lead_id, nomor, "
                    "jalur, status, percobaan_ke, hasil) VALUES (%s, %s, "
                    "'628000000006', 'loopback', 'selesai', 1, 'minat')"
                    % (db.esc(dummy), db.esc(lid)))
            r = worker._proses_pemicu(_ambil_pemicu(pid), TARGET_UJI)
            self.assertEqual(r["keputusan"], "dijadwalkan")
            st = db.query_one("SELECT status FROM pemicu_panggilan "
                              "WHERE id = %s" % db.esc(pid))
            self.assertEqual(st["status"], "dijadwalkan")
            # Cap tidak penuh tapi lead sudah ditelepon hari ini (pemicu
            # lain) -> pemicu ini dibatalkan (1 pemicu/lead/hari).
            db.exec_sql("DELETE FROM panggilan_suara WHERE pemicu_id = %s "
                        "AND ctid NOT IN (SELECT ctid FROM panggilan_suara "
                        "WHERE pemicu_id = %s LIMIT 1)"
                        % (db.esc(dummy), db.esc(dummy)))
            db.exec_sql("UPDATE pemicu_panggilan SET status = 'menunggu' "
                        "WHERE id = %s" % db.esc(pid))
            r2 = worker._proses_pemicu(_ambil_pemicu(pid), TARGET_UJI)
            self.assertEqual(r2["keputusan"], "ditolak")
        finally:
            db.exec_sql("DELETE FROM panggilan_suara WHERE pemicu_id = %s"
                        % db.esc(dummy))
            db.exec_sql("DELETE FROM pemicu_panggilan WHERE id = %s"
                        % db.esc(dummy))

    def test_007_luar_jam_dijadwalkan(self):
        lid = _buat_lead("UJI Suara 007", "628000000007", setuju=True)
        mid = _buat_pesan(lid, "telepon saya")
        pid = _buat_pemicu(lid, "P1", mid)
        channels.JAM_MULAI = 0
        channels.JAM_SELESAI = 0
        try:
            r = worker._proses_pemicu(_ambil_pemicu(pid), TARGET_UJI)
        finally:
            channels.JAM_MULAI = 0
            channels.JAM_SELESAI = 24
        self.assertEqual(r["keputusan"], "dijadwalkan")
        st = db.query_one("SELECT status, waktu_diminta FROM pemicu_panggilan "
                          "WHERE id = %s" % db.esc(pid))
        self.assertEqual(st["status"], "dijadwalkan")
        # row_to_json mengembalikan TIMESTAMPTZ dalam UTC (02:00+00:00 =
        # 09:00 WIB) — bandingkan sesudah konversi ke WIB.
        from datetime import datetime as _dt
        dijadwal = _dt.fromisoformat(str(st["waktu_diminta"]).replace("Z", "+00:00"))
        self.assertEqual(dijadwal.astimezone(WIB).hour, 9)

    def test_008_kill_switch_menghentikan_siklus(self):
        worker.STOP_FILE.write_text("uji kill switch\n", encoding="utf-8")
        try:
            hasil = worker._siklus(TARGET_UJI)
        finally:
            worker.STOP_FILE.unlink(missing_ok=True)
        self.assertTrue(hasil.get("berhenti"))

    def test_009_blokir_dibatalkan(self):
        lid = _buat_lead("UJI Suara 009", "628000000009", stage="blokir",
                         setuju=True)
        pid = _buat_pemicu(lid, "P1")
        r = worker._proses_pemicu(_ambil_pemicu(pid), TARGET_UJI)
        self.assertEqual(r["keputusan"], "ditolak")
        st = db.query_one("SELECT status FROM pemicu_panggilan WHERE id = %s"
                          % db.esc(pid))
        self.assertEqual(st["status"], "dibatalkan")
        n = db.query_scalar("SELECT count(*) FROM panggilan_suara "
                            "WHERE lead_id = %s" % db.esc(lid))
        self.assertEqual(int(n), 0)

    def test_010_janji_temu_jadi_hot_dan_closing(self):
        HASIL_STUB.append({**_hasil_default(), "hasil": "janji_temu",
                           "waktu_janji": "2026-12-09T10:00:00+07:00",
                           "ringkasan": "Lead setuju janji temu besok jam 10."})
        lid = _buat_lead("UJI Suara 010", "628000000010", setuju=True)
        mid = _buat_pesan(lid, "boleh, telepon saya")
        pid = _buat_pemicu(lid, "P1", mid)
        r = worker._proses_pemicu(_ambil_pemicu(pid), TARGET_UJI)
        self.assertEqual(r["keputusan"], "ditelepon")
        self.assertEqual(r["hasil"], "janji_temu")
        st = db.query_one("SELECT kategori FROM lead_stages WHERE lead_id = %s"
                          % db.esc(lid))
        self.assertEqual(st["kategori"], "hot")
        cl = db.query_one("SELECT jenis, waktu_janji, channel, dicatat_oleh "
                          "FROM closing WHERE lead_id = %s" % db.esc(lid))
        self.assertIsNotNone(cl)
        self.assertEqual(cl["jenis"], "janji_temu")
        self.assertEqual(cl["channel"], "suara")
        self.assertEqual(cl["dicatat_oleh"], "suara")
        self.assertIn("2026-12-09", str(cl["waktu_janji"]))

    def test_011_menolak_jadi_blokir(self):
        HASIL_STUB.append({**_hasil_default(), "hasil": "menolak",
                           "ringkasan": "Lead menolak, jangan telepon lagi."})
        lid = _buat_lead("UJI Suara 011", "628000000011", setuju=True)
        mid = _buat_pesan(lid, "telepon saya")
        pid = _buat_pemicu(lid, "P1", mid)
        r = worker._proses_pemicu(_ambil_pemicu(pid), TARGET_UJI)
        self.assertEqual(r["keputusan"], "ditelepon")
        self.assertEqual(r["hasil"], "menolak")
        st = db.query_one("SELECT kategori, alasan FROM lead_stages "
                          "WHERE lead_id = %s" % db.esc(lid))
        self.assertEqual(st["kategori"], "blokir")
        self.assertEqual(st["alasan"], "panggilan_suara:menolak")

    def test_012_tidak_dijawab_ulang_sekali_lalu_gagal(self):
        HASIL_STUB.append({**_hasil_default(), "status": "tidak_dijawab",
                           "hasil": "tidak_dijawab", "durasi_detik": 0,
                           "ringkasan": "Tidak ada jawaban."})
        HASIL_STUB.append({**_hasil_default(), "status": "tidak_dijawab",
                           "hasil": "tidak_dijawab", "durasi_detik": 0,
                           "ringkasan": "Tidak ada jawaban."})
        lid = _buat_lead("UJI Suara 012", "628000000012", setuju=True)
        mid = _buat_pesan(lid, "telepon saya")
        pid = _buat_pemicu(lid, "P1", mid)
        r1 = worker._proses_pemicu(_ambil_pemicu(pid), TARGET_UJI)
        self.assertEqual(r1["keputusan"], "dijadwalkan")
        st = db.query_one("SELECT status FROM pemicu_panggilan WHERE id = %s"
                          % db.esc(pid))
        self.assertEqual(st["status"], "dijadwalkan")
        db.exec_sql("UPDATE pemicu_panggilan SET status = 'menunggu', "
                    "waktu_diminta = now() WHERE id = %s" % db.esc(pid))
        r2 = worker._proses_pemicu(_ambil_pemicu(pid), TARGET_UJI)
        self.assertEqual(r2["keputusan"], "gagal")
        st2 = db.query_one("SELECT status FROM pemicu_panggilan WHERE id = %s"
                           % db.esc(pid))
        self.assertEqual(st2["status"], "gagal")
        n = db.query_scalar("SELECT count(*) FROM panggilan_suara "
                            "WHERE pemicu_id = %s" % db.esc(pid))
        self.assertEqual(int(n), 2)

    def test_013_transfer_dan_callback(self):
        HASIL_STUB.append({**_hasil_default(), "hasil": "transfer",
                           "ringkasan": "Lead minta bicara manusia."})
        HASIL_STUB.append({**_hasil_default(),
                           "hasil": "minta_telepon_balik",
                           "waktu_callback": "2026-12-09T15:00:00+07:00",
                           "ringkasan": "Lead minta ditelepon balik besok jam 3 sore."})
        lid = _buat_lead("UJI Suara 013a", "628000000013", setuju=True)
        mid = _buat_pesan(lid, "telepon saya")
        pid = _buat_pemicu(lid, "P1", mid)
        r1 = worker._proses_pemicu(_ambil_pemicu(pid), TARGET_UJI)
        self.assertEqual(r1["hasil"], "transfer")
        st = db.query_one("SELECT kategori FROM lead_stages WHERE lead_id = %s"
                          % db.esc(lid))
        self.assertEqual(st["kategori"], "warm")
        lid2 = _buat_lead("UJI Suara 013b", "628000000014", setuju=True)
        mid2 = _buat_pesan(lid2, "telepon saya")
        pid2 = _buat_pemicu(lid2, "P1", mid2)
        r2 = worker._proses_pemicu(_ambil_pemicu(pid2), TARGET_UJI)
        self.assertEqual(r2["hasil"], "minta_telepon_balik")
        baru = db.query_one(
            "SELECT pemicu, status, waktu_diminta FROM pemicu_panggilan "
            "WHERE lead_id = %s AND id <> %s ORDER BY waktu_diminta DESC "
            "LIMIT 1" % (db.esc(lid2), db.esc(pid2)))
        self.assertIsNotNone(baru)
        self.assertEqual(baru["pemicu"], "P1")
        self.assertEqual(baru["status"], "dijadwalkan")
        self.assertIn("2026-12-09", str(baru["waktu_diminta"]))

    def test_014_daemon_tanpa_jalur_live_gagal_jujur(self):
        lid = _buat_lead("UJI Suara 014", "628000000015", setuju=True)
        mid = _buat_pesan(lid, "telepon saya")
        pid = _buat_pemicu(lid, "P1", mid)
        r = worker._proses_pemicu(_ambil_pemicu(pid), None)
        self.assertEqual(r["keputusan"], "gagal")
        self.assertEqual(r["alasan"], "jalur_panggilan_belum_tersedia")
        pg = db.query_one("SELECT status, hasil, galat FROM panggilan_suara "
                          "WHERE pemicu_id = %s" % db.esc(pid))
        self.assertEqual(pg["status"], "gagal")
        self.assertEqual(pg["hasil"], "gagal_teknis")
        self.assertEqual(pg["galat"], "jalur_panggilan_belum_tersedia")
        st = db.query_one("SELECT status FROM pemicu_panggilan WHERE id = %s"
                          % db.esc(pid))
        self.assertEqual(st["status"], "gagal")
        msg = db.query_one("SELECT isi FROM messages WHERE lead_id = %s "
                           "AND channel = 'suara'" % db.esc(lid))
        self.assertIsNotNone(msg)
        self.assertIn("belum tersedia", msg["isi"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
