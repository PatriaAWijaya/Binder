#!/usr/bin/env python3
"""Uji Fase 5 CRM Studio — hardening + paket + UI Dashboard (stdlib unittest).

Mencakup: caps warm-up + guard (hari pertama nomor baru), dry-run
tidak diblokir cap, backup + verifikasi restore, transisi alert
monitor, kebersihan paket marketplace, dan UI Dashboard (dulu
workspace 3 kolom, vonis 30 Nov 2026; R27 5 Des 2026 menghapus
ketiga kolom — filter database, impor CSV, media campaign, thread
lead, panel pengiriman kini diuji di menunya sendiri).

Server uji: instans `studio_server.py` di port 3400 dengan
CRM_DB_NAME=crm_studio_test (dibuat ulang tiap run: 001-005).
Backup memakai DB NYATA (crm_studio) — itu memang fungsinya
(membuat satu berkas backup di data/backups/).
Jalankan: python3 code/test_fase5.py
"""
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, timedelta
from pathlib import Path

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE))
os.environ["CRM_DB_NAME"] = "crm_studio_test"

import lisensi  # noqa: E402
# R19: gerbang lisensi (MCP/Studio) + cap tier butuh lisensi aktif —
# uji memakai lisensi sementara tier A (kunci throwaway, bukan produksi).
lisensi.pasang_lisensi_uji(tier="A", hari=365)

import crm_db as db  # noqa: E402
import caps as caps_mod  # noqa: E402
import monitor as monitor_mod  # noqa: E402
from test_fase3 import buat_db_test  # noqa: E402

TEST_DB = "crm_studio_test"
PORT = 3400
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


def http_post_multipart(path: str, fields: dict, files: dict):
    """files: {nama_field: (nama_file, byte, content_type)}."""
    boundary = "----TestBoundaryFase5"
    body = b""
    for k, v in fields.items():
        body += (f"--{boundary}\r\nContent-Disposition: form-data; "
                 f"name=\"{k}\"\r\n\r\n{v}\r\n").encode()
    for k, (fn, data, ctype) in files.items():
        body += (f"--{boundary}\r\nContent-Disposition: form-data; "
                 f"name=\"{k}\"; filename=\"{fn}\"\r\n"
                 f"Content-Type: {ctype}\r\n\r\n").encode() + data + b"\r\n"
    body += f"--{boundary}--\r\n".encode()
    req = urllib.request.Request(URL + path, data=body, method="POST",
                                 headers={"Content-Type":
                                          f"multipart/form-data; boundary={boundary}"})
    try:
        with _OPENER.open(req, timeout=15) as r:
            return r.status, r.read().decode(), r.headers.get("Location", "")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(), ""


def seed() -> dict:
    ids = {}

    def buat_lead(nama, tel, minat=None):
        lid = db.insert_returning_id(
            "INSERT INTO leads (nama, telepon, kota, kategori, rating, "
            "jumlah_ulasan, sumber, mode, minat) VALUES (%s, %s, 'Surabaya', "
            "'restoran', 4.8, 500, 'maps', 'keyword', %s) RETURNING id"
            % (db.esc(nama), db.esc(tel),
               ("ARRAY[" + ",".join(db.esc(t) for t in (minat or [])) + "]"
                if minat else "'{}'")))
        ids[nama] = lid
        db.exec_sql("INSERT INTO lead_stages (lead_id, kategori) VALUES (%s, 'cold')"
                    % db.esc(lid))
        return lid

    buat_lead("UI Satu", "628000000301", ["kopi-kedai", "unggulan", "ramai"])
    buat_lead("UI Dua", "628000000302", ["seafood", "baik"])
    buat_lead("UI Tiga", "628000000303", ["kopi-kedai", "berkembang"])
    buat_lead("UI Empat", "628000000304", ["restoran-umum", "baik"])
    seg = db.insert_returning_id(
        "INSERT INTO segments (nama, aturan) VALUES ('Segmen Uji Fase 5', '{}') "
        "RETURNING id")
    ids["segmen"] = seg
    for nama in ("UI Satu", "UI Dua", "UI Tiga", "UI Empat"):
        db.exec_sql("INSERT INTO lead_segments (lead_id, segment_id) VALUES (%s, %s)"
                    % (db.esc(ids[nama]), db.esc(seg)))
    camp = db.insert_returning_id(
        "INSERT INTO campaigns (nama, segment_id, channel, channels, aturan, status) "
        "VALUES ('Kampanye Uji UI', %s, 'whatsapp', ARRAY['whatsapp'], "
        "'{\"batas_harian\": 20}', 'draft') RETURNING id" % db.esc(seg))
    ids["campaign"] = camp
    # Pesan untuk panel pengiriman + window chat lead UI Satu.
    db.exec_sql(
        "INSERT INTO messages (lead_id, campaign_id, arah, isi, channel, status, waktu) "
        "VALUES (%s, %s, 'keluar', 'Halo UI Satu, ini draf uji.', 'whatsapp', "
        "'terkirim', now()), (%s, %s, 'masuk', 'Saya tertarik, kirim info.', "
        "'whatsapp', 'diterima', now())"
        % (db.esc(ids["UI Satu"]), db.esc(camp),
           db.esc(ids["UI Satu"]), db.esc(camp)))
    db.exec_sql(
        "INSERT INTO messages (lead_id, campaign_id, arah, isi, channel, status, waktu) "
        "VALUES (%s, %s, 'keluar', 'Halo UI Dua, ini draf uji.', 'whatsapp', "
        "'gagal', now())"
        % (db.esc(ids["UI Dua"]), db.esc(camp)))
    return ids


IDS = {}


class TestFase5Caps(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Tegaskan DB uji di sini (bukan hanya saat impor): dalam satu
        # proses gabungan, test_tunda_b8 menimpa CRM_DB_NAME ke
        # crm_studio_test_b8 saat diimpor — tanpa baris ini seed mendarat
        # di DB B-8 sementara runner/subproses memakai TEST_DB eksplisit
        # (perbaikan gate 7 Des 2026 ~20:30 WIB).
        os.environ["CRM_DB_NAME"] = "crm_studio_test"
        buat_db_test()
        global IDS
        IDS = seed()

    def test_01_ramp_warmup(self):
        self.assertEqual(caps_mod.cap_warmup(1, 100), 5)
        self.assertEqual(caps_mod.cap_warmup(3, 100), 5)
        self.assertEqual(caps_mod.cap_warmup(4, 100), 10)
        self.assertEqual(caps_mod.cap_warmup(7, 100), 10)
        self.assertEqual(caps_mod.cap_warmup(8, 100), 20)
        self.assertEqual(caps_mod.cap_warmup(14, 100), 20)
        self.assertEqual(caps_mod.cap_warmup(15, 100), 50)
        self.assertEqual(caps_mod.cap_warmup(30, 100), 50)
        self.assertEqual(caps_mod.cap_warmup(31, 100), 100)
        self.assertEqual(caps_mod.cap_warmup(60, 100), 100)
        # cap_maks kecil membatasi ramp (mis. cap_maks 20 -> hari 31 tetap 20).
        self.assertEqual(caps_mod.cap_warmup(31, 20), 20)
        self.assertEqual(caps_mod.cap_warmup(15, 20), 20)

    def test_02_guard_hari_pertama_nomor_baru(self):
        hari_ini = date.today()
        caps_mod.daftarkan_pengirim("telegram", "628000000999",
                                    mulai=hari_ini.isoformat(), cap_maks=100)
        info = caps_mod.cap_hari_ini("telegram", hari_ini)
        self.assertEqual(info["cap"], 5)
        self.assertEqual(info["hari_ke"], 1)
        self.assertTrue(info["terdaftar"])
        # 4 terkirim -> masih boleh; ke-5 -> cap tercapai.
        for i in range(4):
            db.exec_sql(
                "INSERT INTO messages (lead_id, arah, isi, channel, status, waktu) "
                "VALUES (%s, 'keluar', 'uji cap', 'telegram', 'terkirim', now())"
                % db.esc(IDS["UI Satu"]))
        hasil = caps_mod.boleh_kirim("telegram", hari_ini)
        self.assertTrue(hasil["boleh"])
        self.assertEqual((hasil["terpakai"], hasil["cap"]), (4, 5))
        db.exec_sql(
            "INSERT INTO messages (lead_id, arah, isi, channel, status, waktu) "
            "VALUES (%s, 'keluar', 'uji cap', 'telegram', 'terkirim', now())"
            % db.esc(IDS["UI Satu"]))
        hasil = caps_mod.boleh_kirim("telegram", hari_ini)
        self.assertFalse(hasil["boleh"])
        self.assertEqual((hasil["terpakai"], hasil["cap"]), (5, 5))
        self.assertIn("cap pengirim telegram tercapai", hasil["alasan"])
        # Channel tanpa baris pengirim -> cap default 100, dicatat.
        info_ms = caps_mod.cap_hari_ini("messenger", hari_ini)
        self.assertEqual(info_ms["cap"], 100)
        self.assertFalse(info_ms["terdaftar"])
        self.assertIn("belum terdaftar", info_ms["catatan"])

    def test_03_dry_run_tidak_diblokir_cap(self):
        # Cap whatsapp hari ini: daftarkan nomor mulai hari ini (cap 5),
        # isi 5 terkirim, lalu runner dry-run tetap membuat draf.
        hari_ini = date.today()
        caps_mod.daftarkan_pengirim("whatsapp", "628000000998",
                                    mulai=hari_ini.isoformat(), cap_maks=100)
        for _ in range(5):
            db.exec_sql(
                "INSERT INTO messages (lead_id, arah, isi, channel, status, waktu) "
                "VALUES (%s, 'keluar', 'isi cap wa', 'whatsapp', 'terkirim', now())"
                % db.esc(IDS["UI Dua"]))
        self.assertFalse(caps_mod.boleh_kirim("whatsapp", hari_ini)["boleh"])
        terkirim_sebelum = int(db.query_scalar(
            "SELECT count(*) FROM messages WHERE status='terkirim'"))
        env = dict(os.environ, CRM_DB_NAME=TEST_DB)
        r = subprocess.run([sys.executable, str(BASE / "campaign_runner.py"),
                            "--campaign", "Kampanye Uji UI", "--dry-run"],
                           env=env, text=True, capture_output=True, timeout=120)
        self.assertEqual(r.returncode, 0, r.stderr[-500:])
        draf = int(db.query_scalar(
            "SELECT count(*) FROM messages WHERE campaign_id = %s "
            "AND status='draf'" % db.esc(IDS["campaign"])))
        self.assertGreaterEqual(draf, 1, "dry-run tidak membuat draf saat cap penuh")
        terkirim_sesudah = int(db.query_scalar(
            "SELECT count(*) FROM messages WHERE status='terkirim'"))
        self.assertEqual(terkirim_sebelum, terkirim_sesudah,
                         "dry-run tidak boleh menambah terkirim")


class TestFase5BackupMonitor(unittest.TestCase):
    def test_04_backup_dan_verifikasi_daftar(self):
        import backup as backup_mod
        dump, sha_path = backup_mod.buat_backup()
        try:
            self.assertTrue(dump.exists())
            self.assertGreater(dump.stat().st_size, 10000)
            sha = hashlib.sha256(dump.read_bytes()).hexdigest()
            self.assertTrue(sha_path.read_text().startswith(sha))
            self.assertGreater(backup_mod.verifikasi_daftar(dump), 0)
            self.assertEqual(backup_mod.bersihkan_retensi(), [])
        finally:
            dump.unlink(missing_ok=True)
            sha_path.unlink(missing_ok=True)

    def test_05_verifikasi_restore(self):
        import backup as backup_mod
        dump, sha_path = backup_mod.buat_backup()
        try:
            hasil = backup_mod.verifikasi_restore(dump)
            for k in ("leads", "messages", "lead_stages"):
                self.assertEqual(hasil[k + "_restore"], hasil[k + "_nyata"],
                                 f"hitungan {k} restore != nyata: {hasil}")
        finally:
            dump.unlink(missing_ok=True)
            sha_path.unlink(missing_ok=True)

    def test_06_monitor_transisi_alert(self):
        with tempfile.TemporaryDirectory() as tmp:
            status_p = Path(tmp) / "monitor-status.json"
            alerts_p = Path(tmp) / "alerts.jsonl"
            monitor_mod.STATUS_PATH = status_p
            monitor_mod.ALERTS_PATH = alerts_p
            try:
                def cek(nama, ok, level="OK"):
                    return {nama: {"ok": ok, "level": level,
                                   "detail": f"uji {nama} {level}"}}
                # Pertama kali OK -> tanpa alert.
                self.assertEqual(monitor_mod.simpan(cek("uji_x", True)), [])
                # OK -> CRITICAL -> 1 alert.
                baru = monitor_mod.simpan(cek("uji_x", False, "CRITICAL"))
                self.assertEqual(len(baru), 1)
                self.assertEqual(baru[0]["komponen"], "uji_x")
                self.assertEqual(baru[0]["level"], "CRITICAL")
                # Tetap CRITICAL -> tanpa alert baru.
                self.assertEqual(monitor_mod.simpan(cek("uji_x", False, "CRITICAL")), [])
                # CRITICAL -> OK -> 1 alert PEMULIHAN.
                baru = monitor_mod.simpan(cek("uji_x", True))
                self.assertEqual(len(baru), 1)
                self.assertEqual(baru[0]["level"], "PEMULIHAN")
                # Fail yang baru pertama kali terlihat -> alert langsung.
                baru = monitor_mod.simpan(cek("uji_baru", False, "WARNING"))
                self.assertEqual(len(baru), 1)
                self.assertEqual(baru[0]["komponen"], "uji_baru")
                self.assertTrue(alerts_p.exists())
                self.assertGreaterEqual(
                    len(alerts_p.read_text().splitlines()), 3)
            finally:
                monitor_mod.STATUS_PATH = BASE / "data" / "monitor-status.json"
                monitor_mod.ALERTS_PATH = BASE / "data" / "alerts.jsonl"


class TestFase5Paket(unittest.TestCase):
    def test_07_paket_lengkap_dan_bersih(self):
        import build_package as bp
        # Rakit ulang dari tree live (uji memverifikasi hasil rakitan kini,
        # bukan salinan basi) — lalu verifikasi kebersihannya.
        bp.rakit()
        pkg = BASE.parent / "package"
        self.assertTrue((pkg / "plugin.json").exists())
        manifest = json.loads((pkg / "plugin.json").read_text())
        self.assertEqual(manifest["name"], "crm-studio")
        self.assertEqual(manifest["version"], "0.7.1")
        self.assertEqual(len(manifest["plugins"]), 6)
        self.assertEqual(len(manifest["plugins"][0]["tools"]), 20)
        for wajib in ("README.md", "RELEASE_CHECKLIST.md", "install.sh"):
            self.assertTrue((pkg / wajib).exists(), wajib)
        for plugin in ("crm-scrape", "crm-segment", "crm-followup",
                       "crm-channels", "crm-memory", "crm-dashboard"):
            self.assertTrue((pkg / "skills" / plugin / "SKILL.md").exists())
            self.assertTrue((pkg / "mcp" / f"mcp-{plugin}.py").exists())
        self.assertTrue((pkg / "studio" / "studio_server.py").exists())
        for doc in ("OPERATOR.md", "KLIEN.md"):
            self.assertTrue((pkg / "docs" / doc).exists(), doc)
        self.assertTrue((pkg / "code" / "sql" / "005_media.sql").exists())
        # Leaflet di-vendor harus ikut paket (kalau tidak, /peta di
        # instalasi plugin hanya menampilkan SVG fallback).
        self.assertTrue((pkg / "code" / "static" / "leaflet" / "leaflet.js").exists())
        self.assertTrue((pkg / "code" / "static" / "leaflet" / "leaflet.css").exists())
        self.assertTrue((pkg / "code" / "static" / "peta.js").exists())
        # Biner gosom TIDAK ikut paket (GitHub API menolak blob 70 MB) —
        # install.sh mengunduhnya dari rilis gosom v1.30.1 saat instal.
        self.assertFalse((pkg / "code" / "bin" / "google_maps_scraper").exists())
        instal = (pkg / "install.sh").read_text()
        self.assertIn("gosom/google-maps-scraper", instal)
        self.assertIn("v1.30.1", instal)
        # Dua sanitasi nyata: draft_batch.py tidak ikut; 004 tanpa nomor pilot.
        # (Nomor pilot TIDAK ditulis literal di uji ini — dicek via pola,
        # supaya berkas uji yang ikut paket tidak membawa nomor itu.)
        import re as _re
        self.assertFalse((pkg / "code" / "draft_batch.py").exists())
        sql004 = (pkg / "code" / "sql" / "004_fase5.sql").read_text()
        self.assertIsNone(_re.search(r"62[89](?!000000)\d{7,}", sql004))
        self.assertIn("Seed pengirim: TIDAK disertakan di paket", sql004)
        # Verifikasi kebersihan (nomor nyata / nilai kredensial / .env).
        self.assertEqual(bp.verifikasi(), [])
        r = subprocess.run(["bash", "-n", str(pkg / "install.sh")],
                           text=True, capture_output=True)
        self.assertEqual(r.returncode, 0, r.stderr)
        r = subprocess.run(["bash", str(pkg / "install.sh"), "--check"],
                           text=True, capture_output=True)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("check OK", r.stdout)


class TestFase5UI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # DB test sudah dibuat + seed oleh TestFase5Caps (urutan alfabetis
        # kelas: Caps dulu). Server uji port 3400, tanpa token (seperti Fase 4).
        # Tegaskan DB uji (alasan sama seperti TestFase5Caps di atas).
        os.environ["CRM_DB_NAME"] = "crm_studio_test"
        env = dict(os.environ, CRM_DB_NAME=TEST_DB, STUDIO_PORT=str(PORT))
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
            raise SystemExit("studio server uji Fase 5 tidak jalan")

    @classmethod
    def tearDownClass(cls):
        cls.server.terminate()
        cls.server.wait(timeout=10)

    def test_08_dashboard_tanpa_tiga_kolom(self):
        # R27 (vonis Patria 5 Des 2026 ~15:54 WIB): tiga kolom
        # workspace DIHAPUS dari Dashboard — picker Database, Window
        # chat + Balasan masuk, dan menu Campaign sudah punya menu
        # sendiri (/database, /funnel + /inbox + /leads, /campaigns).
        # Dashboard kini: grafik + Kinerja campaign (R34: strip
        # ringkasan funnel DIHAPUS atas vonis Patria 5 Des 2026
        # ~16:17 WIB — bukan regresi; angka tetap di kartu grafik).
        code, body = http_get("/")
        self.assertEqual(code, 200)
        for penanda in ("Status leads", "Kinerja campaign",
                        "Grafik visual", "Campaign yang jalan"):
            self.assertIn(penanda, body, f"penanda hilang: {penanda}")
        self.assertNotIn("Ringkasan funnel", body)
        for hilang in ("Window chat", "Mulai broadcast baru",
                       "Media yang akan disebarkan",
                       "Tambah database sendiri",
                       "Pengiriman Pesan belum dimulai",
                       "Kontak Berhasil", "Kontak Gagal",
                       "Draf (draf)", "Filter lengkap di Database"):
            self.assertNotIn(hilang, body, f"kolom lama masih ada: {hilang}")
        # ("Database" tidak dicek hilang: label rail + judul grafik
        # "Jumlah dan asal database" tetap memakainya.)
        # Tiga kolom hilang sebagai struktur.
        self.assertNotIn("class='workspace'", body)
        self.assertNotIn("class='kolom'", body)
        # Rail menautkan ketiganya langsung.
        for path in ("/database", "/funnel", "/campaigns"):
            self.assertIn(f"href='{path}'", body)

    def test_09_filter_database(self):
        # R27: filter database tidak lagi di Dashboard (kolom kiri
        # dihapus) — filter lengkap hidup di /database (R22).
        # Cari nama.
        _, body = http_get("/database?q=UI+Dua")
        self.assertIn("UI Dua", body)
        self.assertNotIn("UI Satu", body.split("Menampilkan")[1].split("Tambah database")[0])
        # Filter interest (tag minat): kopi-kedai -> UI Satu + UI Tiga saja.
        _, body = http_get("/database?minat=kopi-kedai")
        self.assertIn("UI Satu", body)
        self.assertIn("UI Tiga", body)
        self.assertNotIn("UI Dua", body.split("Menampilkan")[1].split("Tambah database")[0])
        # Filter tier unggulan -> hanya UI Satu.
        _, body = http_get("/database?tier=unggulan")
        self.assertIn("UI Satu", body)
        self.assertNotIn("UI Dua", body.split("Menampilkan")[1].split("Tambah database")[0])
        # Filter Tahapan warm (kosong) -> pesan tidak ada + 0 lead.
        _, body = http_get("/database?status=warm")
        self.assertIn("Tidak ada lead yang cocok", body)
        self.assertIn("Menampilkan 0 dari 0 lead", body)

    def test_10_impor_csv_ui(self):
        csv_baru = ("nama,telepon,kota,kategori\n"
                    "Impor Satu,628000000401,Surabaya,restoran\n"
                    "Impor Dua,628000000402,Surabaya,kopi\n"
                    "Tanpa Telepon,,Surabaya,restoran\n").encode()
        code, body, _ = http_post_multipart(
            "/api/import-csv", {"sumber": "csv-uji"},
            {"csv": ("uji.csv", csv_baru, "text/csv")})
        self.assertEqual(code, 200, body[-500:])
        self.assertIn("Baru: <strong>2</strong>", body)
        self.assertIn("Tanpa telepon (dilewati): 1", body)
        self.assertIn("Total baris: 3", body)
        n = int(db.query_scalar(
            "SELECT count(*) FROM leads WHERE sumber='csv-uji'"))
        self.assertEqual(n, 2)
        dingin = int(db.query_scalar(
            "SELECT count(*) FROM lead_stages ls JOIN leads l ON l.id = ls.lead_id "
            "WHERE l.sumber='csv-uji' AND ls.kategori='cold'"))
        self.assertEqual(dingin, 2)
        # Impor ulang berkas sama -> 0 baru, 2 ganda.
        code, body, _ = http_post_multipart(
            "/api/import-csv", {"sumber": "csv-uji"},
            {"csv": ("uji.csv", csv_baru, "text/csv")})
        self.assertEqual(code, 200)
        self.assertIn("Baru: <strong>0</strong>", body)
        self.assertIn("Ganda (sudah ada): 2", body)
        # CSV tanpa kolom telepon -> ditolak dengan pesan jelas, 0 baris.
        code, body, _ = http_post_multipart(
            "/api/import-csv", {"sumber": "csv-uji"},
            {"csv": ("buruk.csv", b"nama,kota\nA,Surabaya\n", "text/csv")})
        self.assertEqual(code, 200)
        self.assertIn("tidak punya kolom telepon", body)

    def test_11_media_campaign(self):
        # R27: seksi Media pindah dari kolom kanan Dashboard ke
        # halaman detail campaign (/campaigns/<id>).
        cid = IDS["campaign"]
        isi = b"contoh media uji Fase 5"
        code, _, lokasi = http_post_multipart(
            f"/api/campaigns/{cid}/media", {"next": f"/campaigns/{cid}"},
            {"media": ("contoh.txt", isi, "text/plain")})
        self.assertEqual(code, 303, f"unggah media bukan 303: {code}")
        _, body = http_get(f"/campaigns/{cid}")
        self.assertIn("contoh.txt", body)
        self.assertIn("Media yang akan disebarkan", body)
        row = db.query_one(
            "SELECT * FROM campaign_media WHERE campaign_id = %s"
            % db.esc(cid))
        self.assertIsNotNone(row)
        self.assertEqual(row["jenis"], "dokumen")
        self.assertEqual(row["ukuran"], len(isi))
        # Unduh kembali isinya.
        with urllib.request.urlopen(
                URL + f"/media/{cid}/contoh.txt", timeout=10) as r:
            self.assertEqual(r.status, 200)
            self.assertEqual(r.read(), isi)
        # Path traversal ditolak (404).
        try:
            urllib.request.urlopen(URL + f"/media/{cid}/..%2F..%2Fetc%2Fpasswd",
                                   timeout=10)
            self.fail("path traversal tidak ditolak")
        except urllib.error.HTTPError as e:
            self.assertEqual(e.code, 404)
        # Hapus -> berkas + baris hilang.
        code, _ = http_post(f"/api/media/{row['id']}/delete",
                            {"next": f"/campaigns/{cid}"})
        self.assertEqual(code, 303)
        self.assertIsNone(db.query_one(
            "SELECT * FROM campaign_media WHERE id = %s" % db.esc(row["id"])))
        try:
            urllib.request.urlopen(URL + f"/media/{cid}/contoh.txt", timeout=10)
            self.fail("media terhapus masih bisa diunduh")
        except urllib.error.HTTPError as e:
            self.assertEqual(e.code, 404)

    def test_12_thread_lead_di_timeline(self):
        # R27: Window chat Dashboard dihapus — thread lead dibaca di
        # halaman detail lead (/leads/<id>, Timeline).
        lid = IDS["UI Satu"]
        code, body = http_get(f"/leads/{lid}")
        self.assertEqual(code, 200)
        self.assertIn("UI Satu", body)
        self.assertIn("Halo UI Satu, ini draf uji.", body)
        self.assertIn("Saya tertarik, kirim info.", body)
        self.assertIn("Timeline", body)

    def test_13_mulai_broadcast_dari_kendali_campaign(self):
        cid = IDS["campaign"]
        # Seed sudah punya 1 terkirim untuk campaign ini — dry-run harus
        # TIDAK MENAMBAH terkirim (bandingkan sebelum/sesudah, bukan 0 mutlak).
        terkirim_sebelum = int(db.query_scalar(
            "SELECT count(*) FROM messages WHERE campaign_id = %s "
            "AND status='terkirim'" % db.esc(cid)))
        code, _ = http_post(
            f"/api/campaigns/{cid}/start", {"next": f"/campaigns/{cid}"})
        self.assertEqual(code, 303)
        # Runner dry-run (tanpa approval) membuat draf, 0 terkirim.
        for _ in range(20):
            time.sleep(0.5)
            n = int(db.query_scalar(
                "SELECT count(*) FROM messages WHERE campaign_id = %s "
                "AND status='draf'" % db.esc(cid)))
            if n >= 1:
                break
        self.assertGreaterEqual(n, 1, "broadcast workspace tidak membuat draf")
        terkirim = int(db.query_scalar(
            "SELECT count(*) FROM messages WHERE campaign_id = %s "
            "AND status='terkirim'" % db.esc(cid)))
        self.assertEqual(terkirim, terkirim_sebelum,
                         "dry-run workspace tidak boleh menambah terkirim")
        # Berhenti dari Kendali campaign (kill switch).
        code, _ = http_post(f"/api/campaigns/{cid}/stop",
                            {"next": f"/campaigns/{cid}"})
        self.assertEqual(code, 303)
        status = db.query_scalar("SELECT status FROM campaigns WHERE id = %s"
                                 % db.esc(cid))
        self.assertEqual(status, "berhenti")


class TestFase5AuthLoopback(unittest.TestCase):
    """Pengecualian loopback auth Studio (perbaikan parent 30 Nov 2026 14:35 WIB).

    Latar: Patria terkunci 401 di MacBook padahal aksesnya (lewat terowongan)
    tiba di server sebagai loopback. Perbaikan: 127.0.0.1/::1 selalu
    diizinkan; akses remote tetap wajib token. Token TIDAK PERNAH dikirim
    lewat chat.

    Uji ini memanggil `_token_ok` langsung dengan client_address palsu —
    dari dalam VM TIDAK ADA rute non-loopback yang bisa dijangkau
    (hanya lo + host0 198.19.0.2 yang tidak bisa dihubungi dari dalam),
    jadi cabang "remote" tidak bisa diuji lewat koneksi TCP sungguhan;
    cabang loopback-nya terverifikasi live (200 tanpa token, VM + MacBook
    lewat terowongan — parent, 14:35 WIB).
    """
    TOKEN_UJI = "TOKEN-UJI-FASE5"

    @classmethod
    def setUpClass(cls):
        os.environ["CRM_DB_NAME"] = "crm_studio_test"
        os.environ["STUDIO_TOKEN"] = cls.TOKEN_UJI
        global studio_server_mod
        import studio_server as studio_server_mod  # noqa: F811
        # Modul bisa sudah ter-impor lebih dulu dalam satu proses
        # gabungan (test_tunda_b8/test_g3/test_r43 mengimpor
        # studio_server di tingkat modul dengan token lain) — konstanta
        # modul dibaca saat impor, jadi samakan langsung + kembalikan
        # nilai lama di tearDownClass (perbaikan gate 7 Des 2026
        # ~20:30 WIB).
        cls._token_lama = studio_server_mod.STUDIO_TOKEN
        studio_server_mod.STUDIO_TOKEN = cls.TOKEN_UJI
        assert studio_server_mod.STUDIO_TOKEN == cls.TOKEN_UJI

    @classmethod
    def tearDownClass(cls):
        os.environ.pop("STUDIO_TOKEN", None)
        try:
            studio_server_mod.STUDIO_TOKEN = getattr(cls, "_token_lama", None)
        except Exception:
            pass

    def _handler(self, alamat: str, header=None):
        h = studio_server_mod.Handler.__new__(studio_server_mod.Handler)
        h.client_address = (alamat, 12345)
        h.headers = header or {}
        return h

    def test_14_loopback_tanpa_token_diizinkan(self):
        for alamat in ("127.0.0.1", "::1"):
            h = self._handler(alamat)
            self.assertTrue(h._token_ok({}), f"loopback {alamat} harus lolos")

    def test_15_remote_tanpa_token_ditolak(self):
        h = self._handler("198.19.0.2")
        self.assertFalse(h._token_ok({}))
        h = self._handler("10.0.0.9")
        self.assertFalse(h._token_ok({}))

    def test_16_remote_dengan_token_sah_diizinkan(self):
        h = self._handler("198.19.0.2")
        self.assertTrue(h._token_ok({"token": [self.TOKEN_UJI]}))
        h = self._handler("198.19.0.2",
                          header={"X-Studio-Token": self.TOKEN_UJI})
        self.assertTrue(h._token_ok({}))

    def test_17_remote_token_salah_ditolak(self):
        h = self._handler("198.19.0.2")
        self.assertFalse(h._token_ok({"token": ["salah"]}))
        h = self._handler("198.19.0.2",
                          header={"X-Studio-Token": "salah"})
        self.assertFalse(h._token_ok({}))

    def test_18_tanpa_token_env_akses_terbuka(self):
        # Kompatibel-mundur Fase 4: bila STUDIO_TOKEN tidak diset, semua lolos.
        lama = studio_server_mod.STUDIO_TOKEN
        studio_server_mod.STUDIO_TOKEN = None
        try:
            h = self._handler("198.19.0.2")
            self.assertTrue(h._token_ok({}))
        finally:
            studio_server_mod.STUDIO_TOKEN = lama


if __name__ == "__main__":
    unittest.main(verbosity=2)
