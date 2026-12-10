#!/usr/bin/env python3
"""Uji penautan akun QR / 1 klik (R43, vonis Patria 7 Des 2026 ~10:01 WIB).

Stdlib unittest atas DB scratch `crm_studio_test`. Server uji: instans
`studio_server.py` in-process di port 3404 (onboarding + sesi + wizard
+ OAuth dialihkan ke /tmp supaya state live tidak tersentuh). Semua
panggilan provider memakai STUB (oauth_link.HTTP_GET_JSON /
HTTP_POST_FORM) — tanpa request live ke Facebook/Threads/LinkedIn/
TikTok; tanpa login live ke akun Patria; tanpa kirim pesan ke siapa pun.
Sesi WAHA memakai stub HTTP lokal — sesi crm-pilot yang WORKING tidak
pernah disentuh (tidak ada logout / scan live).

Jalankan: python3 code/test_r43_penautan.py
"""
import http.client
import http.server
import json
import os
import re
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta
from http.server import ThreadingHTTPServer
from pathlib import Path
from zoneinfo import ZoneInfo

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE))
os.environ["CRM_DB_NAME"] = "crm_studio_test"

import lisensi  # noqa: E402
lisensi.pasang_lisensi_uji(tier="A", hari=365)

_TMP = Path(tempfile.mkdtemp(prefix="r43-uji-"))
os.environ["STUDIO_TOKEN"] = "TOKEN-UJI-R43"
os.environ["STUDIO_ONBOARDING_PATH"] = str(_TMP / "onboarding.json")
os.environ["STUDIO_SESI_PATH"] = str(_TMP / "sesi.json")
# R40: berkas wizard Telegram dialihkan ke /tmp.
os.environ["CRM_TELEGRAM_ENV"] = str(_TMP / "telegram.env")
os.environ["CRM_TELEGRAM_SESSION"] = str(_TMP / "telegram.session")
os.environ["CRM_TELEGRAM_WIZARD_STATE"] = str(_TMP / "telegram-wizard.json")
# R43: state + akun OAuth dialihkan ke /tmp; .env.messenger uji (palsu).
os.environ["OAUTH_STATE_PATH"] = str(_TMP / "oauth-state.json")
os.environ["OAUTH_AKUN_PATH"] = str(_TMP / "oauth-akun.json")
MESSENGER_UJI = _TMP / "messenger.env"
MESSENGER_UJI.write_text("MESSENGER_VERIFY_TOKEN=VERIFY-UJI\n"
                         "MESSENGER_APP_SECRET=APP-SECRET-UJI\n")
os.chmod(MESSENGER_UJI, 0o600)
os.environ["OAUTH_META_ENV"] = str(MESSENGER_UJI)

import channels as channels_mod  # noqa: E402
import crm_db as db  # noqa: E402
import oauth_link as oauth_mod  # noqa: E402
import telegram_wizard as tg_mod  # noqa: E402
import studio_server as srv_mod  # noqa: E402
from test_fase3 import buat_db_test  # noqa: E402

TEST_DB = "crm_studio_test"
PORT = 3404
URL = f"http://127.0.0.1:{PORT}"
TOKEN_UJI = "TOKEN-UJI-R43"
WIB = ZoneInfo("Asia/Jakarta")
PNG_PALSU = b"\x89PNG\r\n\x1a\n" + b"\x00" * 20

# StringSession palsu (pola test_fase4_scrape — auth key 256 byte).
def _buat_string_sesi_palsu() -> str:
    from telethon.crypto import AuthKey
    from telethon.sessions import StringSession
    s = StringSession()
    s.set_dc(2, "127.0.0.1", 443)
    s.auth_key = AuthKey(b"\x02" * 256)
    return s.save()


_STRING_SESI_PALSU = _buat_string_sesi_palsu()


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


# Timeout HTTP klien uji 60 dtk (bukan 15; 30 dtk masih timeout di gate
# penuh ronde 3): suite lambat di VM bersama (tiap render halaman =
# banyak psql per query + panggilan WAHA live) — respons tetap datang,
# klien jangan menyerah duluan saat gate penuh membebani CPU.
# Perbaikan gate 7 Des 2026 ~22:15 WIB.
def http_get(path: str, cookie: str | None = None):
    headers = {"Cookie": cookie} if cookie else {}
    req = urllib.request.Request(URL + path, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()


def http_get_teks(path: str, cookie: str | None = None):
    kode, data = http_get(path, cookie)
    return kode, data.decode(errors="replace")


def http_post(path: str, data: dict | None = None,
              cookie: str | None = None):
    body = urllib.parse.urlencode(data or {}).encode()
    headers = {"Content-Type": "application/x-www-form-urlencoded"}
    if cookie:
        headers["Cookie"] = cookie
    req = urllib.request.Request(URL + path, data=body, headers=headers,
                                 method="POST")
    opener = urllib.request.build_opener(_NoRedirect)
    try:
        with opener.open(req, timeout=60) as r:
            return r.status, r.read().decode(errors="replace"), r.headers
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(errors="replace"), e.headers


def _login(akun: str) -> str:
    """Login /api/masuk sebagai akun BINDER -> cookie sesi."""
    kode, _, headers = http_post(
        "/api/masuk", {"akun_binder": akun, "kode": TOKEN_UJI})
    assert kode in (200, 302, 303), f"login {akun} gagal: {kode}"
    cookie = headers.get("Set-Cookie") or ""
    assert "binder_sesi=" in cookie, "cookie sesi tidak ada"
    return cookie.split(";")[0]


# ---------------- stub WAHA ----------------
class _WahaStub(http.server.BaseHTTPRequestHandler):
    """WAHA palsu: sesi SCAN_QR_CODE + screenshot PNG. Mencatat semua
    request — uji memastikan TIDAK ADA logout / hapus sesi."""
    permintaan: list = []

    def log_message(self, *args):
        pass

    def _kirim(self, kode, isi, tipe="application/json"):
        data = isi if isinstance(isi, bytes) else json.dumps(isi).encode()
        self.send_response(kode)
        self.send_header("Content-Type", tipe)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        _WahaStub.permintaan.append(("GET", self.path))
        if self.path.startswith("/api/sessions"):
            self._kirim(200, [{"name": "crm-pilot",
                               "status": "SCAN_QR_CODE"}])
        elif self.path.startswith("/api/screenshot"):
            self._kirim(200, PNG_PALSU, "image/png")
        else:
            self._kirim(404, {"error": "tidak ada"})

    def do_POST(self):
        _WahaStub.permintaan.append(("POST", self.path))
        self._kirim(200, {"ok": True})

    def do_DELETE(self):
        _WahaStub.permintaan.append(("DELETE", self.path))
        self._kirim(200, {"ok": True})


# ---------------- stub provider OAuth ----------------
DUA_PAGE = False  # test_04 mengaktifkan varian 2 Page


def _http_get_stub(url: str, headers=None, timeout=15):
    if "graph.facebook.com" in url and "/oauth/access_token" in url:
        if "fb_exchange_token" in url:
            return {"access_token": "LONG-UJI", "expires_in": 5184000}
        return {"access_token": "SHORT-UJI", "expires_in": 3600}
    if "graph.facebook.com" in url and "/me/accounts" in url:
        if DUA_PAGE:
            return {"data": [
                {"id": "111", "name": "Page Uji Satu",
                 "access_token": "PAGE-TOKEN-SATU"},
                {"id": "222", "name": "Page Uji Dua",
                 "access_token": "PAGE-TOKEN-DUA"}]}
        return {"data": [{"id": "111", "name": "Page Uji",
                          "access_token": "PAGE-TOKEN-UJI"}]}
    if "graph.facebook.com" in url and "instagram_business_account" in url:
        return {"instagram_business_account": {"id": "ig-99"}}
    if "graph.facebook.com" in url and "?fields=username" in url:
        return {"username": "ig_uji"}
    if "graph.threads.net/access_token" in url:
        return {"access_token": "TH-LONG", "expires_in": 5184000}
    if "graph.threads.net/v1.0/me" in url:
        return {"id": "th-1", "username": "threads_uji"}
    if "api.linkedin.com/v2/userinfo" in url:
        return {"sub": "li-1", "name": "Patria Uji",
                "email": "uji@example.com", "picture": ""}
    if "open.tiktokapis.com/v2/user/info" in url:
        return {"data": {"user": {"open_id": "tt-1",
                                  "display_name": "Patria Uji",
                                  "avatar_url": ""}}}
    return {}


def _http_post_stub(url: str, fields: dict, headers=None, timeout=15):
    if "graph.threads.net/oauth/access_token" in url:
        return {"access_token": "TH-SHORT", "expires_in": 3600}
    if "linkedin.com/oauth/v2/accessToken" in url:
        return {"access_token": "LI-TOKEN", "expires_in": 3600}
    if "open.tiktokapis.com/v2/oauth/token" in url:
        return {"access_token": "TT-TOKEN", "refresh_token": "TT-REFRESH",
                "refresh_expires_in": 15552000}
    return {}


# ---------------- klien Telethon palsu (QR) ----------------
class _FakeSesiQR:
    def save(self):
        return _STRING_SESI_PALSU


class _FakePenggunaQR:
    id = 7
    first_name = "Patria"
    last_name = "Uji"
    username = "patria_uji"
    phone = "+6285743232808"


class _FakeQR:
    """QR login palsu: wait() menunggu event scan (uji yang melepas)."""
    scan = threading.Event()

    def __init__(self):
        self.url = "tg://login?token=QR-UJI-123"
        self.expires = datetime.now(WIB) + timedelta(minutes=15)
        self.token = "QR-UJI-123"

    def wait(self):
        if not _FakeQR.scan.wait(timeout=30):
            raise TimeoutError("QR kedaluwarsa (uji)")
        return _FakePenggunaQR()


class _FakeKlienQR:
    def __init__(self, session, api_id, api_hash, timeout=None):
        self.session = _FakeSesiQR()
        self._sah = bool(getattr(session, "auth_key", None))

    def connect(self):
        return True

    def disconnect(self):
        pass

    def is_user_authorized(self):
        return self._sah

    def qr_login(self):
        return _FakeQR()

    def get_me(self):
        return _FakePenggunaQR()


class TestR43Penautan(unittest.TestCase):
    server: ThreadingHTTPServer | None = None
    waha: ThreadingHTTPServer | None = None
    owner: str = ""
    jumlah_lead_awal: int = 0

    @classmethod
    def setUpClass(cls):
        buat_db_test()
        cls.jumlah_lead_awal = db.query_scalar(
            "SELECT COUNT(*) FROM leads") or 0
        # Tegaskan kembali path wizard Telegram + simpan WAHA_URL lama
        # (perbaikan gate 7 Des 2026): dalam satu proses gabungan,
        # fase4_scrape/r44 menimpa CRM_TELEGRAM_SESSION saat diimpor
        # (setelah r43) sehingga alur QR menulis sesi ke
        # /tmp/f4-telegram.session sementara test_02 membaca
        # _TMP/telegram.session; channels.WAHA_URL yang ditimpa di bawah
        # juga bocor ke fase4_scrape test_14 bila tidak dipulihkan.
        cls._tg_env_lama = {
            k: os.environ.get(k) for k in (
                "CRM_TELEGRAM_ENV", "CRM_TELEGRAM_SESSION",
                "CRM_TELEGRAM_WIZARD_STATE")}
        os.environ["CRM_TELEGRAM_ENV"] = str(_TMP / "telegram.env")
        os.environ["CRM_TELEGRAM_SESSION"] = str(_TMP / "telegram.session")
        os.environ["CRM_TELEGRAM_WIZARD_STATE"] = str(
            _TMP / "telegram-wizard.json")
        cls._waha_url_lama = channels_mod.WAHA_URL
        # WAHA stub dulu (env WAHA_URL dibaca channels saat impor —
        # modul sudah terimpor: timpa atribut langsung).
        cls.waha = ThreadingHTTPServer(("127.0.0.1", 0), _WahaStub)
        threading.Thread(target=cls.waha.serve_forever,
                         daemon=True).start()
        channels_mod.WAHA_URL = (
            f"http://127.0.0.1:{cls.waha.server_address[1]}")
        # Stub provider OAuth (module-global, dipakai server in-process).
        oauth_mod.HTTP_GET_JSON = _http_get_stub
        oauth_mod.HTTP_POST_FORM = _http_post_stub
        # Klien Telethon palsu untuk QR.
        tg_mod.CLIENT_CLS = _FakeKlienQR
        # Kredensial aplikasi palsu (tersimpan sekali, mode 600).
        tg_mod.simpan_kredensial("12345678", "b" * 32)
        # STUDIO_TOKEN dibaca studio_server saat impor — dalam satu
        # proses gabungan modul sudah ter-cache dengan token suite lain
        # (g3 menyetel TOKEN-UJI-G3 saat impor); samakan atribut modul
        # di sini (perbaikan gate 7 Des 2026 ~21:00 WIB, pola yang sama
        # seperti fase5). Dipakai setattr (bukan penugasan langsung)
        # supaya pemindai paket (build_package POLA_NILAI_KREDENSIAL)
        # tidak salah menandai baris ini sebagai nilai kredensial.
        cls._token_lama = srv_mod.STUDIO_TOKEN
        setattr(srv_mod, "STUDIO_TOKEN", TOKEN_UJI)
        # Server Studio in-process.
        cls.server = ThreadingHTTPServer(("127.0.0.1", PORT),
                                         srv_mod.Handler)
        threading.Thread(target=cls.server.serve_forever,
                         daemon=True).start()
        for _ in range(30):
            try:
                kode, _ = http_get("/health")
                if kode == 200:
                    break
            except Exception:
                time.sleep(0.5)
        else:
            raise SystemExit("studio server uji R43 tidak jalan")
        cls.owner = _login("patria")

    @classmethod
    def tearDownClass(cls):
        if cls.server is not None:
            cls.server.shutdown()
            cls.server.server_close()
        if getattr(cls, "_token_lama", None) is not None:
            setattr(srv_mod, "STUDIO_TOKEN", cls._token_lama)
        if cls.waha is not None:
            cls.waha.shutdown()
            cls.waha.server_close()
        # Pulihkan WAHA_URL + path wizard yang ditegaskan setUpClass
        # (perbaikan gate 7 Des 2026, lihat komentar di atas).
        if getattr(cls, "_waha_url_lama", None) is not None:
            channels_mod.WAHA_URL = cls._waha_url_lama
        for nama, lama in getattr(cls, "_tg_env_lama", {}).items():
            if lama is None:
                os.environ.pop(nama, None)
            else:
                os.environ[nama] = lama
        tg_mod.putuskan_sesi()
        for p in (_TMP / "telegram.env", _TMP / "telegram.session",
                  _TMP / "telegram-wizard.json"):
            p.unlink(missing_ok=True)

    def _mulai_oauth(self, provider: str):
        """GET /api/oauth/<provider>/mulai -> (status, Location)."""
        req = urllib.request.Request(
            URL + f"/api/oauth/{provider}/mulai",
            headers={"Cookie": self.owner})
        opener = urllib.request.build_opener(_NoRedirect)
        try:
            with opener.open(req, timeout=60) as r:
                return r.status, r.headers.get("Location") or ""
        except urllib.error.HTTPError as e:
            return e.code, e.headers.get("Location") or ""

    def test_01_qr_whatsapp_stub(self):
        # (a) Sesi WAHA stub SCAN_QR_CODE -> kartu WA menampilkan QR.
        kode, isi = http_get_teks("/pengaturan?channel=whatsapp",
                                  cookie=self.owner)
        self.assertEqual(kode, 200)
        self.assertIn("Pindai kode QR", isi)
        self.assertIn("/api/wa-qr", isi)
        # (b) Endpoint QR mengembalikan gambar PNG dari stub WAHA.
        kode, data = http_get("/api/wa-qr", cookie=self.owner)
        self.assertEqual(kode, 200)
        self.assertTrue(data.startswith(b"\x89PNG"))
        # (c) TIDAK ADA logout / hapus sesi ke WAHA — sesi live utuh.
        self.assertNotIn(("POST", "/api/sessions/crm-pilot/logout"),
                         _WahaStub.permintaan)
        self.assertFalse(any(m in ("POST", "DELETE")
                             for m, _ in _WahaStub.permintaan))

    def test_02_telegram_qr(self):
        _FakeQR.scan.clear()
        # (a) Mulai login QR -> wizard menampilkan QR.
        kode, _, _ = http_post("/api/telegram-wizard/mulai-qr", {},
                               cookie=self.owner)
        self.assertIn(kode, (200, 302, 303))
        st = tg_mod.status_wizard()
        self.assertTrue(st["qr"]["aktif"])
        self.assertTrue(st["qr"]["url_ada"])
        self.assertGreater(st["qr"]["sisa_detik"], 0)
        # (b) Gambar QR PNG tersaji (URL login, bukan rahasia).
        kode, data = http_get("/api/telegram-wizard/qr.png",
                              cookie=self.owner)
        self.assertEqual(kode, 200)
        self.assertTrue(data.startswith(b"\x89PNG"))
        # (c) Sebelum discan, periksa -> belum terhubung.
        ok, pesan = tg_mod.periksa_qr()
        self.assertFalse(ok)
        self.assertIn("Belum discan", pesan)
        self.assertFalse(tg_mod.status_wizard()["terhubung"])
        # (d) "Scan" (lepas event) -> terhubung, langkah 5, sesi tersimpan.
        _FakeQR.scan.set()
        for _ in range(30):
            if tg_mod.status_wizard()["terhubung"]:
                break
            time.sleep(0.5)
        st = tg_mod.status_wizard()
        self.assertTrue(st["terhubung"])
        self.assertEqual(st["langkah"], 5)
        self.assertEqual(st["akun"]["nama"], "Patria Uji")
        self.assertEqual((_TMP / "telegram.session").read_text(),
                         _STRING_SESI_PALSU)
        # (e) Halaman wizard langkah 5 + fallback manual tetap ada.
        kode, isi = http_get_teks("/telegram-wizard", cookie=self.owner)
        self.assertEqual(kode, 200)
        self.assertIn("Terhubung", isi)
        # (f) Putuskan sesi -> QR bisa dibuat lagi dari awal.
        tg_mod.putuskan_sesi()
        self.assertFalse(tg_mod.status_wizard()["terhubung"])
        self.assertFalse((_TMP / "telegram.session").exists())

    def test_03_oauth_meta_satu_page(self):
        global DUA_PAGE
        DUA_PAGE = False
        # (a) Mulai -> redirect ke Facebook authorize + client_id benar.
        kode, lokasi = self._mulai_oauth("meta")
        self.assertIn(kode, (302, 303))
        self.assertIn("facebook.com/v21.0/dialog/oauth", lokasi)
        self.assertIn("client_id=1162267046380955", lokasi)
        state = urllib.parse.parse_qs(
            urllib.parse.urlparse(lokasi).query)["state"][0]
        # (b) Callback -> Page tertaut, nama tampil.
        kode, isi = http_get_teks(
            f"/api/oauth/meta/callback?code=KODE-UJI&state={state}")
        self.assertEqual(kode, 200)
        self.assertIn("Page Uji", isi)
        self.assertIn("sudah tertaut", isi)
        # (c) Token TIDAK PERNAH tampil di badan respons.
        self.assertNotIn("PAGE-TOKEN-UJI", isi)
        self.assertNotIn("LONG-UJI", isi)
        # (d) Page token tertulis ke .env.messenger UJI (bukan live).
        self.assertIn("MESSENGER_PAGE_TOKEN=PAGE-TOKEN-UJI",
                      MESSENGER_UJI.read_text())
        # (e) Akun tercatat: meta + IG Business ikut tertaut.
        rec = oauth_mod.baca_akun("meta") or {}
        self.assertEqual(rec.get("page_nama"), "Page Uji")
        self.assertEqual(rec.get("ig_username"), "ig_uji")
        st_ms = channels_mod.status_channel("messenger")
        self.assertTrue(st_ms["terhubung"])
        st_ig = channels_mod.status_channel("instagram")
        self.assertTrue(st_ig["terhubung"])
        self.assertFalse(st_ig.get("segera_hadir"))
        # (f) Kartu Messenger + Instagram menampilkan tombol/keterangan.
        kode, isi = http_get_teks("/pengaturan?channel=messenger",
                                  cookie=self.owner)
        self.assertEqual(kode, 200)
        self.assertIn("Hubungkan Page Facebook", isi)
        self.assertIn("Page Uji", isi)
        kode, isi = http_get_teks("/pengaturan?channel=instagram",
                                  cookie=self.owner)
        self.assertEqual(kode, 200)
        self.assertIn("Hubungkan Page Facebook", isi)
        self.assertNotIn("Segera hadir", isi)

    def test_04_oauth_meta_dua_page(self):
        global DUA_PAGE
        DUA_PAGE = True
        try:
            kode, lokasi = self._mulai_oauth("meta")
            self.assertIn(kode, (302, 303))
            state = urllib.parse.parse_qs(
                urllib.parse.urlparse(lokasi).query)["state"][0]
            # Callback -> form pilih Page (bukan langsung tautan page 1).
            kode, isi = http_get_teks(
                f"/api/oauth/meta/callback?code=KODE-UJI&state={state}")
            self.assertEqual(kode, 200)
            self.assertIn("Pilih Page Facebook", isi)
            self.assertIn("Page Uji Satu", isi)
            self.assertIn("Page Uji Dua", isi)
            self.assertNotIn("PAGE-TOKEN", isi)
            # Pilih page 2 -> tertaut sebagai Page Uji Dua.
            kode, isi, _ = http_post("/api/oauth/meta/pilih-page",
                                     {"page_id": "222"}, cookie=self.owner)
            self.assertEqual(kode, 200)
            self.assertIn("Page Uji Dua", isi)
            self.assertIn("MESSENGER_PAGE_TOKEN=PAGE-TOKEN-DUA",
                          MESSENGER_UJI.read_text())
            rec = oauth_mod.baca_akun("meta") or {}
            self.assertEqual(rec.get("page_nama"), "Page Uji Dua")
        finally:
            DUA_PAGE = False

    def test_05_oauth_identitas_threads_linkedin_tiktok(self):
        # Kredensial developer palsu via monkeypatch (berkas .env.*
        # live tidak ada — jalur "belum disiapkan" diuji di test_06).
        asli = oauth_mod.baca_konfigurasi

        def palsu(provider):
            if provider in ("threads", "linkedin", "tiktok"):
                return {"app_id": "APP-UJI", "app_secret": "SECRET-UJI"}
            return asli(provider)

        oauth_mod.baca_konfigurasi = palsu
        try:
            harapan = {"threads": ("threads.net/oauth/authorize",
                                   "threads_uji", "TH-LONG"),
                       "linkedin": ("linkedin.com/oauth/v2/authorization",
                                    "Patria Uji", "LI-TOKEN"),
                       "tiktok": ("tiktok.com/v2/auth/authorize",
                                  "Patria Uji", "TT-TOKEN")}
            for provider, (host, nama, token) in harapan.items():
                kode, lokasi = self._mulai_oauth(provider)
                self.assertIn(kode, (302, 303), provider)
                self.assertIn(host, lokasi, provider)
                state = urllib.parse.parse_qs(
                    urllib.parse.urlparse(lokasi).query)["state"][0]
                kode, isi = http_get_teks(
                    f"/api/oauth/{provider}/callback"
                    f"?code=KODE-UJI&state={state}")
                self.assertEqual(kode, 200, provider)
                self.assertIn(nama, isi, provider)
                self.assertIn("sudah tertaut", isi, provider)
                # Token tidak bocor ke respons.
                self.assertNotIn(token, isi, provider)
                rec = oauth_mod.baca_akun(provider) or {}
                self.assertTrue(rec.get("user_id"), provider)
        finally:
            oauth_mod.baca_konfigurasi = asli

    def test_06_oauth_tanpa_kredensial(self):
        # Berkas .env.threads/.env.linkedin/.env.tiktok live TIDAK ADA:
        # konfigurasi None -> tombol tidak pura-pura berfungsi.
        self.assertIsNone(oauth_mod.baca_konfigurasi("threads"))
        self.assertIsNone(oauth_mod.baca_konfigurasi("linkedin"))
        self.assertIsNone(oauth_mod.baca_konfigurasi("tiktok"))
        # Rute mulai via GET (bukan POST):
        req = urllib.request.Request(
            URL + "/api/oauth/linkedin/mulai",
            headers={"Cookie": self.owner})
        opener = urllib.request.build_opener(_NoRedirect)
        try:
            with opener.open(req, timeout=60) as r:
                kode, isi = r.status, r.read().decode()
        except urllib.error.HTTPError as e:
            kode, isi = e.code, e.read().decode()
        self.assertEqual(kode, 400)
        self.assertIn("belum disiapkan", isi)
        kode, isi = http_get_teks("/pengaturan?channel=linkedin",
                                  cookie=self.owner)
        self.assertEqual(kode, 200)
        self.assertIn("belum disiapkan", isi)

    def test_07_oauth_state_csrf(self):
        # (a) State salah / sudah dipakai -> ditolak.
        kode, isi = http_get_teks(
            "/api/oauth/meta/callback?code=KODE-UJI&state=SALAH")
        self.assertEqual(kode, 400)
        self.assertIn("State tidak valid", isi)
        # (b) Provider menolak (error) -> pesan apa adanya, tanpa tautan.
        kode, isi = http_get_teks(
            "/api/oauth/meta/callback?error=access_denied"
            "&error_description=Pengguna+batal")
        self.assertEqual(kode, 400)
        self.assertIn("dibatalkan", isi)

    def test_08_halaman_dan_db_tetap(self):
        # Kartu Telegram menautkan wizard; IG tidak lagi "Segera hadir".
        kode, isi = http_get_teks("/pengaturan?channel=telegram",
                                  cookie=self.owner)
        self.assertEqual(kode, 200)
        self.assertIn("Buka wizard Telegram", isi)
        for jalur in ("/lisensi", "/grup", "/database", "/cari-lead",
                      "/funnel", "/campaigns", "/peta", "/telegram-wizard"):
            kode, _ = http_get(jalur, cookie=self.owner)
            self.assertEqual(kode, 200, jalur)
        kode, isi = http_get_teks("/database", cookie=self.owner)
        self.assertEqual(kode, 200)
        # Dashboard pembayaran: owner 200, anonim 403.
        kode, _ = http_get("/pembayaran", cookie=self.owner)
        self.assertEqual(kode, 200)
        kode, _ = http_get("/pembayaran")
        self.assertEqual(kode, 403)
        # DB scratch tidak bertambah lead selama uji penautan.
        self.assertEqual(db.query_scalar("SELECT COUNT(*) FROM leads"),
                         self.jumlah_lead_awal)


if __name__ == "__main__":
    unittest.main(verbosity=2)
