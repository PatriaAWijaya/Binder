#!/usr/bin/env python3
"""Uji B-8 (V11): keadaan funnel baru `tunda` untuk `out_of_office`.

Stdlib unittest atas DB scratch `crm_studio_test_b8` — TERPISAH dari
`crm_studio_test` supaya tidak bentrok dengan uji B-5 yang jalan
paralel. Skema: migrasi 001-007 (+ 008_b5.sql bila ada), lalu CHECK
lead_stages dilebarkan ke ('cold','warm','hot','tunda','blokir') —
pelebaran yang sama diterapkan ke DB live `crm_studio`; berkas
code/sql/001 belum diperbarui (butir terbuka — menunggu agen B-5
selesai di code/sql/, lalu migrasi susulan).

Yang diuji: out_of_office -> tunda (bukan Cold); tunda -> Warm/Hot/
Cold/Blokir saat kembali aktif; trigger `kembali` + sweep_tunda;
runner melewati lead tunda tanpa draf; dashboard + halaman /funnel
menampilkan tabel Tunda. 0 pesan terkirim (dry-run + data sintetis).
Jalankan: python3 code/test_tunda_b8.py
"""
import os
import subprocess
import sys
import time
import unittest
import urllib.error
import urllib.request
import urllib.parse
from pathlib import Path

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE))
# CRM_DB_NAME TIDAK diset di sini lagi: penugasan saat impor menimpa env
# proses gabungan (semua suite lain memakai crm_studio_test) dan membuat
# suite yang diimpor sesudah berkas ini membaca DB B-8 — sumber
# kegagalan gate gabungan 7 Des 2026 ~20:15 WIB. DB B-8 ditegaskan di
# setUpClass (sebelum buat_db_b8 + seed + server) dan dikembalikan ke
# crm_studio_test di tearDownClass.

import lisensi  # noqa: E402
# R19: gerbang lisensi (MCP/Studio) + cap tier butuh lisensi aktif —
# uji memakai lisensi sementara tier A (kunci throwaway, bukan produksi).
lisensi.pasang_lisensi_uji(tier="A", hari=365)
os.environ["STUDIO_TOKEN"] = "TOKEN-UJI-B8"
os.environ["STUDIO_ONBOARDING_PATH"] = "/tmp/b8-onboarding.json"
os.environ["STUDIO_SESI_PATH"] = "/tmp/b8-sesi.json"

import campaign_runner as runner_mod  # noqa: E402
import crm_db as db  # noqa: E402
import funnel  # noqa: E402
import intent as intent_mod  # noqa: E402
import studio_server as studio_mod  # noqa: E402
from test_fase3 import su_psql  # noqa: E402
# test_fase3 menimpa CRM_DB_NAME ke 'crm_studio_test' saat diimpor —
# itu justru yang benar untuk proses gabungan (DB B-8 hanya ditegaskan
# di setUpClass kelas ini, lihat atas).

TEST_DB = "crm_studio_test_b8"
PORT = 3402
URL = f"http://127.0.0.1:{PORT}"
TOKEN = "TOKEN-UJI-B8"


def buat_db_b8() -> None:
    """Bangun ulang DB scratch B-8 + lebarkan CHECK kategori ke 'tunda'."""
    su_psql(f"DROP DATABASE IF EXISTS {TEST_DB};")
    su_psql(f"CREATE DATABASE {TEST_DB} OWNER crm_studio;")
    su_psql("CREATE EXTENSION IF NOT EXISTS vector;", dbname=TEST_DB)
    migrasi = [BASE / "sql" / n for n in (
        "001_schema_fase1.sql", "002_fase2.sql", "003_fase3.sql",
        "004_fase5.sql", "005_media.sql", "006_multiakun.sql",
        "007_fase4.sql", "008_b5.sql", "009_tunda.sql",
        "012_balasan_realtime.sql")]
    for f in migrasi:
        if not f.exists():
            continue
        env = dict(os.environ, PGPASSWORD=db.read_password())
        r = subprocess.run(["psql", "-h", "127.0.0.1", "-U", "crm_studio",
                            "-d", TEST_DB, "-v", "ON_ERROR_STOP=1",
                            "-f", str(f)],
                           env=env, text=True, capture_output=True)
        if r.returncode != 0:
            raise SystemExit(f"skema {f.name} gagal di DB test: {r.stderr}")


def http_get(path: str):
    req = urllib.request.Request(URL + path)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


class TestTundaB8(unittest.TestCase):
    server_proc: subprocess.Popen | None = None
    lead_ids: dict = {}
    segment_id: str = ""
    campaign_id: str = ""

    @classmethod
    def setUpClass(cls):
        # Tegaskan DB B-8 di sini (bukan saat impor — lihat catatan di
        # atas berkas): buat_db_b8 + seed + server uji memakai env ini.
        os.environ["CRM_DB_NAME"] = TEST_DB
        buat_db_b8()
        for p in (Path("/tmp/b8-onboarding.json"), Path("/tmp/b8-sesi.json")):
            p.unlink(missing_ok=True)

        def buat_lead(nama, telepon, stage="cold"):
            lid = db.insert_returning_id(
                "INSERT INTO leads (nama, telepon, kota, kategori, rating, "
                "jumlah_ulasan, sumber, mode) VALUES (%s, %s, 'Surabaya', "
                "'restoran', 4.8, 500, 'maps', 'keyword') RETURNING id"
                % (db.esc(nama), db.esc(telepon)))
            db.exec_sql(
                "INSERT INTO lead_stages (lead_id, kategori) VALUES (%s, %s)"
                % (db.esc(lid), db.esc(stage)))
            cls.lead_ids[nama] = lid
            return lid

        buat_lead("Tunda Cold Uji", "628000000901", "cold")
        buat_lead("Tunda Warm Uji", "628000000902", "warm")
        buat_lead("Tunda Kembali Uji", "628000000903", "cold")
        buat_lead("Tunda Runner Uji", "628000000904", "cold")
        buat_lead("Tunda Runner Cold Uji", "628000000905", "cold")
        cls.segment_id = db.insert_returning_id(
            "INSERT INTO segments (nama, aturan) VALUES "
            "('Segmen Uji Tunda B8', '{}') RETURNING id")
        for nama in ("Tunda Runner Uji", "Tunda Runner Cold Uji"):
            db.exec_sql(
                "INSERT INTO lead_segments (lead_id, segment_id) VALUES "
                "(%s, %s)" % (db.esc(cls.lead_ids[nama]),
                              db.esc(cls.segment_id)))
        cls.campaign_id = db.insert_returning_id(
            "INSERT INTO campaigns (nama, segment_id, channel, aturan, "
            "status) VALUES ('Kampanye Uji Tunda B8', %s, 'whatsapp', "
            "'{\"batch_disetujui\": true}', 'berjalan') RETURNING id"
            % db.esc(cls.segment_id))
        # Studio uji di port 3402 (halaman /funnel).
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
                time.sleep(1)
        else:
            raise SystemExit("studio uji B-8 tidak naik di port 3402")

    @classmethod
    def tearDownClass(cls):
        if cls.server_proc is not None:
            cls.server_proc.terminate()
            cls.server_proc.wait(timeout=10)
        for p in (BASE / "data").glob("runner-Kampanye Uji Tunda B8*"):
            p.unlink(missing_ok=True)
        # Kembalikan env ke DB uji bersama supaya suite lain dalam satu
        # proses gabungan tidak ikut membaca DB B-8.
        os.environ["CRM_DB_NAME"] = "crm_studio_test"

    def test_01_intent_out_of_office(self):
        self.assertEqual(intent_mod.classify("lagi cuti, di luar kota")[0],
                         "out_of_office")
        self.assertEqual(intent_mod.classify("balik bulan depan ya")[0],
                         "out_of_office")
        self.assertEqual(intent_mod.label_mailerfind("out_of_office"),
                         "out_of_office")

    def test_02_out_of_office_cold_ke_tunda(self):
        hasil = funnel.advance_stage(self.lead_ids["Tunda Cold Uji"],
                                     "reply", intent="out_of_office")
        self.assertEqual(hasil["ke"], "tunda")
        self.assertTrue(hasil["flag_atensi"])
        self.assertEqual(
            funnel.get_stage(self.lead_ids["Tunda Cold Uji"])["kategori"],
            "tunda")
        # Jalur label (advance_dari_label) juga ke tunda, bukan Cold.
        hasil2 = funnel.advance_dari_label(
            self.lead_ids["Tunda Kembali Uji"], "out_of_office")
        self.assertEqual(hasil2["ke"], "tunda")

    def test_03_out_of_office_warm_ke_tunda(self):
        hasil = funnel.advance_dari_label(
            self.lead_ids["Tunda Warm Uji"], "out_of_office")
        self.assertEqual(hasil["dari"], "warm")
        self.assertEqual(hasil["ke"], "tunda")

    def test_04_tunda_kembali_aktif(self):
        # "Tunda Cold Uji" masih tunda dari test_02.
        t = funnel.advance_stage(self.lead_ids["Tunda Cold Uji"], "reply",
                                 intent="tertarik")
        self.assertEqual((t["dari"], t["ke"]), ("tunda", "warm"))
        t = funnel.advance_stage(self.lead_ids["Tunda Cold Uji"], "reply",
                                 intent="out_of_office")
        self.assertEqual((t["dari"], t["ke"]), ("warm", "tunda"))
        t = funnel.advance_stage(self.lead_ids["Tunda Cold Uji"], "reply",
                                 intent="tanya_join")
        self.assertEqual((t["dari"], t["ke"]), ("tunda", "hot"))
        t = funnel.advance_stage(self.lead_ids["Tunda Cold Uji"], "reply",
                                 intent="out_of_office")
        self.assertEqual((t["dari"], t["ke"]), ("hot", "tunda"))
        t = funnel.advance_stage(self.lead_ids["Tunda Cold Uji"], "reply",
                                 intent="tolak")
        self.assertEqual((t["dari"], t["ke"]), ("tunda", "blokir"))
        # "Tunda Kembali Uji" masih tunda dari test_02: negatif -> Cold.
        t = funnel.advance_stage(self.lead_ids["Tunda Kembali Uji"],
                                 "reply", intent="negatif")
        self.assertEqual((t["dari"], t["ke"]), ("tunda", "cold"))
        self.assertTrue(t["flag_atensi"])

    def test_05_kembali_trigger_dan_sweep(self):
        # "Tunda Warm Uji" masih tunda dari test_03; tuakan 20 hari.
        db.exec_sql(
            "UPDATE lead_stages SET updated_at = now() - interval '20 days' "
            "WHERE lead_id = %s" % db.esc(self.lead_ids["Tunda Warm Uji"]))
        disapu = funnel.sweep_tunda(jeda_hari=14)
        self.assertEqual(
            [h["lead_id"] for h in disapu], [self.lead_ids["Tunda Warm Uji"]])
        self.assertEqual(disapu[0]["ke"], "cold")
        self.assertTrue(disapu[0]["flag_atensi"])
        # Tunda baru (belum jeda) tidak ikut disapu; trigger kembali manual.
        lid = db.insert_returning_id(
            "INSERT INTO leads (nama, telepon, kota, kategori, rating, "
            "jumlah_ulasan, sumber, mode) VALUES ('Tunda Sweep Baru Uji', "
            "'628000000906', 'Surabaya', 'restoran', 4.8, 500, 'maps', "
            "'keyword') RETURNING id")
        db.exec_sql(
            "INSERT INTO lead_stages (lead_id, kategori) VALUES (%s, 'tunda')"
            % db.esc(lid))
        self.assertEqual(funnel.sweep_tunda(jeda_hari=14), [])
        t = funnel.advance_stage(lid, "kembali")
        self.assertEqual((t["dari"], t["ke"]), ("tunda", "cold"))
        with self.assertRaises(ValueError):
            funnel.advance_stage(lid, "kembali")

    def test_06_runner_lewati_tunda(self):
        funnel.advance_dari_label(self.lead_ids["Tunda Runner Uji"],
                                  "out_of_office")
        hasil = runner_mod.jalankan(self.campaign_id, dry_run=True, maks=None)
        self.assertEqual(hasil["dilewati"], 1)
        self.assertEqual(hasil["draf"], 1)  # hanya lead Cold yang didraf
        self.assertEqual(hasil["terkirim"], 0)
        draf_tunda = db.query_one(
            "SELECT id FROM messages WHERE lead_id = %s AND status='draf'"
            % db.esc(self.lead_ids["Tunda Runner Uji"]))
        self.assertIsNone(draf_tunda)
        draf_cold = db.query_one(
            "SELECT id FROM messages WHERE lead_id = %s AND status='draf'"
            % db.esc(self.lead_ids["Tunda Runner Cold Uji"]))
        self.assertIsNotNone(draf_cold)

    def test_07_dashboard_tunda(self):
        # Sesudah test_01-06, satu-satunya lead Tunda = "Tunda Runner Uji".
        f = studio_mod.funnel()
        self.assertEqual(f["tunda"], 1)
        self.assertEqual(f["total"], 6)
        rows, total = studio_mod.tabel_funnel_detail("tunda")
        self.assertEqual(total, 1)
        self.assertEqual(rows[0]["nama"], "Tunda Runner Uji")
        html = studio_mod.hal_funnel()
        self.assertIn("Tabel Tunda Prospect (1)", html)
        # Grafik funnel R25: tiap kategori satu baris grafik-baris
        # (label + g-nilai), bukan lagi "Tunda <strong>1</strong>".
        self.assertIn("<span class='g-label'>Tunda</span>", html)
        self.assertIn("Tunda Runner Uji", html)

    def test_08_http_funnel_menampilkan_tunda(self):
        kode, body = http_get(f"/funnel?token={TOKEN}")
        self.assertEqual(kode, 200)
        self.assertIn("Tabel Tunda Prospect (1)", body)
        self.assertIn("Tunda Runner Uji", body)


if __name__ == "__main__":
    unittest.main(verbosity=2)
