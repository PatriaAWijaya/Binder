#!/usr/bin/env python3
"""Uji halaman aktivasi lisensi baru + Dashboard Pembayaran (R42).

Stdlib unittest atas DB scratch `crm_studio_test`. Server uji: instans
`studio_server.py` di port 3403 dengan STUDIO_TOKEN + state + pengajuan
+ bukti + kunci privat diarahkan ke /tmp supaya state live tidak
tersentuh. Kode diterbitkan dengan kunci throwaway (bukan produksi);
CRM_LICENCE_PUBKEY diarahkan ke kunci publik throwaway itu supaya
verifikasi kode jalan.

Jalankan: python3 code/test_pembayaran.py
"""
import http.client
import http.server
import json
import os
import re
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE))
os.environ["CRM_DB_NAME"] = "crm_studio_test"

import lisensi  # noqa: E402

# Kunci throwaway untuk uji (bukan produksi): seed + pubkey dipakai
# server uji (PEMBAYARAN_KUNCI_PRIVAT + CRM_LICENCE_PUBKEY) dan proses
# uji ini (verifikasi kode yang diterbitkan server).
SEED_UJI = bytes.fromhex("11" * 32)
PUBKEY_UJI = lisensi._kunci_publik_dari_seed(SEED_UJI).hex()
os.environ["CRM_LICENCE_PUBKEY"] = PUBKEY_UJI

_TMP = Path(tempfile.mkdtemp(prefix="bayar-uji-"))
SEED_UJI_PATH = _TMP / "seed.hex"
SEED_UJI_PATH.write_text(SEED_UJI.hex())
os.chmod(SEED_UJI_PATH, 0o600)
PENGAJUAN_UJI = _TMP / "pengajuan.json"
BUKTI_UJI = _TMP / "bukti"
os.environ["PEMBAYARAN_PENGAJUAN_PATH"] = str(PENGAJUAN_UJI)
os.environ["PEMBAYARAN_BUKTI_DIR"] = str(BUKTI_UJI)
os.environ["PEMBAYARAN_KUNCI_PRIVAT"] = str(SEED_UJI_PATH)

import pembayaran as bayar_mod  # noqa: E402
import crm_db as db  # noqa: E402
from test_fase3 import buat_db_test  # noqa: E402
# Impor test_fase3 di atas memanggil lisensi.pasang_lisensi_uji() yang
# menimpa CRM_LICENCE_PUBKEY proses ini — kembalikan ke kunci uji
# berkas ini supaya kode yang diterbitkan seed uji lolos verifikasi.
os.environ["CRM_LICENCE_PUBKEY"] = PUBKEY_UJI

TEST_DB = "crm_studio_test"
PORT = 3403
URL = f"http://127.0.0.1:{PORT}"
TOKEN_UJI = "TOKEN-UJI-BAYAR"
ONB_UJI = _TMP / "onboarding.json"
SESI_UJI = _TMP / "sesi.json"
# Tanpa lisensi: berkas lisensi menunjuk ke path yang tidak ada.
TANPA_LISENSI = str(_TMP / "tidak-ada.env")
PNG_1X1 = (b"\x89PNG\r\n\x1a\n" + b"\x00" * 20)


def http_get(path: str, cookie: str | None = None):
    headers = {"Cookie": cookie} if cookie else {}
    req = urllib.request.Request(URL + path, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


_OPENER = urllib.request.build_opener(_NoRedirect)


def http_post(path: str, data: dict | None = None,
              cookie: str | None = None):
    body = urllib.parse.urlencode(data or {}).encode() if data is not None else b""
    headers = {"Content-Type": "application/x-www-form-urlencoded"}
    if cookie:
        headers["Cookie"] = cookie
    req = urllib.request.Request(URL + path, data=body, method="POST",
                                 headers=headers)
    try:
        with _OPENER.open(req, timeout=15) as r:
            return r.status, r.read().decode(), dict(r.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(), dict(e.headers)


def http_post_multipart(path: str, fields: dict, files: dict,
                        cookie: str | None = None):
    """files: {nama: (nama_file, content_type, byte)}."""
    boundary = "----UjiBatasBayar1234"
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
    headers = {"Content-Type": f"multipart/form-data; boundary={boundary}"}
    if cookie:
        headers["Cookie"] = cookie
    req = urllib.request.Request(URL + path, data=out, method="POST",
                                 headers=headers)
    try:
        with _OPENER.open(req, timeout=15) as r:
            return r.status, r.read().decode(), dict(r.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(), dict(e.headers)


def _login(akun: str) -> str:
    """Login /api/masuk sebagai akun BINDER -> cookie sesi."""
    conn = http.client.HTTPConnection("127.0.0.1", PORT, timeout=15)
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


def _env_server(waha_port: int | None = None) -> dict:
    env = dict(os.environ, CRM_DB_NAME=TEST_DB, STUDIO_PORT=str(PORT),
               STUDIO_ONBOARDING_PATH=str(ONB_UJI),
               STUDIO_SESI_PATH=str(SESI_UJI),
               PEMBAYARAN_PENGAJUAN_PATH=str(PENGAJUAN_UJI),
               PEMBAYARAN_BUKTI_DIR=str(BUKTI_UJI),
               PEMBAYARAN_KUNCI_PRIVAT=str(SEED_UJI_PATH),
               CRM_LICENCE_FILE=TANPA_LISENSI,
               CRM_LICENCE_PUBKEY=PUBKEY_UJI)
    env["STUDIO_TOKEN"] = TOKEN_UJI
    if waha_port:
        # R42b: server uji mengirim notifikasi WA ke stub ini, BUKAN ke
        # WAHA live — JANGAN PERNAH ada pesan live ke nomor Patria
        # dari uji.
        env["WAHA_URL"] = f"http://127.0.0.1:{waha_port}"
    return env


def _tegaskan_env_uji():
    """Tegaskan env + atribut modul uji (perbaikan gate 7 Des 2026
    ~21:00 WIB): dalam satu proses gabungan, modul pembayaran/lisensi
    bisa sudah terimpor lebih dulu lewat studio_server (suite g3/r43
    menyetel STUDIO_TOKEN lain saat impor; test_fase3/test_tunda
    memanggil pasang_lisensi_uji yang menimpa CRM_LICENCE_PUBKEY)
    sehingga atribut modul yang dibaca saat impor memegang path live +
    kunci publik yang salah — samakan env dan atribut modul langsung
    di sini, bukan hanya saat impor.

    HANYA kunci publik yang dipulihkan sesudah kelas/modul selesai
    (_pulihkan_env_uji): nilai env itu dipakai server uji suite
    BERIKUTNYA (peta/r43/r44/tunda/fase4_scrape mewarisi os.environ)
    untuk memverifikasi kode lisensi mereka — bila dibiarkan
    PUBKEY_UJI, verifikasi gagal dan server mereka menampilkan halaman
    Aktivasi Lisensi (gate penuh 7 Des 2026 ~21:20 WIB)."""
    global _PUBKEY_LAMA
    _PUBKEY_LAMA = os.environ.get("CRM_LICENCE_PUBKEY")
    os.environ["CRM_LICENCE_PUBKEY"] = PUBKEY_UJI
    os.environ["PEMBAYARAN_PENGAJUAN_PATH"] = str(PENGAJUAN_UJI)
    os.environ["PEMBAYARAN_BUKTI_DIR"] = str(BUKTI_UJI)
    os.environ["PEMBAYARAN_KUNCI_PRIVAT"] = str(SEED_UJI_PATH)
    bayar_mod.PENGAJUAN_PATH = PENGAJUAN_UJI
    bayar_mod.BUKTI_DIR = BUKTI_UJI
    bayar_mod.KUNCI_PRIVAT_PATH = SEED_UJI_PATH


_PUBKEY_LAMA: str | None = None


def _pulihkan_env_uji():
    """Kembalikan CRM_LICENCE_PUBKEY ke nilai sebelum kelas ini —
    lihat _tegaskan_env_uji (bocor ke server suite berikut)."""
    if _PUBKEY_LAMA is None:
        os.environ.pop("CRM_LICENCE_PUBKEY", None)
    else:
        os.environ["CRM_LICENCE_PUBKEY"] = _PUBKEY_LAMA


class _WahaStub(http.server.BaseHTTPRequestHandler):
    """Stub WAHA (R42b): mencatat POST /api/sendText + /api/sendImage.
    `gagal=True` -> 500 supaya jalur gagal-notifikasi bisa diuji."""

    panggilan: list = []
    gagal: bool = False

    def do_POST(self):
        panjang = int(self.headers.get("Content-Length") or 0)
        isi = self.rfile.read(panjang)
        try:
            body = json.loads(isi or b"{}")
        except Exception:
            body = {}
        _WahaStub.panggilan.append((self.path, body))
        if _WahaStub.gagal:
            self.send_response(500)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(b'{"error": "stub gagal"}')
            return
        self.send_response(201)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(b'{"id": "stub-1"}')

    def log_message(self, *args):
        pass


class TestPembayaranModul(unittest.TestCase):
    """Unit modul pembayaran (tanpa server)."""

    def setUp(self):
        _tegaskan_env_uji()
        PENGAJUAN_UJI.unlink(missing_ok=True)
        for p in BUKTI_UJI.glob("*"):
            p.unlink()

    def tearDown(self):
        _pulihkan_env_uji()

    def test_01_referensi_format(self):
        ref = bayar_mod.buat_referensi()
        self.assertRegex(ref, r"^PB-\d{8}-[A-Z2-9]{4}$")

    def test_02_normalisasi_kontak(self):
        self.assertEqual(bayar_mod.normalisasi_kontak("0800-0000-124"),
                         "628000000124")
        self.assertEqual(bayar_mod.normalisasi_kontak("+62 857-4323-2808"),
                         "6285743232808")
        self.assertEqual(bayar_mod.normalisasi_kontak("Nama@Email.com"),
                         "nama@email.com")
        self.assertIsNone(bayar_mod.normalisasi_kontak("abc"))
        self.assertIsNone(bayar_mod.normalisasi_kontak("123"))
        self.assertIsNone(bayar_mod.normalisasi_kontak("nama@tanpa-titik"))

    def test_03_validasi_pengajuan(self):
        with self.assertRaises(ValueError):
            bayar_mod.simpan_pengajuan("X", "08000000123", "", "b.png",
                                      PNG_1X1)
        with self.assertRaises(ValueError):
            bayar_mod.simpan_pengajuan("B", "bukan-kontak", "", "b.png",
                                      PNG_1X1)
        with self.assertRaises(ValueError):
            bayar_mod.simpan_pengajuan("B", "08000000123", "", None, None)
        with self.assertRaises(ValueError):
            bayar_mod.simpan_pengajuan("B", "08000000123", "", "b.exe",
                                      PNG_1X1)
        with self.assertRaises(ValueError):
            bayar_mod.simpan_pengajuan("B", "08000000123", "", "b.png",
                                      b"teks biasa bukan png")
        with self.assertRaises(ValueError):
            bayar_mod.simpan_pengajuan("B", "08000000123", "", "b.png",
                                      b"\x89PNG" + b"\x00" * (6 * 1024 * 1024))

    def test_04_simpan_terbit_cek_tolak(self):
        rec = bayar_mod.simpan_pengajuan("B", "08000000123", "pesan uji",
                                        "bukti.png", PNG_1X1)
        self.assertEqual(rec["status"], "menunggu")
        self.assertTrue((BUKTI_UJI / rec["bukti"]).is_file())
        self.assertEqual((BUKTI_UJI / rec["bukti"]).stat().st_mode & 0o777,
                         0o600)
        # Sebelum verifikasi: cek kode mengembalikan None (tanpa bocoran).
        self.assertIsNone(bayar_mod.cek_kode(rec["ref"], "08000000123"))
        # Terbitkan kode (seed uji) -> lolos verifikasi, idempotent.
        kode = bayar_mod.terbitkan_kode(rec["ref"], seed=SEED_UJI)
        self.assertTrue(kode.startswith("CRM-B-"))
        ok, info = lisensi.verifikasi_kode(kode)
        self.assertTrue(ok)
        self.assertEqual(info["tier"], "B")
        self.assertEqual(info["client_id"], rec["ref"])
        self.assertEqual(bayar_mod.terbitkan_kode(rec["ref"], seed=SEED_UJI),
                         kode)
        # Cek kode: kontak cocok -> kode; kontak salah -> None.
        hasil = bayar_mod.cek_kode(rec["ref"], "08000000123")
        self.assertIsNotNone(hasil)
        self.assertEqual(hasil["kode"], kode)
        self.assertIsNone(bayar_mod.cek_kode(rec["ref"], "089999999999"))
        self.assertIsNone(bayar_mod.cek_kode(rec["ref"], "lain@email.com"))
        # Tolak sesudah terverifikasi -> gagal; tolak pengajuan baru -> ok.
        with self.assertRaises(ValueError):
            bayar_mod.tolak_pengajuan(rec["ref"])
        rec2 = bayar_mod.simpan_pengajuan("C", "a@b.co", "", "b.pdf",
                                         b"%PDF-1.4 palsu-tapi-sihir-ok")
        ditolak = bayar_mod.tolak_pengajuan(rec2["ref"], "bukti tidak jelas")
        self.assertEqual(ditolak["status"], "ditolak")
        with self.assertRaises(ValueError):
            bayar_mod.terbitkan_kode(rec2["ref"], seed=SEED_UJI)


    def test_05_teks_notifikasi_dan_status(self):
        rec = bayar_mod.simpan_pengajuan("B", "08000000123", "",
                                        "bukti.png", PNG_1X1)
        teks = bayar_mod.teks_notifikasi(rec)
        self.assertIn("Business", teks)
        self.assertIn("Rp1.000.000", teks)
        self.assertIn(rec["ref"], teks)
        self.assertIn("628000000123", teks)
        self.assertIn("Berikut bukti pembayarannya", teks)
        # Pesan pembeli yang diubah ditambahkan; pesan bawaan tidak.
        rec2 = bayar_mod.simpan_pengajuan(
            "C", "a@b.co", "tolong cepat ya", "b.pdf",
            b"%PDF-1.4 palsu-tapi-sihir-ok")
        self.assertIn("Pesan pembeli: tolong cepat ya",
                      bayar_mod.teks_notifikasi(rec2))
        # Status notifikasi: tercatat + tidak dikenal ditolak.
        self.assertIsNone(rec.get("notif_wa"))
        tandai = bayar_mod.tandai_notif_wa(rec["ref"], "gagal")
        self.assertEqual(tandai["notif_wa"], "gagal")
        self.assertEqual(bayar_mod.ambil_pengajuan(rec["ref"])["notif_wa"],
                         "gagal")
        with self.assertRaises(ValueError):
            bayar_mod.tandai_notif_wa(rec["ref"], "entah")
        self.assertIsNone(bayar_mod.tandai_notif_wa("PB-20260101-AAAA",
                                                    "gagal"))
        # Tautan cadangan hanya berisi nomor Patria + teks (untuk
        # keadaan gagal saja, bukan tombol permanen).
        tautan = bayar_mod.tautan_wa_cadangan(teks)
        self.assertTrue(tautan.startswith(
            "https://wa.me/6285743232808?text="))
        self.assertIn(rec["ref"], tautan)


class TestPembayaranHTTP(unittest.TestCase):
    """HTTP end-to-end: aktivasi + gate dashboard + terbit + cek kode."""

    @classmethod
    def setUpClass(cls):
        _tegaskan_env_uji()
        buat_db_test()
        PENGAJUAN_UJI.unlink(missing_ok=True)
        # Stub WAHA dulu, baru server — server uji WAJIB mengarah ke
        # stub (env WAHA_URL); bila stub tidak jalan, gagalkan di sini
        # supaya tidak ada pesan live ke nomor Patria dari uji.
        cls.stub = http.server.ThreadingHTTPServer(("127.0.0.1", 0),
                                                  _WahaStub)
        cls.stub_port = cls.stub.server_address[1]
        threading.Thread(target=cls.stub.serve_forever,
                         daemon=True).start()
        cls.server = subprocess.Popen(
            [sys.executable, str(BASE / "studio_server.py")],
            env=_env_server(cls.stub_port), stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL)
        for _ in range(30):
            try:
                code, _ = http_get("/health")
                if code == 200:
                    break
            except Exception:
                time.sleep(0.5)
        else:
            raise SystemExit("studio server uji pembayaran tidak jalan")
        cls.owner = _login("patria")
        cls.klien = _login("klien-uji")

    @classmethod
    def tearDownClass(cls):
        cls.server.terminate()
        cls.server.wait(timeout=10)
        cls.stub.shutdown()
        cls.stub.server_close()
        _pulihkan_env_uji()

    def test_01_halaman_aktivasi_sesuai_lampiran(self):
        code, body = http_get("/lisensi")
        self.assertEqual(code, 200)
        for teks in ("Pilih Paket Lisensi Anda", "Lisensi Basic",
                     "Lisensi Business", "Lisensi Premium", "Best Price",
                     "Rp 600.000", "Rp 1.000.000", "Rp 1.500.000",
                     "1 akun untuk tiap channel",
                     "5 akun untuk tiap channel",
                     "10 akun untuk tiap channel",
                     "Pembayaran", "Bank BNI",
                     "Konfirmasi Pembayaran", "Attach Bukti Pembayaran",
                     "Kirim konfirmasi bayar",
                     "Tempel kode lisensi", "Cek kode lisensi saya"):
            self.assertIn(teks, body)
        self.assertNotIn("DIISI PATRIA", body)
        # R42b: tombol WhatsApp terpisah DIHAPUS — satu tombol aksi
        # ("Kirim konfirmasi bayar"); tidak ada tautan wa.me di halaman
        # dalam keadaan normal.
        self.assertNotIn("Konfirmasi via WhatsApp", body)
        self.assertNotIn("wa.me/6285743232808", body)
        self.assertNotIn("tombol_wa", body)
        # R42c: grid 2 kolom simetris di bawah kartu paket — urutan
        # baca tetap Pembayaran | Konfirmasi, Tempel | Cek.
        self.assertIn("grid-lisensi-bawah", body)
        self.assertIn(".grid-lisensi-bawah{display:grid;"
                      "grid-template-columns:repeat(2,minmax(0,1fr))",
                      body)
        self.assertIn(".grid-lisensi-bawah{grid-template-columns:1fr}",
                      body)
        urutan = [body.index("<h2>Pembayaran</h2>"),
                  body.index("<h2>Konfirmasi Pembayaran</h2>"),
                  body.index("<h2>Tempel kode lisensi</h2>"),
                  body.index("<h2>Cek kode lisensi saya</h2>")]
        self.assertEqual(urutan, sorted(urutan))
        # Judul hero (R42d): pengantar -> judul + subjudul -> paket.
        # Subjudul diganti atas vonis Patria 7 Des 2026 ~00:16 WIB.
        for teks in ("Cari Lead, Kirim Follow-up, Sampai Closing",
                     "Dapatkan leads dari Google Maps, dan Social Media "
                     "lalu dikejar otomatis sampai closing"):
            self.assertIn(teks, body)
        self.assertNotIn("Satu alat untuk mengumpulkan calon pelanggan",
                         body)
        # Paragraf pengantar lama ("CRM Studio memakai lisensi tahunan…")
        # dihapus atas vonis Patria 7 Des 2026 ~00:10 WIB.
        self.assertNotIn("CRM Studio memakai lisensi tahunan", body)
        self.assertNotIn("Studio langsung aktif", body)
        urutan_hero = [body.index("Cari Lead, Kirim Follow-up"),
                       body.index("Pilih Paket Lisensi Anda")]
        self.assertEqual(urutan_hero, sorted(urutan_hero))

    def test_02_konfirmasi_bayar_tersimpan(self):
        code, body, _ = http_post_multipart(
            "/lisensi",
            {"aksi": "konfirmasi_bayar", "tier": "B",
             "kontak": "08000000123", "pesan": "pesan uji http"},
            {"bukti": ("bukti.png", "image/png", PNG_1X1)})
        self.assertEqual(code, 200)
        self.assertIn("Konfirmasi pembayaran tercatat", body)
        m = re.search(r"PB-\d{8}-[A-Z2-9]{4}", body)
        self.assertIsNotNone(m, "nomor referensi tidak tampil")
        self.__class__.ref_b = m.group(0)
        rec = bayar_mod.ambil_pengajuan(self.__class__.ref_b)
        self.assertIsNotNone(rec)
        self.assertEqual(rec["status"], "menunggu")
        self.assertEqual(rec["kontak"], "628000000123")

    def test_03_konfirmasi_tanpa_bukti_ditolak(self):
        code, body, _ = http_post(
            "/lisensi",
            {"aksi": "konfirmasi_bayar", "tier": "C",
             "kontak": "081234567891", "pesan": "tanpa bukti"})
        self.assertEqual(code, 200)
        self.assertIn("Lampirkan dulu bukti", body)

    def test_04_cek_kode_sebelum_verifikasi(self):
        code, body, _ = http_post(
            "/lisensi",
            {"aksi": "cek_kode", "ref": self.__class__.ref_b,
             "kontak": "08000000123"})
        self.assertEqual(code, 200)
        self.assertIn("belum ditemukan", body)
        self.assertNotIn("CRM-B-", body)

    def test_05_gate_dashboard_hanya_owner(self):
        # Tanpa login -> 403, tanpa bocoran data.
        code, body = http_get("/pembayaran")
        self.assertEqual(code, 403)
        self.assertIn("hanya untuk operator", body)
        self.assertNotIn("PB-", body)
        # Akun BINDER lain -> 403 juga.
        code, body = http_get("/pembayaran", cookie=self.klien)
        self.assertEqual(code, 403)
        self.assertNotIn("PB-", body)
        # Owner -> 200, daftar pengajuan tampil.
        code, body = http_get("/pembayaran", cookie=self.owner)
        self.assertEqual(code, 200)
        self.assertIn(self.__class__.ref_b, body)
        self.assertIn("menunggu", body)
        # Entri rail Pembayaran hanya untuk owner (tajam: atribut title
        # di rail — kata "Pembayaran" juga ada di halaman aktivasi).
        code, body = http_get("/", cookie=self.owner)
        self.assertEqual(code, 200)
        self.assertIn("title='Pembayaran'", body)
        code, body = http_get("/", cookie=self.klien)
        self.assertEqual(code, 200)
        self.assertNotIn("title='Pembayaran'", body)

    def test_06_verifikasi_menerbitkan_kode(self):
        # Bukan owner tidak bisa verifikasi.
        code, body, _ = http_post("/api/pembayaran/verifikasi",
                                  {"ref": self.__class__.ref_b},
                                  cookie=self.klien)
        self.assertEqual(code, 403)
        # Owner verifikasi -> kode tampil di dashboard.
        code, body, _ = http_post("/api/pembayaran/verifikasi",
                                  {"ref": self.__class__.ref_b},
                                  cookie=self.owner)
        self.assertEqual(code, 200)
        self.assertIn("diterbitkan", body)
        m = re.search(r"CRM-B-[A-Z2-9\-]+", body)
        self.assertIsNotNone(m, "kode tidak tampil di dashboard")
        self.__class__.kode_b = m.group(0)
        ok, info = lisensi.verifikasi_kode(self.__class__.kode_b)
        self.assertTrue(ok)
        self.assertEqual(info["tier"], "B")
        rec = bayar_mod.ambil_pengajuan(self.__class__.ref_b)
        self.assertEqual(rec["status"], "terverifikasi")
        # Verifikasi ulang -> kode yang sama (idempotent).
        code, body, _ = http_post("/api/pembayaran/verifikasi",
                                  {"ref": self.__class__.ref_b},
                                  cookie=self.owner)
        self.assertIn(self.__class__.kode_b, body)

    def test_07_cek_kode_sesudah_verifikasi(self):
        code, body, _ = http_post(
            "/lisensi",
            {"aksi": "cek_kode", "ref": self.__class__.ref_b,
             "kontak": "08000000123"})
        self.assertEqual(code, 200)
        self.assertIn(self.__class__.kode_b, body)
        # Kontak salah -> tetap tidak bocor.
        code, body, _ = http_post(
            "/lisensi",
            {"aksi": "cek_kode", "ref": self.__class__.ref_b,
             "kontak": "089999999999"})
        self.assertEqual(code, 200)
        self.assertNotIn(self.__class__.kode_b, body)
        self.assertIn("belum ditemukan", body)

    def test_08_bukti_hanya_owner(self):
        conn = http.client.HTTPConnection("127.0.0.1", PORT, timeout=15)
        conn.request("GET", f"/pembayaran/bukti/{self.__class__.ref_b}",
                     headers={"Cookie": self.owner})
        resp = conn.getresponse()
        data = resp.read()
        conn.close()
        self.assertEqual(resp.status, 200)
        self.assertTrue(data.startswith(b"\x89PNG"))
        code, _ = http_get(f"/pembayaran/bukti/{self.__class__.ref_b}",
                           cookie=self.klien)
        self.assertEqual(code, 403)
        code, _ = http_get(f"/pembayaran/bukti/{self.__class__.ref_b}")
        self.assertEqual(code, 403)

    def test_09_tolak_pengajuan(self):
        code, body, _ = http_post_multipart(
            "/lisensi",
            {"aksi": "konfirmasi_bayar", "tier": "C",
             "kontak": "tolak@uji.co", "pesan": "akan ditolak"},
            {"bukti": ("b.pdf", "application/pdf", b"%PDF-1.4 x")})
        m = re.search(r"PB-\d{8}-[A-Z2-9]{4}", body)
        self.assertIsNotNone(m)
        ref = m.group(0)
        code, body, _ = http_post("/api/pembayaran/tolak",
                                  {"ref": ref, "alasan": "bukti tidak jelas"},
                                  cookie=self.owner)
        self.assertEqual(code, 200)
        self.assertIn("ditolak", body)
        rec = bayar_mod.ambil_pengajuan(ref)
        self.assertEqual(rec["status"], "ditolak")
        code, body, _ = http_post("/api/pembayaran/verifikasi",
                                  {"ref": ref}, cookie=self.owner)
        self.assertEqual(code, 200)
        self.assertIn("sudah diputuskan", body)

    def test_10_kode_yang_diterbitkan_mengaktifkan_studio(self):
        # Tempel kode dari test_06 -> redirect dashboard, aktivasi hilang.
        code, body, headers = http_post("/lisensi",
                                        {"kode": self.__class__.kode_b})
        self.assertEqual(code, 303)
        self.assertEqual(headers.get("Location"), "/")
        code, body = http_get("/")
        self.assertEqual(code, 200)
        self.assertNotIn("Aktivasi Lisensi", body)

    def test_11_notifikasi_wa_otomatis_terkirim(self):
        # R42b: submit -> stub WAHA menerima tepat 1 teks + 1 gambar,
        # pengajuan tersimpan dengan notif_wa "terkirim", halaman sukses
        # TIDAK menampilkan tautan wa.me cadangan.
        _WahaStub.panggilan.clear()
        _WahaStub.gagal = False
        code, body, _ = http_post_multipart(
            "/lisensi",
            {"aksi": "konfirmasi_bayar", "tier": "B",
             "kontak": "08000000123", "pesan": "pesan uji wa"},
            {"bukti": ("bukti.png", "image/png", PNG_1X1)})
        self.assertEqual(code, 200)
        self.assertIn("Konfirmasi pembayaran tercatat", body)
        m = re.search(r"PB-\d{8}-[A-Z2-9]{4}", body)
        self.assertIsNotNone(m)
        ref = m.group(0)
        teks = [b for p, b in _WahaStub.panggilan
                if p == "/api/sendText"]
        self.assertEqual(len(teks), 1)
        self.assertEqual(teks[0].get("chatId"), "6285743232808@c.us")
        self.assertEqual(teks[0].get("session"), "crm-pilot")
        for potong in ("Business", "Rp1.000.000", ref, "628000000123"):
            self.assertIn(potong, teks[0].get("text", ""))
        gambar = [b for p, b in _WahaStub.panggilan
                  if p == "/api/sendImage"]
        self.assertEqual(len(gambar), 1)
        self.assertEqual(gambar[0].get("chatId"), "6285743232808@c.us")
        self.assertEqual(gambar[0].get("file", {}).get("mimetype"),
                         "image/png")
        import base64
        self.assertEqual(base64.b64decode(
            gambar[0]["file"]["data"]), PNG_1X1)
        self.assertIn(ref, gambar[0].get("caption", ""))
        self.assertNotIn("wa.me/", body)
        rec = bayar_mod.ambil_pengajuan(ref)
        self.assertEqual(rec["status"], "menunggu")
        self.assertEqual(rec["notif_wa"], "terkirim")

    def test_12_notifikasi_wa_gagal_tetap_tersimpan(self):
        # R42b: stub WAHA 500 -> pengajuan TETAP tersimpan, halaman
        # sukses menampilkan pemberitahuan jujur + tautan cadangan,
        # dashboard menandai "Notifikasi WA gagal".
        _WahaStub.panggilan.clear()
        _WahaStub.gagal = True
        try:
            code, body, _ = http_post_multipart(
                "/lisensi",
                {"aksi": "konfirmasi_bayar", "tier": "C",
                 "kontak": "gagal@uji.co", "pesan": "pesan uji gagal"},
                {"bukti": ("b.pdf", "application/pdf", b"%PDF-1.4 x")})
        finally:
            _WahaStub.gagal = False
        self.assertEqual(code, 200)
        self.assertIn("Konfirmasi pembayaran tercatat", body)
        self.assertIn("gagal terkirim", body)
        self.assertIn("wa.me/6285743232808", body)
        m = re.search(r"PB-\d{8}-[A-Z2-9]{4}", body)
        self.assertIsNotNone(m)
        ref = m.group(0)
        rec = bayar_mod.ambil_pengajuan(ref)
        self.assertEqual(rec["status"], "menunggu")
        self.assertEqual(rec["notif_wa"], "gagal")
        code, body = http_get("/pembayaran", cookie=self.owner)
        self.assertEqual(code, 200)
        self.assertIn("Notifikasi WA gagal", body)


if __name__ == "__main__":
    unittest.main(verbosity=2)
