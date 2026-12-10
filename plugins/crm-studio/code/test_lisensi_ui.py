#!/usr/bin/env python3
"""Uji lisensi sisi Studio UI + cap tier + jeda runner (R19 L1-L3).

Stdlib unittest atas DB scratch `crm_studio_test` (tiru pola builder
buat_db_test dari test_fase3.py). Server uji: instans `studio_server.py`
di port 3402 dengan STUDIO_TOKEN + STUDIO_ONBOARDING_PATH +
STUDIO_SESI_PATH + LISENSI_PERMINTAAN_PATH diarahkan ke /tmp supaya
state live tidak tersentuh. Lisensi tiap skenario diatur lewat env
CRM_LICENCE_FILE / CRM_LICENCE_PUBKEY yang diteruskan ke server
(lisensi sementara kunci throwaway, bukan produksi).

Jalankan: python3 code/test_lisensi_ui.py
"""
import http.client
import http.server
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
from datetime import date, timedelta
from pathlib import Path

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE))
os.environ["CRM_DB_NAME"] = "crm_studio_test"

import lisensi  # noqa: E402
import campaign_runner as runner_mod  # noqa: E402
import channels  # noqa: E402
import crm_db as db  # noqa: E402
from test_fase3 import buat_db_test  # noqa: E402

TEST_DB = "crm_studio_test"
PORT = 3402
URL = f"http://127.0.0.1:{PORT}"
TOKEN_UJI = "TOKEN-UJI-LISENSI-UI"
ONB_UJI = Path("/tmp/lisensi-ui-onboarding.json")
SESI_UJI = Path("/tmp/lisensi-ui-sesi.json")
PERMINTAAN_UJI = Path("/tmp/lisensi-ui-permintaan.json")
# R42: pengajuan pembayaran + bukti diarahkan ke /tmp juga.
PENGAJUAN_BAYAR_UJI = Path("/tmp/lisensi-ui-pengajuan-bayar.json")
BUKTI_BAYAR_UJI = Path("/tmp/lisensi-ui-bukti-bayar")
TANPA_LISENSI = "/tmp/lisensi-ui-tidak-ada.env"
_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli",
          "Agustus", "September", "Oktober", "November", "Desember"]


def _tanggal_id(d: date) -> str:
    return f"{d.day} {_BULAN[d.month - 1]} {d.year}"


# Timeout HTTP klien uji 60 dtk (bukan 15; 30 dtk masih timeout di gate penuh ronde 3): suite lambat di VM bersama
# (tiap render halaman = banyak psql per query + panggilan WAHA live) —
# respons tetap datang, klien jangan menyerah duluan saat gate penuh
# membebani CPU. Perbaikan gate 7 Des 2026 ~21:00 WIB.
def http_get(path: str, headers: dict | None = None):
    req = urllib.request.Request(URL + path, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


_OPENER = urllib.request.build_opener(_NoRedirect)


def http_post(path: str, data: dict | None = None):
    body = urllib.parse.urlencode(data or {}).encode() if data is not None else b""
    req = urllib.request.Request(URL + path, data=body, method="POST")
    try:
        with _OPENER.open(req, timeout=60) as r:
            return r.status, r.read().decode(), dict(r.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(), dict(e.headers)


def http_post_multipart(path: str, fields: dict, files: dict):
    """POST multipart (R42): files {nama: (nama_file, tipe, byte)}."""
    boundary = "----UjiBatasLisensiUI1234"
    out = b""
    for k, v in fields.items():
        out += (f"--{boundary}\r\nContent-Disposition: form-data; "
                f"name=\"{k}\"\r\n\r\n{v}\r\n").encode()
    for k, (fname, ctype, data) in files.items():
        out += (f"--{boundary}\r\nContent-Disposition: form-data; "
                f"name=\"{k}\"; filename=\"{fname}\"\r\n"
                f"Content-Type: {ctype}\r\n\r\n").encode()
        out += data + b"\r\n"
    out += f"--{boundary}--\r\n".encode()
    req = urllib.request.Request(
        URL + path, data=out, method="POST",
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"})
    try:
        with _OPENER.open(req, timeout=60) as r:
            return r.status, r.read().decode(), dict(r.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(), dict(e.headers)


def _env_server(lisensi_env: dict) -> dict:
    """Env server uji: state ke /tmp + lisensi sesuai skenario."""
    env = dict(os.environ, CRM_DB_NAME=TEST_DB, STUDIO_PORT=str(PORT),
               STUDIO_ONBOARDING_PATH=str(ONB_UJI),
               STUDIO_SESI_PATH=str(SESI_UJI),
               LISENSI_PERMINTAAN_PATH=str(PERMINTAAN_UJI),
               PEMBAYARAN_PENGAJUAN_PATH=str(PENGAJUAN_BAYAR_UJI),
               PEMBAYARAN_BUKTI_DIR=str(BUKTI_BAYAR_UJI))
    env["STUDIO_TOKEN"] = TOKEN_UJI
    if _WAHA_PORT:
        # R42b: server uji mengirim notifikasi WA ke stub ini, BUKAN ke
        # WAHA live — JANGAN PERNAH ada pesan live ke nomor Patria
        # dari uji (perbaikan gate 7 Des 2026; sebelumnya server mewarisi
        # WAHA_URL stub mati dari test_balasan_realtime sehingga POST
        # /lisensi konfirmasi_bayar menggantung sampai timeout klien).
        env["WAHA_URL"] = f"http://127.0.0.1:{_WAHA_PORT}"
    env.pop("CRM_LICENCE_FILE", None)
    env.pop("CRM_LICENCE_PUBKEY", None)
    env.update(lisensi_env)
    return env


def _env_tanpa_lisensi() -> dict:
    """Tanpa lisensi: berkas lisensi menunjuk ke path yang tidak ada."""
    return {"CRM_LICENCE_FILE": TANPA_LISENSI}


def _env_lisensi_uji(tier: str = "B", hari: int = 365) -> dict:
    """Pasang lisensi sementara (kunci throwaway) + kembalikan env-nya."""
    lisensi.pasang_lisensi_uji(tier=tier, hari=hari)
    return {"CRM_LICENCE_FILE": os.environ["CRM_LICENCE_FILE"],
            "CRM_LICENCE_PUBKEY": os.environ["CRM_LICENCE_PUBKEY"]}


def _login(akun: str = "patria") -> str:
    """Login /api/masuk sebagai akun BINDER -> cookie sesi (tanpa token)."""
    conn = http.client.HTTPConnection("127.0.0.1", PORT, timeout=60)
    body = urllib.parse.urlencode(
        {"akun_binder": akun, "kode": TOKEN_UJI}).encode()
    conn.request("POST", "/api/masuk", body=body,
                 headers={"Content-Type": "application/x-www-form-urlencoded"})
    resp = conn.getresponse()
    resp.read()
    assert resp.status == 303, f"login gagal: {resp.status}"
    cookie = resp.getheader("Set-Cookie") or ""
    assert "binder_sesi=" in cookie
    conn.close()
    return cookie.split(";")[0]


def _seed_runner(nama_campaign: str, telepon: str = "628000000201") -> dict:
    """Satu lead + segmen + campaign berjalan (whatsapp) untuk uji runner."""
    lid = db.insert_returning_id(
        "INSERT INTO leads (nama, telepon, kota, kategori, rating, "
        "jumlah_ulasan, sumber, mode, skor) VALUES (%s, %s, "
        "'Surabaya', 'restoran', 4.8, 500, 'maps', 'keyword', 70) "
        "RETURNING id" % (db.esc(nama_campaign + " Lead"), db.esc(telepon)))
    db.exec_sql("INSERT INTO lead_stages (lead_id, kategori) VALUES (%s, 'cold')"
                % db.esc(lid))
    seg = db.insert_returning_id(
        "INSERT INTO segments (nama, aturan) VALUES ('Segmen Uji Lisensi', '{}') "
        "RETURNING id")
    db.exec_sql("INSERT INTO lead_segments (lead_id, segment_id) VALUES (%s, %s)"
                % (db.esc(lid), db.esc(seg)))
    camp = db.insert_returning_id(
        "INSERT INTO campaigns (nama, segment_id, channel, channels, aturan, status) "
        "VALUES (%s, %s, 'whatsapp', ARRAY['whatsapp'], "
        "'{\"batas_harian\": 20}', 'berjalan') RETURNING id"
        % (db.esc(nama_campaign), db.esc(seg)))
    return {"lead": lid, "segmen": seg, "campaign": camp}


# Port stub WAHA (diisi setUpClass; dipakai _env_server).
_WAHA_PORT: int | None = None


class _WahaStub(http.server.BaseHTTPRequestHandler):
    """Stub WAHA (R42b, pola test_pembayaran): mencatat POST
    /api/sendText + /api/sendImage supaya notifikasi konfirmasi bayar
    tidak pernah menyentuh WAHA live."""

    panggilan: list = []

    def do_GET(self):
        # GET /api/sessions: sesi crm-pilot WORKING supaya kartu
        # Pengaturan test_09 menampilkan "Terhubung".
        if self.path == "/api/sessions":
            body = (b'[{"name": "crm-pilot", "status": "WORKING", '
                    b'"me": {"id": "628000000001@c.us", '
                    b'"pushName": "Suci Insan Mandiri"}}]')
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(body)
            return
        self.send_response(404)
        self.end_headers()

    def do_POST(self):
        panjang = int(self.headers.get("Content-Length") or 0)
        isi = self.rfile.read(panjang)
        try:
            body = json.loads(isi or b"{}")
        except Exception:
            body = {}
        _WahaStub.panggilan.append((self.path, body))
        self.send_response(201)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(b'{"id": "stub-1"}')

    def log_message(self, *args):
        pass


class TestLisensiUI(unittest.TestCase):
    server: subprocess.Popen | None = None
    waha: http.server.ThreadingHTTPServer | None = None

    @classmethod
    def setUpClass(cls):
        global _WAHA_PORT
        buat_db_test()
        for p in (ONB_UJI, SESI_UJI, PERMINTAAN_UJI):
            p.unlink(missing_ok=True)
        # Stub WAHA (R42b, perbaikan gate 7 Des 2026): notifikasi
        # konfirmasi bayar test_08 harus ke stub, bukan WAHA live.
        cls.waha = http.server.ThreadingHTTPServer(
            ("127.0.0.1", 0), _WahaStub)
        threading.Thread(target=cls.waha.serve_forever,
                         daemon=True).start()
        _WAHA_PORT = cls.waha.server_address[1]

    @classmethod
    def tearDownClass(cls):
        cls._hentikan_server()
        if cls.waha is not None:
            cls.waha.shutdown()
            cls.waha.server_close()
            cls.waha = None
        for p in (ONB_UJI, SESI_UJI, PERMINTAAN_UJI):
            p.unlink(missing_ok=True)

    @classmethod
    def _hentikan_server(cls):
        if cls.server is not None:
            cls.server.terminate()
            try:
                cls.server.wait(timeout=10)
            except subprocess.TimeoutExpired:
                cls.server.kill()
            cls.server = None

    @classmethod
    def _mulai_server(cls, lisensi_env: dict):
        cls._hentikan_server()
        for p in (ONB_UJI, SESI_UJI):
            p.unlink(missing_ok=True)
        cls.server = subprocess.Popen(
            [sys.executable, str(BASE / "studio_server.py")],
            env=_env_server(lisensi_env),
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(30):
            try:
                code, _ = http_get("/health")
                if code == 200:
                    return
            except Exception:
                time.sleep(0.5)
        raise SystemExit("studio server uji lisensi-ui tidak jalan")

    # -- (1) tanpa lisensi -> layar aktivasi, bukan dashboard --
    def test_01_tanpa_lisensi_tampilkan_aktivasi(self):
        self._mulai_server(_env_tanpa_lisensi())
        code, body = http_get("/pengaturan")
        self.assertEqual(code, 200)
        self.assertIn("Aktivasi Lisensi", body)
        self.assertIn("Lisensi Basic", body)
        self.assertIn("Tempel kode lisensi", body)
        self.assertNotIn("Caps hari ini", body)
        code, body = http_get("/")
        self.assertEqual(code, 200)
        self.assertIn("Aktivasi Lisensi", body)
        self.assertNotIn("Ringkasan funnel", body)
        code, body = http_get("/lisensi")
        self.assertEqual(code, 200)
        self.assertIn("Aktivasi Lisensi", body)
        self.assertIn("Rp 600.000", body)
        self.assertIn("Rp 1.000.000", body)
        self.assertIn("Rp 1.500.000", body)
        # R42: placeholder rekening diganti rekening BNI dari lampiran.
        self.assertIn("Bank BNI", body)
        self.assertIn("Patria Anggie Wijaya", body)
        self.assertNotIn("DIISI PATRIA", body)
        # /masuk dan /health tetap bisa dibuka tanpa lisensi.
        code, body = http_get("/masuk")
        self.assertEqual(code, 200)
        self.assertIn("Masuk dengan akun BINDER", body)
        code, _ = http_get("/health")
        self.assertEqual(code, 200)

    # -- (2) lisensi kedaluwarsa -> dashboard tampil + teks kedaluwarsa --
    def test_02_kedaluwarsa_dashboard_tampil(self):
        self._mulai_server(_env_lisensi_uji(tier="B", hari=-1))
        kemarin = date.today() - timedelta(days=1)
        code, body = http_get("/")
        self.assertEqual(code, 200)
        self.assertIn("Grafik visual", body)  # R34: strip ringkasan dihapus, dashboard tetap tampil
        self.assertIn("Lisensi Business kedaluwarsa pada", body)
        self.assertIn(_tanggal_id(kemarin), body)
        self.assertIn("perpanjang untuk memakai tool lagi", body)
        code, body = http_get("/pengaturan")
        self.assertEqual(code, 200)
        self.assertIn("WhatsApp", body)
        self.assertNotIn("Aktivasi Lisensi", body)

    # -- (3) owner (sesi akun "patria", tanpa berkas lisensi) --
    def test_03_owner_tanpa_lisensi_dashboard_normal(self):
        self._mulai_server(_env_tanpa_lisensi())
        # Tanpa sesi -> tetap layar aktivasi (gerbang yang dilewati owner).
        code, body = http_get("/")
        self.assertEqual(code, 200)
        self.assertIn("Aktivasi Lisensi", body)
        cookie = _login("patria")
        code, body = http_get("/", headers={"Cookie": cookie})
        self.assertEqual(code, 200)
        self.assertIn("Grafik visual", body)  # R34: strip ringkasan dihapus, dashboard tetap tampil
        self.assertNotIn("Aktivasi Lisensi", body)
        self.assertNotIn("kedaluwarsa", body)
        self.assertNotIn("habis dalam", body)
        code, body = http_get("/pengaturan", headers={"Cookie": cookie})
        self.assertEqual(code, 200)
        self.assertIn("WhatsApp", body)

    # -- (4) cap lisensi di tautkan_akun (tiap kasus DB scratch baru) --
    def test_04_cap_tier(self):
        # Lisensi Basic (Tier C): akun ke-1 lolos, akun ke-2 ditolak.
        buat_db_test()
        db.exec_sql("DELETE FROM akun_operator")
        _env_lisensi_uji(tier="C", hari=365)
        channels.tautkan_akun("whatsapp", "628000000101", "Akun C Satu",
                             status="aktif")
        with self.assertRaises(ValueError) as cm:
            channels.tautkan_akun("whatsapp", "628000000102", "Akun C Dua",
                                 status="aktif")
        self.assertIn("Lisensi Basic", str(cm.exception))
        self.assertIn("1 akun operator", str(cm.exception))
        self.assertIn("sudah ada 1", str(cm.exception))
        # Menautkan ulang (channel, handle) yang sudah ada = update,
        # bukan akun baru -> cek cap dilewati.
        channels.tautkan_akun("whatsapp", "628000000101", "Akun C Satu Baru",
                             status="aktif")
        # Vonis 5 Des 2026: cap berlaku PER CHANNEL — Lisensi Basic penuh
        # di WhatsApp (1) tapi channel lain masih boleh 1 akun.
        tg_c = channels.tautkan_akun("telegram", "111001", "Akun C TG",
                                     status="aktif")
        self.assertEqual(tg_c["channel"], "telegram")
        with self.assertRaises(ValueError) as cm:
            channels.tautkan_akun("telegram", "111002", "Akun C TG Dua",
                                 status="aktif")
        self.assertIn("Lisensi Basic", str(cm.exception))
        self.assertIn("per channel", str(cm.exception))
        self.assertIn("sudah ada 1", str(cm.exception))
        # Lisensi Business (Tier B): 5 lolos, ke-6 ditolak.
        buat_db_test()
        db.exec_sql("DELETE FROM akun_operator")
        _env_lisensi_uji(tier="B", hari=365)
        for i in range(1, 6):
            channels.tautkan_akun("whatsapp", f"62800000011{i}",
                                 f"Akun B {i}", status="aktif")
        with self.assertRaises(ValueError) as cm:
            channels.tautkan_akun("whatsapp", "628000000116", "Akun B 6",
                                 status="aktif")
        self.assertIn("Lisensi Business", str(cm.exception))
        self.assertIn("5 akun operator", str(cm.exception))
        self.assertIn("sudah ada 5", str(cm.exception))
        # Lisensi Premium (Tier A): 10 lolos, ke-11 ditolak.
        buat_db_test()
        db.exec_sql("DELETE FROM akun_operator")
        _env_lisensi_uji(tier="A", hari=365)
        for i in range(1, 11):
            channels.tautkan_akun("whatsapp", f"62800000012{i:02d}",
                                 f"Akun A {i}", status="aktif")
        with self.assertRaises(ValueError) as cm:
            channels.tautkan_akun("whatsapp", "6280000001211", "Akun A 11",
                                 status="aktif")
        self.assertIn("Lisensi Premium", str(cm.exception))
        self.assertIn("10 akun operator", str(cm.exception))
        self.assertIn("sudah ada 10", str(cm.exception))
        # UNIVERSAL tampil sebagai Lisensi Premium (setara Tier A,
        # vonis 5 Des 2026): 10 lolos per channel, ke-11 ditolak;
        # channel lain tetap boleh 10 sendiri.
        buat_db_test()
        db.exec_sql("DELETE FROM akun_operator")
        _env_lisensi_uji(tier="UNIVERSAL", hari=365)
        for i in range(1, 11):
            channels.tautkan_akun("whatsapp", f"62800000013{i:02d}",
                                 f"Akun U {i}", status="aktif")
        with self.assertRaises(ValueError) as cm:
            channels.tautkan_akun("whatsapp", "6280000001311", "Akun U 11",
                                 status="aktif")
        self.assertIn("Lisensi Premium", str(cm.exception))
        self.assertIn("10 akun operator per channel", str(cm.exception))
        self.assertIn("sudah ada 10", str(cm.exception))
        tg_u = channels.tautkan_akun("telegram", "111009", "Akun U TG",
                                     status="aktif")
        self.assertEqual(tg_u["channel"], "telegram")
        # Tanpa lisensi aktif (kedaluwarsa) -> tautkan akun baru ditolak.
        buat_db_test()
        db.exec_sql("DELETE FROM akun_operator")
        _env_lisensi_uji(tier="A", hari=-1)
        with self.assertRaises(ValueError) as cm:
            channels.tautkan_akun("whatsapp", "628000000199", "Akun Tanpa",
                                 status="aktif")
        self.assertIn("lisensi aktif", str(cm.exception))

    # -- (5) runner dijeda saat lisensi kedaluwarsa (dry-run dan send) --
    def test_05_runner_dijeda_lisensi_kedaluwarsa(self):
        buat_db_test()
        _env_lisensi_uji(tier="A", hari=-1)
        ids_dry = _seed_runner("Kampanye Uji Lisensi Dry", "628000000201")
        ids_send = _seed_runner("Kampanye Uji Lisensi Send", "628000000202")
        for ids in (ids_dry, ids_send):
            slug = "".join(c if c.isalnum() else "-"
                           for c in ("Kampanye Uji Lisensi Dry" if ids is ids_dry
                                     else "Kampanye Uji Lisensi Send").lower())
            (BASE / "data" / f"kirim-{slug}.log.jsonl").unlink(missing_ok=True)
        hasil_dry = runner_mod.jalankan(ids_dry["campaign"], dry_run=True,
                                        maks=None)
        self.assertEqual(hasil_dry["status"], "dijeda-lisensi")
        self.assertIn("kedaluwarsa", hasil_dry["alasan"])
        hasil_send = runner_mod.jalankan(ids_send["campaign"], dry_run=False,
                                         maks=None)
        self.assertEqual(hasil_send["status"], "dijeda-lisensi")
        self.assertIn("kedaluwarsa", hasil_send["alasan"])
        for ids in (ids_dry, ids_send):
            n = int(db.query_scalar(
                "SELECT count(*) FROM messages WHERE campaign_id = %s"
                % db.esc(ids["campaign"])))
            self.assertEqual(n, 0, "0 pesan dibuat saat lisensi kedaluwarsa")
            status = db.query_scalar(
                "SELECT status FROM campaigns WHERE id = %s"
                % db.esc(ids["campaign"]))
            self.assertEqual(status, "berhenti")

    # -- (6) banner pengingat saat sisa_hari <= 30 --
    def test_06_banner_pengingat_30_hari(self):
        self._mulai_server(_env_lisensi_uji(tier="B", hari=10))
        habis = date.today() + timedelta(days=10)
        code, body = http_get("/")
        self.assertEqual(code, 200)
        self.assertIn("Lisensi habis dalam 10 hari", body)
        self.assertIn("perpanjang sebelum", body)
        self.assertIn(_tanggal_id(habis), body)
        # Lisensi setahun penuh -> tidak ada banner pengingat.
        self._mulai_server(_env_lisensi_uji(tier="B", hari=365))
        code, body = http_get("/")
        self.assertEqual(code, 200)
        self.assertIn("Grafik visual", body)  # R34: strip ringkasan dihapus, dashboard tetap tampil
        self.assertNotIn("habis dalam", body)
        self.assertNotIn("kedaluwarsa", body)

    # -- Jeda runner di tengah jalan: lisensi mati sesudah cek awal --
    def test_07_runner_berhenti_di_tengah_jalan(self):
        buat_db_test()
        _env_lisensi_uji(tier="A", hari=365)
        ids = _seed_runner("Kampanye Uji Lisensi Tengah")
        db.exec_sql(
            "INSERT INTO leads (nama, telepon, kota, kategori, rating, "
            "jumlah_ulasan, sumber, mode, skor) VALUES ('Lead Kedua Uji', "
            "'628000000202', 'Surabaya', 'restoran', 4.8, 500, 'maps', "
            "'keyword', 60) RETURNING id")
        asli = lisensi.status_lisensi
        panggilan = {"n": 0}

        def status_palsu(akun_sesi=None, hari_ini=None):
            panggilan["n"] += 1
            if panggilan["n"] == 1:
                return {"aktif": True, "tier": "A", "client_id": "uji",
                        "kedaluwarsa": date.today() + timedelta(days=365),
                        "sisa_hari": 365, "alasan": "ok", "batas_akun": 10,
                        "perlu_perpanjang": False}
            return {"aktif": False, "tier": "A", "client_id": "uji",
                    "kedaluwarsa": date.today() - timedelta(days=1),
                    "sisa_hari": -1, "alasan": "kedaluwarsa",
                    "batas_akun": 10, "perlu_perpanjang": True}

        runner_mod.lisensi_mod.status_lisensi = status_palsu
        runner_mod._lisensi_cache["status"] = None
        runner_mod._lisensi_cache["waktu"] = 0.0
        try:
            hasil = runner_mod.jalankan(ids["campaign"], dry_run=False,
                                        maks=None)
        finally:
            runner_mod.lisensi_mod.status_lisensi = asli
            runner_mod._lisensi_cache["status"] = None
            runner_mod._lisensi_cache["waktu"] = 0.0
        self.assertIn("dihentikan", hasil)
        self.assertIn("kedaluwarsa", hasil["dihentikan"])
        self.assertEqual(hasil.get("terkirim"), 0)
        self.assertEqual(hasil.get("draf"), 0)
        status = db.query_scalar(
            "SELECT status FROM campaigns WHERE id = %s"
            % db.esc(ids["campaign"]))
        self.assertEqual(status, "berhenti")

    # -- Aktivasi lewat POST /lisensi: kode salah, sudah bayar, kode benar --
    def test_08_post_lisensi_aktivasi(self):
        info = lisensi.pasang_lisensi_uji(tier="B", hari=365)
        env = {"CRM_LICENCE_FILE": os.environ["CRM_LICENCE_FILE"],
               "CRM_LICENCE_PUBKEY": os.environ["CRM_LICENCE_PUBKEY"]}
        self._mulai_server(env)
        PERMINTAAN_UJI.unlink(missing_ok=True)
        # Kode salah -> pesan bahasa biasa, bukan traceback.
        code, body, _ = http_post("/lisensi", {"kode": "CRM-B-SALAH"})
        self.assertEqual(code, 200)
        self.assertIn("tidak dikenal", body)
        self.assertNotIn("Traceback", body)
        # Konfirmasi bayar baru (R42, menggantikan "Saya sudah bayar"):
        # paket + kontak + bukti -> tercatat + nomor referensi tampil.
        PENGAJUAN_BAYAR_UJI.unlink(missing_ok=True)
        code, body, _ = http_post_multipart(
            "/lisensi",
            {"aksi": "konfirmasi_bayar", "tier": "B",
             "kontak": "08000000123", "pesan": "pesan uji"},
            {"bukti": ("bukti.png", "image/png",
                       b"\x89PNG\r\n\x1a\n" + b"\x00" * 20)})
        self.assertEqual(code, 200)
        self.assertIn("tercatat", body)
        import re as _re
        self.assertRegex(body, r"PB-\d{8}-[A-Z2-9]{4}")
        data = json.loads(PENGAJUAN_BAYAR_UJI.read_text())
        self.assertTrue(any(d.get("tier") == "B"
                            and d.get("status") == "menunggu"
                            and d.get("kontak") == "628000000123"
                            for d in data))
        # Kode benar -> redirect dashboard, lalu dashboard tampil.
        code, body, headers = http_post("/lisensi", {"kode": info["kode"]})
        self.assertEqual(code, 303)
        self.assertEqual(headers.get("Location"), "/")
        code, body = http_get("/")
        self.assertEqual(code, 200)
        self.assertIn("Grafik visual", body)  # R34: strip ringkasan dihapus, dashboard tetap tampil
        self.assertNotIn("Aktivasi Lisensi", body)

    # -- (C) Lisensi Basic (Tier C) di UI: tab channel + cap PER CHANNEL
    # (vonis 5 Des 2026) + menu tambah seragam di semua tab + rail ikon --
    def test_09_ui_cap_tier_c(self):
        # Seed deterministik: buat_db_test() menjalankan 006 (WA/TG/MS,
        # WA "Suci Insan Mandiri" default) + 008_b5.sql (1 akun IG
        # @patriabicara + 1 akun Threads @ini.patria, keduanya default);
        # TikTok masih 0 akun.
        buat_db_test()
        self._mulai_server(_env_lisensi_uji(tier="C", hari=365))
        # Tab default = channel pertama yang punya akun default
        # (WhatsApp, 1 = batas C): teks cap tampil, form tambah hilang.
        # Nama + nomor akun tampil TEPAT SEKALI (tabel saja — vonis
        # 5 Des 2026: detail "Terhubung sebagai ..." tidak diulang).
        code, body = http_get("/pengaturan")
        self.assertEqual(code, 200)
        self.assertIn("Lisensi Basic mengizinkan 1 akun operator per channel", body)
        self.assertNotIn("Tambah akun WhatsApp", body)
        self.assertNotIn("Tautkan akun", body)
        self.assertEqual(body.count("Suci Insan Mandiri"), 1)
        # Nomor akun dibaca dari DB uji (seed 006), BUKAN hardcode —
        # nomor nyata tidak boleh tertulis di berkas uji (paket
        # marketplace menolak nomor telepon nyata).
        wa = [a for a in channels.daftar_akun("whatsapp")
              if a.get("default_akun")]
        self.assertEqual(len(wa), 1)
        self.assertEqual(body.count(wa[0]["handle"]), 1)
        # Vonis 5 Des 2026: sesi WAHA uji (crm-pilot) sedang WORKING,
        # jadi akun terhubung — tombolnya berbunyi "Terhubung" (nonaktif),
        # bukan "Saya sudah scan" (label lama hanya untuk akun belum
        # terhubung — dikunci uji unit test_16).
        self.assertIn("Terhubung", body)
        self.assertNotIn("Saya sudah scan", body)
        # Tab Instagram (1 = batas C): sama, form hilang + teks cap tampil.
        # R43: IG tidak lagi "segera hadir" (V9 dicabut khusus penautan)
        # — tombol "Beri tahu saya" hilang, diganti tombol OAuth 1 klik
        # "Hubungkan Page Facebook" (tombol itu tampil walau cap penuh,
        # karena penautan bukan tambah akun manual).
        code, body = http_get("/pengaturan?channel=instagram")
        self.assertEqual(code, 200)
        self.assertIn("Lisensi Basic mengizinkan 1 akun operator per channel", body)
        self.assertNotIn("Tambah akun", body)
        self.assertIn("@patriabicara", body)
        self.assertIn("Hubungkan Page Facebook", body)
        self.assertNotIn("Beri tahu saya bila tersedia", body)
        # Tab Threads (1 = batas C): sama.
        code, body = http_get("/pengaturan?channel=threads")
        self.assertEqual(code, 200)
        self.assertIn("Lisensi Basic mengizinkan 1 akun operator per channel", body)
        self.assertNotIn("Tambah akun", body)
        self.assertIn("@ini.patria", body)
        # Tab TikTok (0 < 1): menu tambah SERAGAM tampil (vonis 5 Des
        # 2026), tanpa teks cap. TikTok bukan channel "segera hadir"
        # (tidak ada tombol "Beri tahu saya" — itu hanya di tab IG).
        code, body = http_get("/pengaturan?channel=tiktok")
        self.assertEqual(code, 200)
        self.assertIn("Tambah akun TikTok", body)
        self.assertNotIn("Lisensi Basic mengizinkan 1 akun operator", body)
        # Semua 7 tab tampil sebagai menu bergantian.
        for label in ("WhatsApp", "Telegram", "Messenger", "DM Instagram",
                      "Threads", "LinkedIn", "TikTok"):
            self.assertIn(label, body)
        # Rail menu (vonis 5 Des 2026): hanya ikon yang tampil — label
        # ada sebagai title + tooltip hover, bukan teks permanen.
        self.assertIn("rail-label", body)
        self.assertIn("title='Pengaturan'", body)
        self.assertNotIn(">Pengaturan</a>", body)
        # Menu tambah juga tampil di tab Telegram/Messenger bila di bawah
        # batas (Lisensi Business, DB kosong). R43: penautan Telegram
        # lewat wizard (tautan "Buka wizard Telegram"), bukan lagi teks
        # "diurus operator"; penautan Messenger lewat OAuth 1 klik.
        buat_db_test()
        db.exec_sql("DELETE FROM akun_operator")
        self._mulai_server(_env_lisensi_uji(tier="B", hari=365))
        code, body = http_get("/pengaturan?channel=telegram")
        self.assertEqual(code, 200)
        self.assertIn("Tambah akun Telegram", body)
        self.assertIn("Buka wizard Telegram", body)
        code, body = http_get("/pengaturan?channel=messenger")
        self.assertEqual(code, 200)
        self.assertIn("Tambah akun Messenger", body)


if __name__ == "__main__":
    unittest.main(verbosity=2)
