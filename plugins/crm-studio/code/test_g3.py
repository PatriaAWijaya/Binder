#!/usr/bin/env python3
"""Uji Fase 3 (G3) CRM Studio — stdlib unittest atas DB scratch `crm_studio_test`.

Mencakup 5 butir G3: kartu channel + status nyata, multi-akun 6 channel +
rotasi + caps per akun, registri akun bersama, onboarding 3 langkah, login
akun BINDER (R15) di atas kontrak auth test_fase5.py (test_14–18).
Server uji: instans `studio_server.py` di port 3399 (STUDIO_TOKEN uji;
onboarding + sesi diarahkan ke /tmp supaya state live tidak tersentuh).
Jalankan: python3 code/test_g3.py
"""
import http.client
import json
import os
import re
import subprocess
import sys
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
# R19: gerbang lisensi (MCP/Studio) + cap tier butuh lisensi aktif —
# uji memakai lisensi sementara tier A (kunci throwaway, bukan produksi).
lisensi.pasang_lisensi_uji(tier="A", hari=365)
os.environ["STUDIO_TOKEN"] = "TOKEN-UJI-G3"
os.environ["STUDIO_ONBOARDING_PATH"] = "/tmp/g3-onboarding.json"
os.environ["STUDIO_SESI_PATH"] = "/tmp/g3-sesi.json"

import campaign_runner as runner_mod  # noqa: E402
import caps as caps_mod  # noqa: E402
import channels  # noqa: E402
import crm_db as db  # noqa: E402
import inbox as inbox_mod  # noqa: E402
import studio_server as studio_server_mod  # noqa: E402
import webhook_server as webhook_mod  # noqa: E402
from test_fase3 import buat_db_test  # noqa: E402

TEST_DB = "crm_studio_test"
PORT = 3399
URL = f"http://127.0.0.1:{PORT}"
TOKEN_UJI = "TOKEN-UJI-G3"
ONB_UJI = Path("/tmp/g3-onboarding.json")
SESI_UJI = Path("/tmp/g3-sesi.json")


# Timeout HTTP klien uji 60 dtk (bukan 15; 30 dtk masih timeout di gate penuh ronde 3): suite lambat di VM bersama
# (tiap render halaman = banyak psql per query + panggilan WAHA live) —
# respons tetap datang, klien jangan menyerah duluan saat gate penuh
# membebani CPU. Perbaikan gate 7 Des 2026 ~21:00 WIB.
def http_get(path: str, headers: dict | None = None):
    req = urllib.request.Request(URL + path, headers=headers or {})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.status, r.read().decode()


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


def seed() -> dict:
    ids = {}

    def buat_lead(nama, tel, tg=None, skor=70):
        lid = db.insert_returning_id(
            "INSERT INTO leads (nama, telepon, telegram_chat_id, kota, kategori, "
            "rating, jumlah_ulasan, sumber, mode, skor) VALUES (%s, %s, %s, "
            "'Surabaya', 'restoran', 4.8, 500, 'maps', 'keyword', %d) RETURNING id"
            % (db.esc(nama), db.esc(tel), db.esc(tg), skor))
        ids[nama] = lid
        db.exec_sql("INSERT INTO lead_stages (lead_id, kategori) VALUES (%s, 'cold')"
                    % db.esc(lid))
        return lid

    for i in range(1, 11):
        buat_lead(f"Resto G3 {i}", f"6280000006{i:02d}")
    buat_lead("TG G3 Satu", "628000000620", tg="221601")
    seg = db.insert_returning_id(
        "INSERT INTO segments (nama, aturan) VALUES ('Segmen Uji G3', '{}') "
        "RETURNING id")
    ids["segmen"] = seg
    for i in range(1, 11):
        db.exec_sql("INSERT INTO lead_segments (lead_id, segment_id) VALUES (%s, %s)"
                    % (db.esc(ids[f"Resto G3 {i}"]), db.esc(seg)))
    camp = db.insert_returning_id(
        "INSERT INTO campaigns (nama, segment_id, channel, channels, aturan, status) "
        "VALUES ('Kampanye Uji G3 Dry', %s, 'whatsapp', ARRAY['whatsapp'], "
        "'{\"batas_harian\": 20}', 'draft') RETURNING id" % db.esc(seg))
    ids["campaign_dry"] = camp
    camp_rot = db.insert_returning_id(
        "INSERT INTO campaigns (nama, segment_id, channel, channels, aturan, status, rotasi_akun) "
        "VALUES ('Kampanye Uji G3 Rotasi', %s, 'whatsapp', ARRAY['whatsapp'], "
        "'{\"batas_harian\": 20}', 'draft', TRUE) RETURNING id" % db.esc(seg))
    ids["campaign_rotasi"] = camp_rot
    # Dua akun WhatsApp uji (mulai 2026-10-01 -> hari ke-60+, cap 100).
    # Akun A dijadikan default WA (menggantikan akun seed WA di DB uji).
    # DB uji: akun seed WA (nama tampil 'Suci Insan Mandiri') di-nonaktifkan
    # rotasinya (cap 0) supaya distribusi A/B terukur — di DB live akun
    # itu tetap aktif. (Nomor seed TIDAK ditulis literal di berkas uji ini
    # — paket marketplace menolak nomor telepon nyata, test_fase5 test_07.)
    db.exec_sql("UPDATE akun_operator SET cap_maks = 0 "
                "WHERE nama_tampilan = 'Suci Insan Mandiri'")
    a = channels.tautkan_akun("whatsapp", "628000000701", "Akun Uji A",
                             status="aktif", mulai="2026-10-01")
    b = channels.tautkan_akun("whatsapp", "628000000702", "Akun Uji B",
                             status="aktif", mulai="2026-10-01")
    channels.jadikan_default(a["id"])
    ids["akun_a"] = a["id"]
    ids["akun_b"] = b["id"]
    # Akun C: cap kecil, untuk uji akun cap dilewati.
    c = channels.tautkan_akun("whatsapp", "628000000703", "Akun Uji C",
                             status="aktif", mulai="2026-10-01", cap_maks=5)
    ids["akun_c"] = c["id"]
    return ids


IDS = {}


class TestG3(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        buat_db_test()
        global IDS
        IDS = seed()
        # R39d: cache daftar grup WA dialihkan ke /tmp supaya panggilan
        # live server uji tidak mengotori cache live.
        os.environ["CRM_GRUP_WA_CACHE"] = "/tmp/g3-cache-grup-wa.json"
        Path("/tmp/g3-cache-grup-wa.json").unlink(missing_ok=True)
        for p in (ONB_UJI, SESI_UJI):
            p.unlink(missing_ok=True)
        env = dict(os.environ, CRM_DB_NAME=TEST_DB, STUDIO_PORT=str(PORT),
                   STUDIO_ONBOARDING_PATH=str(ONB_UJI),
                   STUDIO_SESI_PATH=str(SESI_UJI))
        env["STUDIO_TOKEN"] = TOKEN_UJI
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
            raise SystemExit("studio server uji G3 tidak jalan")

    @classmethod
    def tearDownClass(cls):
        cls.server.terminate()
        cls.server.wait(timeout=10)
        for p in (ONB_UJI, SESI_UJI):
            p.unlink(missing_ok=True)

    # -- Butir 1: kartu channel + status nyata --
    def test_01_migrasi_006_dan_seed(self):
        rows = db.query("SELECT channel, handle, nama_tampilan, status, "
                        "default_akun FROM akun_operator ORDER BY channel")
        # Nomor seed WA TIDAK ditulis literal di berkas uji (paket menolak
        # nomor nyata) — dicek lewat nama tampilannya.
        self.assertTrue(any(r["channel"] == "whatsapp"
                            and r["nama_tampilan"] == "Suci Insan Mandiri"
                            for r in rows))
        handles = {(r["channel"], r["handle"]) for r in rows}
        self.assertIn(("telegram", "@mybinder_bot"), handles)
        self.assertIn(("messenger", "PatriaBicara"), handles)
        kolom = db.query_scalar(
            "SELECT count(*) FROM information_schema.columns WHERE "
            "table_name = 'campaigns' AND column_name = 'akun_operator_id'")
        self.assertEqual(int(kolom), 1)
        kolom = db.query_scalar(
            "SELECT count(*) FROM information_schema.columns WHERE "
            "table_name = 'messages' AND column_name = 'akun_operator_id'")
        self.assertEqual(int(kolom), 1)

    def test_02_status_channel_nyata(self):
        wa = channels.status_channel("whatsapp")
        self.assertTrue(wa["terhubung"], f"WA harus terhubung: {wa}")
        seed = db.query_one(
            "SELECT handle FROM akun_operator "
            "WHERE nama_tampilan = 'Suci Insan Mandiri'")
        self.assertIn(seed["handle"], wa["detail"])
        self.assertNotIn("hsurr", json.dumps(wa))  # tanpa token/secret
        ig = channels.status_channel("instagram")
        # R43 (vonis 7 Des 2026 ~10:01 WIB): V9 dicabut khusus penautan
        # — seed @patriabicara aktif -> terhubung; kirim DM IG tetap
        # belum dibangun (guard terpisah di kesiapan_kirim).
        self.assertTrue(ig["terhubung"])
        self.assertFalse(ig["segera_hadir"])
        self.assertIn("Terhubung", ig["tampil"])
        tg = channels.status_channel("telegram")
        self.assertIn(tg["tampil"], ("Terhubung", "Perlu diperiksa"))
        self.assertNotIn("hsurr", json.dumps(tg))
        ms = channels.status_channel("messenger")
        self.assertEqual(ms["tampil"], "Terhubung")

    # -- Butir 2: multi-akun + default + putuskan --
    def test_03_tautkan_default_putuskan(self):
        # Channel TikTok dipakai karena masih kosong (Threads sudah punya
        # akun default seed dari migrasi 008 B-5: @ini.patria).
        th = channels.tautkan_akun("tiktok", "@akunuji", "Akun Uji TikTok")
        self.assertTrue(th["default_akun"])  # akun pertama channel -> default
        th2 = channels.tautkan_akun("tiktok", "@akunuji2", "Akun Uji TikTok 2")
        self.assertFalse(th2["default_akun"])
        channels.jadikan_default(th2["id"])
        lama = channels.akun_by_id(th["id"])
        self.assertFalse(lama["default_akun"])
        baru = channels.akun_by_id(th2["id"])
        self.assertTrue(baru["default_akun"])
        channels.putuskan_akun(th["id"])
        self.assertIsNone(channels.akun_by_id(th["id"]))
        # Default satu-satunya akun channel tidak bisa diputus.
        li = channels.tautkan_akun("linkedin", "akun-li-uji", "Akun LI Uji")
        with self.assertRaises(ValueError):
            channels.putuskan_akun(li["id"])

    # -- Butir 2: caps per akun --
    def test_04_caps_per_akun(self):
        caps = caps_mod.caps_per_akun("whatsapp")
        per_handle = {c["handle"]: c for c in caps}
        a = per_handle["628000000701"]
        self.assertEqual(a["cap"], 100)
        self.assertEqual(a["terpakai"], 0)
        self.assertTrue(caps_mod.boleh_kirim_akun(IDS["akun_a"])["boleh"])
        # Akun C cap 5 -> isi 5 terkirim -> tidak boleh kirim lagi.
        for _ in range(5):
            db.exec_sql(
                "INSERT INTO messages (lead_id, arah, isi, channel, status, "
                "akun_operator_id, waktu) VALUES (%s, 'keluar', 'uji cap', "
                "'whatsapp', 'terkirim', %s, now())"
                % (db.esc(IDS["Resto G3 1"]), db.esc(IDS["akun_c"])))
        cek = caps_mod.boleh_kirim_akun(IDS["akun_c"])
        self.assertFalse(cek["boleh"])
        self.assertIn("cap akun", cek["alasan"])

    # -- Butir 2: rotasi 10 dry-run terbagi ke dua akun --
    def test_05_rotasi_10_dry_run(self):
        hasil = runner_mod.jalankan(IDS["campaign_rotasi"], dry_run=True, maks=10)
        self.assertEqual(hasil["draf"], 10)
        per_akun = hasil.get("per_akun", {})
        self.assertEqual(per_akun.get("628000000701"), 5)
        self.assertEqual(per_akun.get("628000000702"), 5)
        n_a = int(db.query_scalar(
            "SELECT count(*) FROM messages WHERE campaign_id = %s AND status='draf' "
            "AND akun_operator_id = %s"
            % (db.esc(IDS["campaign_rotasi"]), db.esc(IDS["akun_a"]))))
        n_b = int(db.query_scalar(
            "SELECT count(*) FROM messages WHERE campaign_id = %s AND status='draf' "
            "AND akun_operator_id = %s"
            % (db.esc(IDS["campaign_rotasi"]), db.esc(IDS["akun_b"]))))
        self.assertEqual((n_a, n_b), (5, 5))

    # -- Butir 2: akun yang cap dilewati otomatis --
    def test_06_akun_cap_dilewati(self):
        db.exec_sql("UPDATE akun_operator SET cap_maks = 0 WHERE id = %s"
                    % db.esc(IDS["akun_a"]))
        try:
            pilih = channels.pilih_akun("whatsapp")
            self.assertIsNotNone(pilih)
            self.assertNotEqual(pilih["id"], IDS["akun_a"])
            self.assertEqual(pilih["id"], IDS["akun_b"])
        finally:
            db.exec_sql("UPDATE akun_operator SET cap_maks = 100 WHERE id = %s"
                        % db.esc(IDS["akun_a"]))

    # -- Butir 2: campaign pindah akun dari dropdown (tanpa terminal) --
    def test_07_campaign_pindah_akun(self):
        cid = IDS["campaign_dry"]
        code, _, _ = http_post(f"/api/campaigns/{cid}/pengirim",
                               {"akun_operator_id": IDS["akun_b"]})
        self.assertEqual(code, 303)
        row = db.query_one("SELECT akun_operator_id, rotasi_akun FROM campaigns "
                           "WHERE id = %s" % db.esc(cid))
        self.assertEqual(row["akun_operator_id"], IDS["akun_b"])
        self.assertFalse(row["rotasi_akun"])
        code, body = http_get(f"/campaigns/{cid}")
        self.assertEqual(code, 200)
        self.assertIn("Pengirim", body)
        self.assertIn("Akun Uji B", body)
        self.assertIn("Rotasi otomatis", body)
        hasil = runner_mod.jalankan(cid, dry_run=True, maks=2)
        self.assertEqual(hasil["draf"], 2)
        n_b = int(db.query_scalar(
            "SELECT count(*) FROM messages WHERE campaign_id = %s AND status='draf' "
            "AND akun_operator_id = %s"
            % (db.esc(cid), db.esc(IDS["akun_b"]))))
        self.assertEqual(n_b, 2)
        # Kembalikan ke akun A.
        code, _, _ = http_post(f"/api/campaigns/{cid}/pengirim",
                               {"akun_operator_id": IDS["akun_a"]})
        self.assertEqual(code, 303)

    # -- Butir 2/3: balasan masuk tercatat dengan akun penerima --
    def test_08_balasan_tercatat_dengan_akun(self):
        hasil = webhook_mod.tangani_pesan(
            {"from": "628000000601@c.us", "body": "Tertarik, kirim katalog ya",
             "fromMe": False})
        self.assertEqual(hasil["aksi"], "diproses")
        row = db.query_one(
            "SELECT akun_operator_id FROM messages WHERE lead_id = %s "
            "AND arah = 'masuk' ORDER BY waktu DESC LIMIT 1"
            % db.esc(IDS["Resto G3 1"]))
        self.assertEqual(row["akun_operator_id"], IDS["akun_a"])
        hasil_tg = webhook_mod.tangani_telegram(
            {"message": {"text": "Boleh, kirim info",
                         "from": {"id": 221601, "is_bot": False},
                         "chat": {"id": 221601}}})
        self.assertEqual(hasil_tg["aksi"], "diproses")
        row_tg = db.query_one(
            "SELECT akun_operator_id FROM messages WHERE lead_id = %s "
            "AND arah = 'masuk' ORDER BY waktu DESC LIMIT 1"
            % db.esc(IDS["TG G3 Satu"]))
        tg_default = channels.akun_default("telegram")
        self.assertEqual(row_tg["akun_operator_id"], tg_default["id"])

    # -- Butir 2: filter inbox per akun --
    def test_09_filter_inbox_per_akun(self):
        rows_a = inbox_mod.inbox_terbaru(akun_operator_id=IDS["akun_a"])
        self.assertGreaterEqual(len(rows_a), 1)
        self.assertTrue(all(r["akun_operator_id"] == IDS["akun_a"]
                            for r in rows_a))
        rows_b = inbox_mod.inbox_terbaru(akun_operator_id=IDS["akun_b"])
        self.assertEqual(len(rows_b), 0)
        code, body = http_get(f"/inbox?akun={IDS['akun_a']}")
        self.assertEqual(code, 200)
        self.assertIn("Filter per akun", body)
        self.assertIn("Resto G3 1", body)
        code, body = http_get("/inbox")
        self.assertEqual(code, 200)
        self.assertIn("Per akun penerima", body)

    # -- Butir 1: halaman Pengaturan --
    def test_10_pengaturan_page(self):
        # Vonis 5 Des 2026: 7 channel sebagai tab bergantian — satu
        # channel tampil per waktu. Tab default = channel pertama yang
        # punya akun default (WhatsApp, Akun Uji A).
        code, body = http_get("/pengaturan")
        self.assertEqual(code, 200)
        self.assertIn("WhatsApp", body)
        self.assertIn("Terhubung", body)
        self.assertIn("Suci Insan Mandiri", body)
        self.assertIn("Caps hari ini", body)
        self.assertNotIn("Pengaturan · segera hadir", body)
        # Cap lisensi kini PER CHANNEL: total 10 akun di semua channel
        # (5 seed + 3 WA + 1 TikTok + 1 LinkedIn) TIDAK lagi memblokir
        # tambah akun — WhatsApp baru 4 dari batas Lisensi Premium (10).
        self.assertIn("Tambah akun WhatsApp", body)
        self.assertNotIn("Lisensi Premium mengizinkan 10 akun operator", body)
        # Menu tab memuat ketujuh channel.
        for label in ("WhatsApp", "Telegram", "Messenger", "DM Instagram",
                      "Threads", "LinkedIn", "TikTok"):
            self.assertIn(label, body)
        # Tab DM Instagram: R43 — tidak lagi "Segera hadir", melainkan
        # tombol OAuth 1 klik "Hubungkan Page Facebook".
        code, body = http_get("/pengaturan?channel=instagram")
        self.assertEqual(code, 200)
        self.assertIn("DM Instagram", body)
        self.assertIn("Hubungkan Page Facebook", body)
        self.assertNotIn("Segera hadir", body)
        self.assertIn("@patriabicara", body)
        # Sidebar kini menautkan Pengaturan (bukan "segera hadir").
        code, body = http_get("/")
        self.assertEqual(code, 200)
        self.assertIn("href='/pengaturan'", body)
        self.assertNotIn("segera hadir", body)
        # Token tidak lagi disisipkan ke URL mana pun.
        self.assertNotIn("token=", body)

    # -- Butir 4: onboarding 3 langkah --
    def test_11_onboarding_tiga_langkah(self):
        code, body = http_get("/onboarding")
        self.assertEqual(code, 200)
        self.assertIn("Langkah 1 dari 3", body)
        # Vonis 5 Des 2026: sesi WAHA uji (crm-pilot) sedang WORKING,
        # jadi akun terhubung dan tombolnya berbunyi "Terhubung", bukan
        # "Saya sudah scan" (label lama hanya untuk akun belum terhubung —
        # dikunci uji unit test_16/test_17).
        self.assertIn("Terhubung", body)
        self.assertNotIn("Saya sudah scan", body)
        self.assertIn("Nanti saja", body)
        code, _, _ = http_post("/api/onboarding/langkah1", {"aksi": "scan"})
        self.assertEqual(code, 303)
        code, body = http_get("/onboarding?langkah=2")
        self.assertEqual(code, 200)
        self.assertIn("Langkah 2 dari 3", body)
        self.assertIn("Usahamu apa", body)
        code, _, _ = http_post("/api/onboarding/langkah2",
                               {"nama_usaha": "Warung Uji G3",
                                "kategori": "Kuliner", "kota": "Surabaya"})
        self.assertEqual(code, 303)
        code, body = http_get("/onboarding?langkah=3")
        self.assertEqual(code, 200)
        self.assertIn("Langkah 3 dari 3", body)
        self.assertIn("Usulan campaign", body)
        self.assertIn("Segmen Uji G3", body)
        self.assertIn("Buat campaign", body)
        seg = IDS["segmen"]
        code, _, _ = http_post("/api/campaigns/buat",
                               {"segment_id": seg,
                                "nama": "Campaign Pertama G3",
                                "channel": "whatsapp"})
        self.assertEqual(code, 303)
        camp = db.query_one(
            "SELECT * FROM campaigns WHERE nama = 'Campaign Pertama G3'")
        self.assertIsNotNone(camp)
        code, _, _ = http_post("/api/onboarding/selesai", {})
        self.assertEqual(code, 303)
        code, body = http_get("/")
        self.assertEqual(code, 200)
        self.assertNotIn("Mulai pengenalan", body)

    # -- Butir 5: login akun BINDER (R15) --
    def test_12_login_binder(self):
        code, body = http_get("/masuk")
        self.assertEqual(code, 200)
        self.assertIn("Masuk dengan akun BINDER", body)
        self.assertIn("Kode akses", body)
        # Kode salah -> 401.
        code, _, _ = http_post("/api/masuk",
                               {"akun_binder": "patria", "kode": "salah"})
        self.assertEqual(code, 401)
        # Kode benar -> 303 + cookie sesi.
        conn = http.client.HTTPConnection("127.0.0.1", PORT, timeout=60)
        body = urllib.parse.urlencode(
            {"akun_binder": "patria", "kode": TOKEN_UJI}).encode()
        conn.request("POST", "/api/masuk", body=body,
                     headers={"Content-Type": "application/x-www-form-urlencoded"})
        resp = conn.getresponse()
        resp.read()
        self.assertEqual(resp.status, 303)
        cookie = resp.getheader("Set-Cookie") or ""
        self.assertIn("binder_sesi=", cookie)
        self.assertNotIn(TOKEN_UJI, cookie)
        conn.close()
        # Sesi cookie mengizinkan akses remote (unit _token_ok, alamat palsu).
        h = studio_server_mod.Handler.__new__(studio_server_mod.Handler)
        h.client_address = ("198.19.0.2", 12345)
        h.headers = {"Cookie": cookie.split(";")[0]}
        self.assertTrue(h._token_ok({}))
        h2 = studio_server_mod.Handler.__new__(studio_server_mod.Handler)
        h2.client_address = ("198.19.0.2", 12345)
        h2.headers = {"Cookie": "binder_sesi=tidak-sah"}
        self.assertFalse(h2._token_ok({}))
        # Keluar menghapus sesi.
        code, _, _ = http_post("/api/keluar", {})
        self.assertEqual(code, 303)

    # -- Butir 5: token URL tidak lagi dipakai sebagai jalan masuk --
    def test_13_tanpa_token_di_url(self):
        for path in ("/", "/pengaturan", "/onboarding", "/campaigns",
                     "/inbox", "/segmen"):
            code, body = http_get(path)
            self.assertEqual(code, 200, path)
            self.assertNotIn("token=", body, path)

    # -- Kill switch tetap bekerja (R9) --
    def test_14_kill_switch_tetap(self):
        cid = IDS["campaign_dry"]
        t0 = time.time()
        runner_mod.minta_berhenti(cid)
        self.assertLess(time.time() - t0, 5)
        self.assertTrue(runner_mod.harus_berhenti(cid))
        status = db.query_scalar("SELECT status FROM campaigns WHERE id = %s"
                                 % db.esc(cid))
        self.assertEqual(status, "berhenti")
        (runner_mod.BASE / "data" / f"stop-{cid}.txt").unlink(missing_ok=True)
        db.exec_sql("UPDATE campaigns SET status = 'draft' WHERE id = %s"
                    % db.esc(cid))

    # -- QR WhatsApp: sesi sudah WORKING -> tidak ada QR (jujur, 503) --
    def test_15_qr_saat_sudah_terhubung(self):
        req = urllib.request.Request(URL + "/api/wa-qr")
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                code, body = r.status, r.read()
        except urllib.error.HTTPError as e:
            code, body = e.code, e.read()
        self.assertIn(code, (200, 503))
        if code == 503:
            self.assertIn("Kode QR", body.decode())


    # -- Vonis 5 Des 2026: akun terhubung -> tombol "Terhubung",
    #    bukan "Saya sudah scan" --
    def test_16_tombol_terhubung_saat_akun_terhubung(self):
        # Kartu channel dipanggil langsung (tanpa HTTP): st dibuat-buat
        # dengan terhubung=True seperti saat sesi WAHA WORKING.
        st = {"channel": "whatsapp", "label": "WhatsApp", "terhubung": True,
              "segera_hadir": False,
              "detail": "Terhubung sebagai Suci Insan Mandiri (628000000700).",
              "akun": []}
        body = studio_server_mod._kartu_channel(st)
        self.assertIn("Terhubung", body)
        self.assertNotIn("Saya sudah scan", body)
        # Alur scan akun baru tidak berubah: belum terhubung tetap
        # menampilkan tombol konfirmasi scan.
        st_belum = dict(st, terhubung=False,
                        detail="Buka WhatsApp di HP, pindai kode QR di bawah ini.")
        body_belum = studio_server_mod._kartu_channel(st_belum)
        self.assertIn("Saya sudah scan", body_belum)

    def test_17_onboarding_tombol_terhubung_saat_akun_terhubung(self):
        asli = studio_server_mod.channels_mod.status_channel
        try:
            studio_server_mod.channels_mod.status_channel = (
                lambda ch: {"channel": "whatsapp", "label": "WhatsApp",
                            "terhubung": True, "segera_hadir": False,
                            "detail": "Terhubung sebagai Uji (628000000000).",
                            "akun": []})
            body = studio_server_mod.hal_onboarding({"langkah": ["1"]})
        finally:
            studio_server_mod.channels_mod.status_channel = asli
        self.assertIn("Terhubung", body)
        self.assertNotIn("Saya sudah scan", body)


    # -- Vonis 5 Des 2026: form tambah akun di balik tombol "Tambah Akun";
    #    warna tombol: level 1 biru, sub level hijau pastel; kalimat
    #    pembuka Pengaturan dihapus --
    def test_18_tombol_tambah_akun_dan_warna(self):
        # Tab default (WhatsApp, di bawah batas Premium): tombol ada,
        # form tersembunyi dalam <details> tertutup (tanpa atribut open).
        code, body = http_get("/pengaturan")
        self.assertEqual(code, 200)
        self.assertIn("Tambah Akun", body)
        self.assertIn("<details class='tambah-akun'>", body)
        self.assertNotIn("<details class='tambah-akun' open", body)
        self.assertIn("Tautkan akun", body)
        # Kalimat pembuka Pengaturan sudah dihapus (vonis 5 Des 2026).
        self.assertNotIn("Sambungkan akunmu sendiri", body)
        # Hierarki warna: sub level hijau pastel + teks dark grey di CSS,
        # level 1 tetap biru aksen.
        self.assertIn("#B7E4C7", body)
        self.assertIn("#007cf7", body)
        # Di batas lisensi tombol tidak tampil dan form tidak bisa dibuka.
        st = {"channel": "whatsapp", "label": "WhatsApp", "terhubung": True,
              "segera_hadir": False,
              "detail": "Terhubung sebagai Suci Insan Mandiri (628000000700).",
              "akun": []}
        body_cap = studio_server_mod._kartu_channel(
            st, batas_akun=1, jumlah_channel=1, tier="C")
        self.assertIn("Lisensi Basic mengizinkan 1 akun operator", body_cap)
        self.assertNotIn("Tambah Akun", body_cap)
        self.assertNotIn("Tautkan akun", body_cap)
        # Kartu Profile (vonis 5 Des 2026): bila selesai berbunyi
        # "Profile Lengkap" dan tombolnya biru bertuliskan "Profile".
        # Status onboarding uji ditulis sementara lalu dipulihkan.
        code, body = 0, ""
        try:
            sebelum = ONB_UJI.read_bytes() if ONB_UJI.exists() else None
            ONB_UJI.write_text(json.dumps(
                {"langkah": 3, "selesai": True, "wa": "terhubung"}))
            code, body = http_get("/pengaturan")
        finally:
            if sebelum is None:
                ONB_UJI.unlink(missing_ok=True)
            else:
                ONB_UJI.write_bytes(sebelum)
        self.assertEqual(code, 200)
        self.assertIn("Profile Lengkap", body)
        self.assertIn(">Profile</a>", body)
        self.assertNotIn("Buka Pengaturan Profile", body)
        # Menu Database (vonis 5 Des 2026): tautan rail membuka halaman
        # daftar sendiri /database — bukan "/" dan bukan jangkar
        # "#database" (jangkar membuat halaman meloncat ke kolom Database
        # di bawah ringkasan funnel sehingga tampak tergeser).
        code, body = http_get("/")
        self.assertEqual(code, 200)
        self.assertIn("title='Database'", body)
        self.assertIn("href='/database'", body)
        self.assertNotIn("href='/#database'", body)

    # -- Vonis 5 Des 2026 (lebar kolom): isi mengikuti lebar window --
    def test_19_lebar_main_mengikuti_window(self):
        # Dulu main dibatasi max-width:1240px — di window lebar kartu
        # berhenti di tengah dan kanan kosong (screenshot Pengaturan).
        code, body = http_get("/pengaturan")
        self.assertEqual(code, 200)
        self.assertNotIn("max-width:1240px", body)
        self.assertIn("main{padding:24px;min-width:0;width:100%}", body)
        # Halaman lain memakai SHELL yang sama — cap yang sama hilang
        # di Dashboard, Inbox, Campaign, Peta, Monitor, onboarding.
        for path in ["/", "/inbox", "/campaigns", "/peta", "/monitor",
                     "/onboarding"]:
            code, body = http_get(path)
            self.assertEqual(code, 200, path)
            self.assertNotIn("max-width:1240px", body, path)
        # SVG fallback /peta juga fluid (viewBox + width:100%),
        # bukan lagi kaku 1000px. Lead uji belum berkoordinat, jadi
        # beri koordinat dulu pada 3 lead seed (uji terakhir, tidak
        # mengganggu uji lain).
        db.exec_sql("UPDATE leads SET latitude=-7.28, longitude=112.74 "
                    "WHERE nama IN ('Resto G3 1','Resto G3 2','Resto G3 3')")
        code, body = http_get("/peta")
        self.assertEqual(code, 200)
        self.assertIn("viewBox='0 0 1000 560'", body)
        self.assertIn("width:100%;height:auto", body)
        self.assertNotIn("<svg width='1000'", body)

    def test_20_kolom_workspace_proposional_dan_peta_clamp(self):
        # Vonis 5 Des 2026 (flexible di semua halaman): sesudah main
        # dibuat width:100%, yang MASIH kaku adalah kolom workspace
        # Dashboard (280px + 1fr + 320px tetap di semua lebar —
        # diukur render Chromium: kiri/kanan 280/320 di vw 1280,
        # 1728, DAN 2560, tengah menggelembung 544→992→1824) dan
        # tinggi div Leaflet /peta (560px tetap di semua lebar).
        # R27 (vonis 5 Des 2026 ~15:54 WIB): workspace 3 kolom
        # Dashboard DIHAPUS beserta CSS .workspace/.kolom-nya —
        # yang dipertahankan dari perbaikan flexible: main
        # width:100% + tinggi Leaflet clamp (diuji di sini).
        code, body = http_get("/")
        self.assertEqual(code, 200)
        self.assertNotIn("280px minmax(0,1fr) 320px", body)
        self.assertNotIn("grid-template-columns:minmax(240px,20%)", body)
        self.assertNotIn("class='workspace'", body)
        # Vonis 5 Des 2026 ~10:32 WIB (warna funnel): lencana stage di
        # halaman lain ikut palet baru — hot maroon isi + teks putih,
        # blokir dark grey isi + teks putih (teks murni #800000/#444444
        # tidak terbaca di permukaan gelap, jadi dipakai sebagai fill).
        self.assertIn(".stage-hot{background:#800000;", body)
        self.assertIn(".stage-blokir{background:#444444;", body)
        # Tinggi peta mengikuti tinggi window (clamp), bukan 560px tetap.
        code, body = http_get("/peta")
        self.assertEqual(code, 200)
        self.assertNotIn("height:560px", body)
        self.assertIn("height:clamp(360px,55vh,640px)", body)
        # Pengecualian yang disengaja dan didokumentasikan: gambar QR
        # WhatsApp tetap dibatasi 280px (QR harus persegi + mudah
        # dipindai, bukan pengunci layout — kartunya tetap selebar
        # window). Diuji lewat pemanggilan langsung seperti test_16,
        # karena di lingkungan uji sesi WAHA WORKING sehingga QR
        # tidak tampil di halaman HTTP.
        asli_sesi = studio_server_mod.channels_mod._waha_sesi
        try:
            studio_server_mod.channels_mod._waha_sesi = (
                lambda: {"status": "SCAN_QR_CODE"})
            st_qr = {"channel": "whatsapp", "label": "WhatsApp",
                     "terhubung": False, "segera_hadir": False,
                     "detail": "Buka WhatsApp di HP, pindai kode QR di bawah ini.",
                     "akun": []}
            body_qr = studio_server_mod._kartu_channel(st_qr)
        finally:
            studio_server_mod.channels_mod._waha_sesi = asli_sesi
        self.assertIn("max-width:280px", body_qr)

    def test_21_tab_channel_notch(self):
        # Vonis 5 Des 2026 ~10:37 WIB: tab channel /pengaturan jadi
        # notch yang menyatu dengan kartu setting — dulu tautan teks
        # berjajar dipisah "·", terpisah dari kartu di bawahnya.
        for ch, label in (("whatsapp", "WhatsApp"), ("telegram", "Telegram"),
                          ("messenger", "Messenger"),
                          ("instagram", "DM Instagram"),
                          ("threads", "Threads"), ("linkedin", "LinkedIn"),
                          ("tiktok", "TikTok")):
            code, body = http_get(f"/pengaturan?channel={ch}")
            self.assertEqual(code, 200, ch)
            self.assertIn("<div class='tab-channel'>", body, ch)
            self.assertEqual(body.count("class='tab aktif'"), 1, ch)
            self.assertEqual(body.count("class='tab'"), 6, ch)
            self.assertIn(
                f"<span class='tab aktif' aria-current='true'>{label}</span>",
                body, ch)
            self.assertIn("class='card kartu-channel'", body, ch)
            # CSS notch: tab aktif biru + border bawah sewarna kartu
            # (menyatu), tab tidak aktif grey.
            self.assertIn(
                ".tab-channel .tab.aktif{color:var(--openbot-accent-text);",
                body, ch)
            # Markup tautan lama (tautan + pemisah "·") sudah tidak ada.
            self.assertNotIn("</a> · ", body, ch)

    # -- Vonis 5 Des 2026 (menu Database): klik Database membuka
    # halaman daftar sendiri, bukan Dashboard dari atas --
    def test_22_menu_database_halaman_sendiri(self):
        # Vonis 5 Des 2026 ~10:41 WIB: klik Database tetap menampilkan
        # Dashboard karena rail menunjuk "/" — halaman sendiri /database
        # adalah perbaikannya (bukan jangkar-scroll, yang mengembalikan
        # cacat "tergeser" 5 Des ~08:23 WIB).
        total = int(db.query_scalar("SELECT count(*) FROM leads"))
        code, body = http_get("/database")
        self.assertEqual(code, 200)
        self.assertIn("<h1>Database</h1>", body)
        # Filter memakai cari_lead yang sama dengan kolom kiri Dashboard
        # (termasuk filter Status R21), tapi form action-nya /database.
        # R22c (5 Des 2026 ~12:49 WIB): form kini grid 3 kolom
        # (class 'filter filter-database'), bukan lagi 'filter' saja.
        self.assertIn("<form class='filter filter-database' method='get' action='/database'>",
                      body)
        self.assertIn("name='status'", body)
        self.assertIn("Tidak valid", body)
        self.assertIn(f"Menampilkan {total} dari {total} lead", body)
        # Tabel lebar penuh: baris nama menaut ke detail lead, lencana
        # stage tampil per baris. R24 (5 Des 2026 ~15:02 WIB): tabel
        # kini class 'tabel-database' + colgroup (bukan '<table>' polos).
        self.assertIn("<table class='tabel-database'>", body)
        self.assertIn("/leads/", body)
        self.assertIn("class='stage stage-", body)
        # Rail Database aktif di halaman ini, Dashboard tidak.
        self.assertIn("<a href='/database' class='aktif' title='Database'>",
                      body)
        self.assertNotIn("<a href='/' class='aktif' title='Dashboard'>", body)
        # Filter Status R21 jalan di halaman ini juga.
        dingin = int(db.query_scalar(
            "SELECT count(*) FROM leads l JOIN lead_stages ls "
            "ON ls.lead_id = l.id WHERE ls.kategori = 'cold'"))
        code, body = http_get("/database?status=cold")
        self.assertEqual(code, 200)
        self.assertIn(f"Menampilkan {dingin} dari {dingin} lead", body)
        self.assertIn("class='stage stage-cold'", body)
        self.assertNotIn("class='stage stage-warm'", body)
        # Detail lead tetap menyorot Database di rail.
        lid = db.query("SELECT id FROM leads LIMIT 1")[0]["id"]
        code, body = http_get(f"/leads/{lid}")
        self.assertEqual(code, 200)
        self.assertIn("<a href='/database' class='aktif' title='Database'>",
                      body)


    def test_23_database_funnel_lengkap_r22(self):
        # R22 — vonis Patria 5 Des 2026 ~11:02 WIB: Database dan
        # Dashboard berulang — /database kini funnel lengkap, kolom kiri
        # Dashboard hanya picker ringkas. Tambahan Patria ~11:09 WIB:
        # kolom Campaign di tabel Database.
        # Siapkan: 1 lead Tunda + 1 lead Blokir + 1 lead tanpa telepon
        # (tidak valid), dan isi kolom baru + campaign pada lead seed.
        db.exec_sql(
            "INSERT INTO leads (nama, telepon, kota, kategori, sumber, "
            "mode, skor) VALUES ('Resto Tunda G3', '628000000630', "
            "'Surabaya', 'restoran', 'maps', 'keyword', 70)")
        tunda = db.query_one(
            "SELECT id FROM leads WHERE nama = 'Resto Tunda G3'")["id"]
        db.exec_sql("INSERT INTO lead_stages (lead_id, kategori) VALUES "
                    "(%s, 'tunda')" % db.esc(tunda))
        db.exec_sql(
            "INSERT INTO leads (nama, telepon, kota, kategori, sumber, "
            "mode, skor) VALUES ('Resto Blokir G3', '628000000631', "
            "'Surabaya', 'restoran', 'maps', 'keyword', 70)")
        blokir = db.query_one(
            "SELECT id FROM leads WHERE nama = 'Resto Blokir G3'")["id"]
        db.exec_sql("INSERT INTO lead_stages (lead_id, kategori) VALUES "
                    "(%s, 'blokir')" % db.esc(blokir))
        db.exec_sql(
            "INSERT INTO leads (nama, telepon, kota, kategori, sumber, "
            "mode, skor) VALUES ('Resto Tanpa Telpon G3', NULL, "
            "'Surabaya', 'restoran', 'maps', 'keyword', 70)")
        tanpa = db.query_one(
            "SELECT id FROM leads WHERE nama = 'Resto Tanpa Telpon G3'")["id"]
        db.exec_sql("INSERT INTO lead_stages (lead_id, kategori) VALUES "
                    "(%s, 'cold')" % db.esc(tanpa))
        # 10 lead Resto G3 ditangani campaign Dry; TG G3 Satu tidak
        # terkait campaign mana pun (bukan di segmen campaign).
        db.exec_sql("UPDATE lead_stages SET campaign_id = %s WHERE "
                    "lead_id IN (SELECT lead_id FROM lead_segments "
                    "WHERE segment_id = %s)"
                    % (db.esc(IDS["campaign_dry"]), db.esc(IDS["segmen"])))
        db.exec_sql(
            "UPDATE leads SET alamat = 'Jl. Uji G3 No. 1', "
            "email = 'halo@restog3satu.id', website = 'https://resto1.id', "
            "telepon_lain = '628000000639', "
            "sosial = '{\"instagram\": \"restog3satu\"}'::jsonb "
            "WHERE id = %s" % db.esc(IDS["Resto G3 1"]))
        total = int(db.query_scalar("SELECT count(*) FROM leads"))
        self.assertEqual(total, 14)  # 11 seed + tunda + blokir + tanpa telpon
        code, body = http_get("/database")
        self.assertEqual(code, 200)
        self.assertIn("<h1>Database</h1>", body)
        # R34 (vonis Patria 5 Des 2026 ~16:17 WIB): strip "Ringkasan
        # funnel" DIHAPUS dari /database (juga dari Dashboard dan
        # /funnel) + tautan ke tabel per tahapan ikut hilang; filter
        # lengkap HANYA di sini. Bukan regresi — produk berubah.
        self.assertNotIn("Ringkasan funnel", body)
        self.assertNotIn("Lihat tabel per tahapan di Funnel", body)
        self.assertIn(f"Menampilkan {total} dari {total} lead", body)
        # Kolom baru R22 + kolom Campaign (tambahan ~11:09 WIB).
        for kolom in ("Telp lain", "Alamat", "Email", "Website",
                      "Sosial media", "Campaign"):
            self.assertIn(f"<th>{kolom}</th>", body)
        self.assertIn("628000000639", body)  # telepon lain Resto G3 1
        self.assertIn("Jl. Uji G3 No. 1", body)
        self.assertIn("halo@restog3satu.id", body)
        self.assertIn("https://resto1.id", body)
        self.assertIn("instagram @restog3satu", body)
        self.assertIn("Kampanye Uji G3 Dry", body)
        self.assertIn("Belum ada campaign", body)  # TG G3 Satu + 3 baru
        # SATU filter Tahapan (bukan dua dropdown Funnel + Status yang
        # tumpang tindih) + SATU filter Campaign.
        self.assertIn("Semua tahapan", body)
        self.assertIn("Semua campaign", body)
        self.assertIn("Kampanye Uji G3 Rotasi", body)
        self.assertNotIn("Semua status", body)
        self.assertNotIn("name='funnel'", body)
        # Filter Tahapan: tunda/blokir/tidak_valid masing-masing 1/1.
        for status, nama in (("tunda", "Resto Tunda G3"),
                             ("blokir", "Resto Blokir G3"),
                             ("tidak_valid", "Resto Tanpa Telpon G3")):
            code, isi = http_get(f"/database?status={status}")
            self.assertEqual(code, 200)
            self.assertIn("Menampilkan 1 dari 1 lead", isi)
            self.assertIn(nama, isi)
            self.assertNotIn("Resto G3 1", isi)
        # Cold dihitung dari DB, bukan hardcode — uji runner sebelumnya
        # di suite ini sudah memindahkan 2 lead seed ke Warm.
        dingin = int(db.query_scalar(
            "SELECT count(*) FROM lead_stages WHERE kategori = 'cold'"))
        code, isi = http_get("/database?status=cold")
        self.assertIn(f"Menampilkan {dingin} dari {dingin} lead", isi)
        self.assertIn("Resto Tanpa Telpon G3", isi)  # Cold DAN tidak valid
        self.assertNotIn("Resto Tunda G3", isi)
        # Filter Campaign: Dry -> 10 lead segmen; Rotasi -> 0.
        code, isi = http_get(f"/database?campaign={IDS['campaign_dry']}")
        self.assertEqual(code, 200)
        self.assertIn("Menampilkan 10 dari 10 lead", isi)
        self.assertIn("Resto G3 1", isi)
        self.assertNotIn("TG G3 Satu", isi)
        code, isi = http_get(f"/database?campaign={IDS['campaign_rotasi']}")
        self.assertEqual(code, 200)
        self.assertIn("Menampilkan 0 dari 0 lead", isi)
        # R27 (vonis Patria 5 Des 2026 ~15:54 WIB): tiga kolom Dashboard
        # DIHAPUS — picker lead, window chat, dan menu campaign tidak
        # lagi di Dashboard; semuanya hidup di menunya sendiri.
        # Dashboard kini: grafik + Kinerja campaign (R34: strip
        # ringkasan funnel DIHAPUS atas vonis Patria 5 Des 2026
        # ~16:17 WIB — bukan regresi).
        code, isi = http_get("/")
        self.assertEqual(code, 200)
        self.assertNotIn("Filter lengkap di Database", isi)
        self.assertNotIn("Semua interest", isi)
        self.assertNotIn("name='funnel'", isi)
        self.assertNotIn("Tambah database sendiri", isi)
        self.assertNotIn("class='workspace'", isi)
        self.assertNotIn("class='kolom'", isi)
        self.assertNotIn("Window chat", isi)
        self.assertNotIn("Mulai broadcast baru", isi)
        self.assertNotIn("Media yang akan disebarkan", isi)
        self.assertNotIn("Resto G3 1", isi)
        self.assertNotIn("Ringkasan funnel", isi)
        self.assertNotIn("Konversi Cold", isi)
        self.assertIn("Kinerja campaign", isi)
        # Fungsinya pindah ke menunya sendiri: impor CSV di /database,
        # media di detail campaign, thread lead di /leads/<id>.
        self.assertIn("Tambah database sendiri", http_get("/database")[1])
        code, isi = http_get(f"/campaigns/{IDS['campaign_dry']}")
        self.assertEqual(code, 200)
        self.assertIn("Media yang akan disebarkan", isi)
        # /funnel tetap jalan dan menaut balik ke Database — R34:
        # tautan "Lihat database lengkap →" di strip ikut terhapus
        # bersama stripnya; tautan balik kini lewat rail (href
        # '/database' di sidebar). Bukan regresi — produk berubah.
        code, isi = http_get("/funnel")
        self.assertEqual(code, 200)
        self.assertNotIn("Lihat database lengkap", isi)
        self.assertIn("href='/database'", isi)

    def test_24_form_filter_database_grid_3_kolom(self):
        # R22c — vonis Patria 5 Des 2026 ~12:49 WIB: form filter
        # /database dulu 8 field bertumpuk vertikal selebar penuh
        # (screenshot 12:47 WIB); kini grid 3 kolom, 2 kolom di lebar
        # sedang, 1 kolom di layar sempit. Fungsi filter tidak berubah.
        code, body = http_get("/database")
        self.assertEqual(code, 200)
        self.assertIn("class='filter filter-database'", body)
        # 8 pasangan label+field, masing-masing satu sel grid.
        self.assertEqual(body.count("class='filter-field'"), 8)
        self.assertIn("class='filter-actions'", body)
        # Aturan grid tersaji di halaman (bukan hanya di berkas).
        self.assertIn("form.filter-database{display:grid", body)
        self.assertIn("repeat(3,minmax(0,1fr))", body)
        self.assertIn("repeat(2,minmax(0,1fr))", body)
        # Filter tetap memfilter seperti sebelum perubahan tata letak.
        dingin = int(db.query_scalar(
            "SELECT count(*) FROM lead_stages WHERE kategori = 'cold'"))
        code, isi = http_get("/database?status=cold")
        self.assertEqual(code, 200)
        self.assertIn(f"Menampilkan {dingin} dari {dingin} lead", isi)
        code, isi = http_get(f"/database?campaign={IDS['campaign_dry']}")
        self.assertEqual(code, 200)
        self.assertIn("Menampilkan 10 dari 10 lead", isi)
        # Form picker Dashboard TIDAK ikut jadi grid (tetap 1 kolom) —
        # yang dicek form-nya, bukan CSS-nya: aturan grid ada di shell
        # yang dipakai semua halaman, jadi string CSS-nya wajar muncul
        # di Dashboard juga.
    def test_25_halaman_campaign_detail_grid_2_kolom(self):
        # Vonis Patria 5 Des 2026 ~13:30 WIB: halaman detail Campaign
        # dulu Pengirim, Arahan, Approval, Kendali, dan log bertumpuk
        # vertikal selebar penuh (screenshot 13:29 WIB); kini grid
        # 2 kolom — Pengirim + Arahan berdampingan, Approval membentang
        # penuh (tabel 20 pesan butuh lebar), Kendali + Draf
        # berdampingan, kedua log berdampingan. Fungsi tidak berubah.
        cid = IDS["campaign_dry"]
        code, body = http_get(f"/campaigns/{cid}")
        self.assertEqual(code, 200)
        self.assertIn("class='grid-campaign'", body)
        # 8 sel grid: Pengirim, Arahan, Approval (span-2), Kendali,
        # Draf, Media (R27 — pindah dari kolom kanan Dashboard yang
        # dihapus), log runner, log kirim.
        self.assertEqual(body.count("class='seksi-campaign"), 8)
        self.assertEqual(body.count("class='seksi-campaign span-2'"), 1)
        # Aturan grid tersaji di halaman (bukan hanya di berkas).
        self.assertIn(".grid-campaign{display:grid", body)
        self.assertIn("repeat(2,minmax(0,1fr))", body)
        # Semua bagian + fungsi tetap ada dan utuh.
        for bagian in ("Pengirim", "Arahan Campaign",
                       "Approval batch pertama", "Kendali", "Draf",
                       "Media yang akan disebarkan",
                       "Lihat log runner", "Lihat log kirim"):
            self.assertIn(bagian, body)
        for aksi in (f"/api/campaigns/{cid}/pengirim",
                     f"/api/campaigns/{cid}/arahan",
                     f"/api/campaigns/{cid}/start",
                     f"/api/campaigns/{cid}/stop"):
            self.assertIn(aksi, body)
        for tombol in ("Simpan pengirim", "Simpan Arahan",
                       "Jalankan", "Berhenti", "Lihat / Buat Draf"):
            self.assertIn(tombol, body)
        # Halaman lain tidak ikut berubah.
        for path in ("/", "/database", "/funnel", "/campaigns"):
            code, _ = http_get(path)
            self.assertEqual(code, 200)

    def test_26_tabel_penerima_kolom_channel(self):
        # Vonis Patria 5 Des 2026 ~13:32 WIB: tabel penerima di halaman
        # Campaign (No, Penerima, Pesan) tambah kolom Channel.
        # Aturan: channel utama = channel pesan/draf itu
        # (messages.channel; batch pertama dari berkas memakai
        # batch.channel = whatsapp, tiap penerima punya nomor telepon)
        # + channel lain dari sosial lead. Tanpa data -> "—".
        # Cabang pilot: campaign bernama "Pilot Resto Surabaya ..." +
        # berkas batch ada -> tabel 20 penerima dari berkas.
        code, _, _ = http_post("/api/campaigns/buat",
                               {"segment_id": IDS["segmen"],
                                "nama": "Pilot Resto Surabaya Uji",
                                "channel": "whatsapp"})
        self.assertEqual(code, 303)
        camp = db.query_one(
            "SELECT * FROM campaigns WHERE nama = 'Pilot Resto Surabaya Uji'")
        self.assertIsNotNone(camp)
        code, body = http_get(f"/campaigns/{camp['id']}")
        self.assertEqual(code, 200)
        self.assertIn("<th>Channel</th>", body)
        # 20 penerima batch pertama, semuanya WhatsApp (channel batch +
        # nomor telepon di tiap item; sosial lead uji kosong).
        self.assertEqual(body.count(">WhatsApp<"), 20)
        self.assertIn("Dapoer Kecombrang", body)
        # Cabang non-pilot: campaign_dry sudah punya 2 draf dari test_07
        # (runner dry-run) — tabel draf menampilkan channel per draf.
        code, body = http_get(f"/campaigns/{IDS['campaign_dry']}")
        self.assertEqual(code, 200)
        self.assertIn("<th>Channel</th>", body)
        self.assertIn(">WhatsApp<", body)

    def test_27_tombol_next_batch_dan_add_database(self):
        # Vonis Patria 5 Des 2026 ~13:34 WIB: tombol "Next Batch" (buat
        # batch berikutnya: 20 draf berikut dari segmen yang sama) dan
        # "Add Database" (buka alur tambah lead yang sudah ada) di
        # bagian Kendali. Next Batch SELALU draf — tidak kirim, tidak
        # setujui, tidak jalankan runner.
        code, _, _ = http_post("/api/campaigns/buat",
                               {"segment_id": IDS["segmen"],
                                "nama": "Kampanye Uji G3 Batch",
                                "channel": "whatsapp"})
        self.assertEqual(code, 303)
        camp = db.query_one(
            "SELECT * FROM campaigns WHERE nama = 'Kampanye Uji G3 Batch'")
        cid = camp["id"]
        # Tombol tampil di halaman detail.
        code, body = http_get(f"/campaigns/{cid}")
        self.assertEqual(code, 200)
        self.assertIn("Next Batch", body)
        self.assertIn("Add Database", body)
        self.assertIn(f"/api/campaigns/{cid}/batch-berikutnya", body)
        self.assertIn("/cari-lead", body)
        # Keadaan awal: 0 draf, 0 terkirim untuk campaign baru ini.
        draf_awal = int(db.query_scalar(
            "SELECT count(*) FROM messages WHERE campaign_id = %s "
            "AND arah = 'keluar' AND status = 'draf'" % db.esc(cid)))
        self.assertEqual(draf_awal, 0)
        terkirim_awal = int(db.query_scalar(
            "SELECT count(*) FROM messages WHERE campaign_id = %s "
            "AND status = 'terkirim'" % db.esc(cid)))
        # Next Batch: 10 anggota segmen (Resto G3 1-10; "TG G3 Satu"
        # dibuat di seed tapi TIDAK dimasukkan ke segmen), semua mobile,
        # belum ada yang tercakup -> 10 draf batch 1.
        code, _, headers = http_post(
            f"/api/campaigns/{cid}/batch-berikutnya", {})
        self.assertEqual(code, 303)
        self.assertIn(f"/campaigns/{cid}/draf", headers.get("Location", ""))
        draf = int(db.query_scalar(
            "SELECT count(*) FROM messages WHERE campaign_id = %s "
            "AND arah = 'keluar' AND status = 'draf'" % db.esc(cid)))
        self.assertEqual(draf, 10)
        terkirim = int(db.query_scalar(
            "SELECT count(*) FROM messages WHERE campaign_id = %s "
            "AND status = 'terkirim'" % db.esc(cid)))
        self.assertEqual(terkirim, terkirim_awal)
        # Batch tercatat + approval tetap belum disetujui.
        aturan = db.query_one(
            "SELECT aturan FROM campaigns WHERE id = %s" % db.esc(cid))
        self.assertEqual((aturan.get("aturan") or {}).get("batch_terakhir"), 1)
        self.assertFalse((aturan.get("aturan") or {}).get("batch_disetujui"))
        # Halaman draf menampilkan 10 draf baru.
        code, body = http_get(f"/campaigns/{cid}/draf")
        self.assertEqual(code, 200)
        self.assertIn("10 draf", body)
        # Next Batch kedua: segmen habis -> 0 draf baru, tidak ada yang
        # berubah (dan tetap tidak ada pesan terkirim).
        code, _, _ = http_post(
            f"/api/campaigns/{cid}/batch-berikutnya", {})
        self.assertEqual(code, 303)
        draf2 = int(db.query_scalar(
            "SELECT count(*) FROM messages WHERE campaign_id = %s "
            "AND arah = 'keluar' AND status = 'draf'" % db.esc(cid)))
        self.assertEqual(draf2, 10)


    def test_28_kolom_sumber_database_dan_kemungkinan_kebutuhan(self):
        # R23 — vonis Patria 5 Des 2026 ~14:11 WIB: dua kolom baru di
        # /database: "Sumber database" (apa adanya, provenansi R20) dan
        # "Kemungkinan kebutuhan" (turunan dari 3 sinyal: tanpa website,
        # ramai >=1000 ulasan, rating >=4.5; 3->Tinggi, 2->Sedang,
        # 0-1->Rendah; rating+ulasan kosong -> "Belum bisa dinilai").
        # Hitungan harapan dihitung dari DB dengan CASE yang sama
        # dengan aturan (bukan hardcode), dibatasi lead yang punya
        # stage (cari_lead JOIN lead_stages).
        kasus = (
            "CASE WHEN l.rating IS NULL AND l.jumlah_ulasan IS NULL "
            "THEN 'Belum bisa dinilai' "
            "WHEN (CASE WHEN l.website IS NULL OR l.website='' THEN 1 "
            "ELSE 0 END "
            "+ CASE WHEN l.jumlah_ulasan >= 1000 THEN 1 ELSE 0 END "
            "+ CASE WHEN l.rating >= 4.5 THEN 1 ELSE 0 END) = 3 "
            "THEN 'Tinggi' "
            "WHEN (CASE WHEN l.website IS NULL OR l.website='' THEN 1 "
            "ELSE 0 END "
            "+ CASE WHEN l.jumlah_ulasan >= 1000 THEN 1 ELSE 0 END "
            "+ CASE WHEN l.rating >= 4.5 THEN 1 ELSE 0 END) = 2 "
            "THEN 'Sedang' ELSE 'Rendah' END")
        harap = {r["label"]: int(r["n"]) for r in db.query(
            f"SELECT {kasus} AS label, count(*) AS n FROM leads l "
            "JOIN lead_stages ls ON ls.lead_id = l.id GROUP BY 1")}
        total = int(db.query_scalar(
            "SELECT count(*) FROM leads l "
            "JOIN lead_stages ls ON ls.lead_id = l.id"))
        self.assertEqual(total, 14)  # 11 seed + 3 dari test_23
        # Keadaan lead uji: Resto G3 1 punya website (test_23) -> 1
        # sinyal -> Rendah; 10 seed lain tanpa website -> Sedang;
        # 3 lead test_23 tanpa rating/ulasan -> Belum bisa dinilai.
        self.assertEqual(harap.get("Rendah", 0), 1)
        self.assertEqual(harap.get("Sedang", 0), 10)
        self.assertEqual(harap.get("Belum bisa dinilai", 0), 3)
        self.assertEqual(harap.get("Tinggi", 0), 0)
        code, body = http_get("/database")
        self.assertEqual(code, 200)
        self.assertIn("<th>Sumber database</th>", body)
        self.assertIn("<th>Kemungkinan kebutuhan</th>", body)
        # Sumber: semua lead uji dari Maps -> label "Google Maps".
        self.assertEqual(body.count("Google Maps"), total)
        # Label kebutuhan tampil tepat sebanyak hitungan DB (pola
        # ">Label<br" hanya muncul di sel kebutuhan).
        for label, n in harap.items():
            if label == "Belum bisa dinilai":
                self.assertEqual(body.count("Belum bisa dinilai"), n)
            else:
                self.assertEqual(body.count(f">{label}<br"), n)
        # Alasan singkat tampil: sinyal yang kena ditulis di sel.
        self.assertIn("Tanpa website", body)
        self.assertIn("Rating 4.8", body)
        self.assertIn("Rating/ulasan belum ada", body)
        # Ekspor CSV (UI) ikut memuat kolom baru.
        code, isi = http_get("/api/export?scope=semua")
        self.assertEqual(code, 200)
        baris = isi.splitlines()
        self.assertIn("kemungkinan_kebutuhan", baris[0])
        self.assertIn("Belum bisa dinilai", isi)
        self.assertIn("Sedang (Tanpa website", isi)
        # Filter Campaign: id asing (UUID valid) -> 0/0; nilai bukan
        # UUID -> 0/0 juga, bukan 500 (perbaikan 5 Des 2026 ~14:20 WIB
        # — campaign_id bertipe UUID, literal bukan-UUID dulu 500).
        code, isi = http_get(
            "/database?campaign=00000000-0000-0000-0000-000000000000")
        self.assertEqual(code, 200)
        self.assertIn("Menampilkan 0 dari 0 lead", isi)
        code, isi = http_get("/database?campaign=tidak-ada")
        self.assertEqual(code, 200)
        self.assertIn("Menampilkan 0 dari 0 lead", isi)

    def test_29_lebar_kolom_tabel_database_muat_window(self):
        # R24 — vonis Patria 5 Des 2026 ~15:02 WIB: tabel /database 14
        # kolom melebar sampai 1711px di window 1280px (Website 537px
        # karena URL panjang tak terputus) sehingga meluber melewati
        # window. Kini table-layout:fixed + colgroup: wadah
        # .bungkus-tabel menampung scroll horizontal di dalam tabel.
        # R36 (vonis 5 Des 2026 ~18:19 WIB) mengubah lebarnya lagi
        # (Alamat 9%, Email 6%) supaya tiap judul header muat tanpa
        # terputus hurufnya — perubahan produk, bukan regresi.
        code, body = http_get("/database")
        self.assertEqual(code, 200)
        self.assertIn("<table class='tabel-database'>", body)
        self.assertIn("<div class='bungkus-tabel'>", body)
        self.assertIn(".tabel-database{table-layout:fixed;width:100%}", body)
        self.assertIn(".bungkus-tabel{overflow-x:auto;min-width:0}", body)
        cols = re.findall(r"<col style='width:(\d+)%'>", body)
        self.assertEqual(len(cols), 14)
        self.assertEqual(sum(int(c) for c in cols), 100)
        # Urutan kolom: Nama, Telepon, Telp lain, Alamat, Email, Website,
        # Sosial media, Kota, Kategori, Status, Campaign, Skor, Sumber
        # database, Kemungkinan kebutuhan.
        self.assertEqual(cols[3], "9")  # Alamat (R36: 15 -> 9)
        self.assertEqual(cols[4], "6")  # Email (R36: 4 -> 6)
    def test_30_grafik_visual_dashboard(self):
        # R25 — vonis Patria 5 Des 2026 ~15:46 WIB: empat grafik visual
        # di Dashboard (campaign jalan, asal database, status leads,
        # channel scrape + outreach) dari angka nyata DB — batang CSS
        # murni + donat SVG inline, tanpa framework JS baru / CDN.
        # Harapan dihitung dari DB uji (bukan hardcode), meniru query
        # produksi di grafik_dashboard().
        camps = db.query("SELECT id, status FROM campaigns")
        total_camp = len(camps)
        jalan = sum(1 for c in camps if c["status"] == "berjalan"
                    and studio_server_mod.pid_runner(c["id"]))
        per_status = {}
        for c in camps:
            if c["id"] in {x["id"] for x in camps
                           if x["status"] == "berjalan"
                           and studio_server_mod.pid_runner(x["id"])}:
                continue
            lbl = {"draft": "Draf", "berjalan": "Berjalan",
                   "berhenti": "Berhenti"}.get(c["status"], "Lainnya")
            per_status[lbl] = per_status.get(lbl, 0) + 1
        asal = {r["sumber"]: int(r["j"]) for r in db.query(
            "SELECT sumber, count(*) AS j FROM leads GROUP BY 1")}
        total_lead = sum(asal.values())
        stages = {r["kategori"]: int(r["j"]) for r in db.query(
            "SELECT kategori, count(*) AS j FROM lead_stages GROUP BY 1")}
        tidak_valid = int(db.query_scalar(
            "SELECT count(*) FROM leads WHERE telepon IS NULL OR telepon='' "
            "OR telepon !~ '^62[0-9]{8,13}$'"))
        kirim = {r["channel"]: int(r["j"]) for r in db.query(
            "SELECT channel, count(*) AS j FROM messages "
            "WHERE arah='keluar' AND status='terkirim' GROUP BY 1")}
        # R29: Outreach = WhatsApp terkirim DARI total lead WhatsApp;
        # Campaign per channel = angka saja untuk semua channel.
        terkirim_wa = kirim.get("whatsapp", 0)
        total_wa = int(db.query_scalar(
            "SELECT count(*) FROM leads WHERE telepon IS NOT NULL "
            "AND telepon <> '' AND telepon ~ '^62[0-9]{8,13}$'"))
        camp_ch = {r["channel"]: int(r["j"]) for r in db.query(
            "SELECT channel, count(*) AS j FROM campaigns GROUP BY 1")}
        per_akun = {r["channel"]: int(r["j"]) for r in db.query(
            "SELECT channel, count(*) AS j FROM akun_operator "
            "WHERE status='aktif' GROUP BY 1")}
        n_scrape = int(db.query_scalar(
            "SELECT count(*) FROM scrape_jobs WHERE job_jenis='scrape'"))
        code, body = http_get("/")
        self.assertEqual(code, 200)
        self.assertIn("<div class='grid-grafik'>", body)
        for judul in ("Campaign yang jalan", "Jumlah dan asal database",
                      "Status leads", "Channel scrape dan outreach"):
            self.assertIn(f"<h3>{judul}</h3>", body)
        self.assertIn("<svg width='120' height='120'", body)

        def nilai(label, penanda):
            awal = body.index(penanda)
            m = re.search(re.escape(label) + r"</span>.*?"
                          r"<span class='g-nilai'>(\d+)</span>",
                          body[awal:], re.S)
            self.assertIsNotNone(m, f"{penanda}:{label}")
            return int(m.group(1))

        # 1. Campaign: angka besar "N jalan dari M" + rincian per status.
        self.assertIn(f">{jalan} dari {total_camp}<", body)
        self.assertEqual(nilai("Jalan", "Campaign yang jalan"), jalan)
        for lbl, n in per_status.items():
            self.assertEqual(nilai(lbl, "Campaign yang jalan"), n)
        # 2. Asal database: total + batang per sumber.
        self.assertIn(f">{total_lead} lead<", body)
        for sumber, n in asal.items():
            lbl = "Google Maps" if sumber == "maps" else sumber
            self.assertEqual(nilai(lbl, "Jumlah dan asal database"), n)
        # 3. Status leads: batang per kategori + Tidak valid (R21).
        for lbl in ("Cold", "Warm", "Hot", "Tunda", "Blokir"):
            self.assertEqual(nilai(lbl, "Status leads"),
                             stages.get(lbl.lower(), 0))
        self.assertEqual(nilai("Tidak valid", "Status leads"), tidak_valid)
        # 4. Channel: job scrape (kosong di DB uji -> baris angka 0,
        # R28: kalimat penjelas "Belum ada job scrape tercatat..."
        # dihapus), pesan terkirim per channel, campaign + akun.
        penanda_ch = "Channel scrape dan outreach"
        if n_scrape == 0:
            self.assertNotIn("Belum ada job scrape tercatat", body)
            self.assertEqual(nilai("Job scrape", penanda_ch), 0)
        for ch, n in kirim.items():
            lbl = {"whatsapp": "WhatsApp", "telegram": "Telegram",
                   "messenger": "Messenger", "instagram": "Instagram",
                   "threads": "Threads"}.get(ch, ch)
            self.assertEqual(nilai(lbl, penanda_ch), n)
        # R29: Outreach menampilkan terkirim DARI total lead WhatsApp.
        self.assertIn(f">{terkirim_wa} dari {total_wa}<", body)
        self.assertEqual(nilai("WhatsApp", "Outreach"), terkirim_wa)
        # R29: Campaign per channel = angka saja (tanpa batang) untuk
        # SEMUA channel sistem, termasuk yang 0.
        penanda_camp = "Campaign per channel"
        label_ch = {"whatsapp": "WhatsApp", "telegram": "Telegram",
                    "messenger": "Messenger", "instagram": "DM Instagram",
                    "threads": "Threads", "linkedin": "LinkedIn",
                    "tiktok": "TikTok"}
        for ch, lbl in label_ch.items():
            self.assertEqual(nilai(lbl, penanda_camp), camp_ch.get(ch, 0),
                             f"campaign {ch}")
        bagian_camp = body[body.index(penanda_camp):body.index("Akun tertaut aktif")]
        self.assertNotIn("grafik-baris", bagian_camp)
        self.assertNotIn("grafik-track", bagian_camp)
        # R30: Akun tertaut aktif = angka saja (tanpa batang) untuk
        # SEMUA channel sistem, termasuk yang 0.
        penanda_akun = "Akun tertaut aktif"
        for ch, lbl in label_ch.items():
            self.assertEqual(nilai(lbl, penanda_akun), per_akun.get(ch, 0),
                             f"akun {ch}")
        bagian_akun = body[body.index(penanda_akun):]
        self.assertNotIn("grafik-baris", bagian_akun)
        self.assertNotIn("grafik-track", bagian_akun)
        self.assertEqual(body.count("class='angka-baris'"), 14)
        # Dashboard lama tidak rusak: tiga kolom workspace sudah
        # dihapus (R27) — rail menautkan /database, /funnel,
        # /campaigns langsung. R34: strip ringkasan funnel juga
        # DIHAPUS (vonis Patria 5 Des 2026 ~16:17 WIB) — bukan regresi.
        self.assertNotIn("Ringkasan funnel", body)
        self.assertNotIn("Konversi Cold", body)
        self.assertNotIn("class='workspace'", body)
        self.assertNotIn("Window chat", body)
        for path in ("/database", "/funnel", "/campaigns"):
            self.assertIn(f"href='{path}'", body)
            code, _ = http_get(path)
            self.assertEqual(code, 200, path)
        # R32 (vonis Patria 5 Des 2026 ~16:05/16:09 WIB): tombol "Lihat
        # campaign" di kartu Campaign yang jalan + "Lihat funnel" di
        # bawah grafik Status leads + "Lihat database" di kartu Jumlah
        # dan asal database — level 1 biru (.btn-primary).
        self.assertIn("Lihat campaign", body)
        self.assertIn("href='/campaigns'", body)
        self.assertIn("Lihat funnel", body)
        self.assertIn("href='/funnel'", body)
        self.assertIn("Lihat database", body)
        self.assertIn("href='/database'", body)
        # R28 (vonis 5 Des 2026 ~15:56 WIB): keempat kalimat penjelas
        # grafik dihapus — grafik, angka, dan judulnya tetap tampil.
        for kalimat in ("Jalan = status berjalan dan runner-nya hidup.",
                        "Asal = sumber penemu pertama lead (R20).",
                        "Tidak valid = telepon kosong atau tidak lolos "
                        "aturan nomor (R21).",
                        "Warna batang mengikuti warna funnel.",
                        "Belum ada job scrape tercatat di database ini."):
            self.assertNotIn(kalimat, body)


    def test_31_grafik_funnel_di_halaman_funnel(self):
        # R31 — vonis Patria 5 Des 2026 ~16:02 WIB: /funnel menampilkan
        # grafik batang per tahapan di atas tabel (Cold, Warm, Hot,
        # Tunda, Blokir, Tidak valid) dengan angka dari DB nyata dan
        # warna batang mengikuti warna funnel. Tabel per tahapan tetap
        # ada di bawah grafik (tampilan kerja follow-up).
        stages = {r["kategori"]: int(r["j"]) for r in db.query(
            "SELECT kategori, count(*) AS j FROM lead_stages GROUP BY 1")}
        tidak_valid = int(db.query_scalar(
            "SELECT count(*) FROM leads WHERE telepon IS NULL OR telepon='' "
            "OR telepon !~ '^62[0-9]{8,13}$'"))
        total = sum(stages.values())
        code, body = http_get("/funnel")
        self.assertEqual(code, 200)
        self.assertIn("<h3>Grafik funnel</h3>", body)
        self.assertIn(f">{total} lead<", body)

        def nilai(label, penanda):
            awal = body.index(penanda)
            m = re.search(re.escape(label) + r"</span>.*?"
                          r"<span class='g-nilai'>(\d+)</span>",
                          body[awal:], re.S)
            self.assertIsNotNone(m, f"{penanda}:{label}")
            return int(m.group(1))

        for lbl in ("Cold", "Warm", "Hot", "Tunda", "Blokir"):
            self.assertEqual(nilai(lbl, "Grafik funnel"),
                             stages.get(lbl.lower(), 0), lbl)
        self.assertEqual(nilai("Tidak valid", "Grafik funnel"), tidak_valid)
        # Warna batang mengikuti warna funnel.
        for warna in ("background:#007cf7", "background:#ff9412",
                      "background:#800000", "background:#444444"):
            self.assertIn(warna, body)
        # Tabel per tahapan tetap tampil di bawah grafik.
        for judul in ("Tabel Cold Prospect", "Tabel Warm Prospect",
                      "Tabel Hot Prospect", "Tabel Tunda Prospect",
                      "Daftar Blokir"):
            self.assertIn(judul, body)
        self.assertLess(body.index("Grafik funnel"),
                        body.index("Tabel Cold Prospect"))
        # R34 (vonis Patria 5 Des 2026 ~16:17 WIB): strip "Ringkasan
        # funnel" DIHAPUS dari /funnel — varian tanpa persentase +
        # tautan "Lihat database lengkap →" ikut hilang. Grafik +
        # tabel di atas tetap tampil (bukan regresi — produk berubah).
        self.assertNotIn("Ringkasan funnel", body)
        self.assertNotIn("Lihat database lengkap", body)
        self.assertNotIn("Konversi Cold", body)

    def test_32_campaign_dan_akun_dua_kolom(self):
        # R33 — vonis Patria 5 Des 2026 ~16:14 WIB: "Campaign per
        # channel" dan "Akun tertaut aktif" di Dashboard berdampingan
        # dalam grid 2 kolom, supaya tidak memanjang ke bawah.
        # Isi, angka, judul, dan urutan channel TIDAK berubah; tetap
        # angka saja, tanpa batang/grafik. 1 kolom di layar sempit.
        camp_ch = {r["channel"]: int(r["j"]) for r in db.query(
            "SELECT channel, count(*) AS j FROM campaigns GROUP BY 1")}
        per_akun = {r["channel"]: int(r["j"]) for r in db.query(
            "SELECT channel, count(*) AS j FROM akun_operator "
            "WHERE status='aktif' GROUP BY 1")}
        code, body = http_get("/")
        self.assertEqual(code, 200)
        self.assertIn("<div class='grid-dua-channel'>", body)
        self.assertIn(".grid-dua-channel{display:grid;"
                      "grid-template-columns:repeat(2,minmax(0,1fr))",
                      body)
        self.assertIn(".grid-dua-channel{grid-template-columns:1fr}", body)
        # Penanda dipakai dalam bentuk div subjudul lengkap — bukan
        # teks polos: teks polos juga muncul di komentar CSS <style>
        # sehingga body.index() bisa menunjuk ke <style>, bukan ke
        # isi kartu (itu yang membuat run pertama test ini gagal).
        awal = body.index("<div class='grid-dua-channel'>")
        sub_camp = "<div class='subjudul'>Campaign per channel</div>"
        sub_akun = "<div class='subjudul'>Akun tertaut aktif</div>"
        self.assertIn(sub_camp, body[awal:])
        self.assertIn(sub_akun, body[awal:])
        self.assertLess(body.index(sub_camp), body.index(sub_akun))
        self.assertEqual(body.count("<div class='kolom-dua'>"), 2)
        # Angka per channel tetap cocok DB (dihitung dari DB uji).
        label_ch = {"whatsapp": "WhatsApp", "telegram": "Telegram",
                    "messenger": "Messenger", "instagram": "DM Instagram",
                    "threads": "Threads", "linkedin": "LinkedIn",
                    "tiktok": "TikTok"}

        def nilai(label, penanda):
            awal_p = body.index(penanda)
            m = re.search(re.escape(label) + r"</span>.*?"
                          r"<span class='g-nilai'>(\d+)</span>",
                          body[awal_p:], re.S)
            self.assertIsNotNone(m, f"{penanda}:{label}")
            return int(m.group(1))

        for ch, lbl in label_ch.items():
            self.assertEqual(nilai(lbl, "Campaign per channel"),
                             camp_ch.get(ch, 0), f"campaign {ch}")
            self.assertEqual(nilai(lbl, "Akun tertaut aktif"),
                             per_akun.get(ch, 0), f"akun {ch}")
        self.assertEqual(body.count("class='angka-baris'"), 14)

    def test_33_pengaturan_tema_di_pengaturan(self):
        # R35 — vonis Patria 5 Des 2026 ~17:00 WIB: hapus teks header
        # "Tema: Sistem · crm_studio"; pengaturan Tema pindah ke halaman
        # /pengaturan sebagai seksi sendiri, pilihan mengikuti BINDER:
        # Sistem (ikut OS — perilaku lama), Terang, Gelap; default Sistem.
        # Disimpan di localStorage per browser (kunci 'crm-studio-tema'),
        # diterapkan skrip tema di SHELL di semua halaman.
        for jalur in ("/", "/database", "/funnel", "/campaigns",
                      "/pengaturan", "/peta"):
            code, body = http_get(jalur)
            self.assertEqual(code, 200, jalur)
            self.assertNotIn("Tema: Sistem", body, jalur)
            self.assertNotIn("crm_studio", body, jalur)
            self.assertIn("<span class=\"logo\">BINDER</span>"
                          "<span class=\"app-nama\">CRM Studio</span>",
                          body, jalur)
        code, body = http_get("/pengaturan")
        self.assertEqual(code, 200)
        self.assertIn("<h2>Tema</h2>", body)
        self.assertLess(body.index("<h2>Tema</h2>"),
                        body.index("Pengaturan Profile"))
        for nilai in ("sistem", "terang", "gelap"):
            self.assertIn(f"<input type='radio' name='tema' "
                          f"value='{nilai}'>", body)
        self.assertEqual(body.count("type='radio' name='tema'"), 3)
        # Skrip tema di SHELL: baca localStorage, terapkan di semua
        # halaman, dengarkan perubahan OS bila pilihan Sistem.
        self.assertIn("crm-studio-tema", body)
        self.assertIn("window.__crmTemaSet", body)
        self.assertIn("window.__crmTema=function()", body)
        self.assertIn("prefers-color-scheme", body)
        # CSS pilihan tema: label setinggi tombol (min 44px, aturan UI).
        self.assertIn(".tema-pilihan{display:flex;"
                      "flex-direction:column;gap:4px}", body)
        self.assertIn("min-height:44px", body)

    def test_34_header_tabel_database_rata_tengah_tanpa_putus_kata(self):
        # R36 — vonis Patria 5 Des 2026 ~18:19 WIB: baris header tabel
        # /database rata tengah dan kata TIDAK BOLEH terputus di tengah
        # huruf (dulu "Sumber database" jadi "Sumbe/r/databa/se" dan
        # "Kemungkinan kebutuhan" jadi "Kemungkin/an" karena
        # overflow-wrap:anywhere di th). Akar: CSS
        # `.tabel-database th,.tabel-database td{overflow-wrap:anywhere}`
        # + header rata kiri + colgroup Sumber 5% / Kemungkinan 7%
        # terlalu sempit untuk judulnya.
        code, body = http_get("/database")
        self.assertEqual(code, 200)
        # Header rata tengah, tegak tengah, tanpa putus kata; isi sel
        # (td) tetap dibungkus seperti sebelumnya.
        self.assertIn(".tabel-database th{text-align:center;"
                      "vertical-align:middle;overflow-wrap:normal;"
                      "word-break:normal;padding:8px}", body)
        self.assertIn(".tabel-database td{overflow-wrap:anywhere}", body)
        # Semua 14 judul header tampil utuh sebagai kata (boleh pindah
        # baris antar kata, bukan di tengah huruf).
        for judul in ("Nama", "Telepon", "Telp lain", "Alamat", "Email",
                      "Website", "Sosial media", "Kota", "Kategori",
                      "Status", "Campaign", "Skor", "Sumber database",
                      "Kemungkinan kebutuhan"):
            self.assertIn(f"<th>{judul}</th>", body, judul)
        # Colgroup baru (total 100%): Sumber database 8% + Kemungkinan
        # kebutuhan 11% (dilebarkan); diambil dari Website 11%->7%,
        # Alamat 15%->9%, Nama 10%->8%.
        cols = re.findall(r"<col style='width:(\d+)%'>", body)
        self.assertEqual(len(cols), 14)
        self.assertEqual(sum(int(c) for c in cols), 100)
        self.assertEqual(cols, ["8", "7", "5", "9", "6", "7", "6", "5",
                                "8", "6", "9", "5", "8", "11"])

    def test_35_menu_browse_grup(self):
        # R39 — menu browse grup: entri rail "Grup", tiga tab (WhatsApp /
        # Facebook / Telegram); tab Telegram (R40) menampilkan kartu wizard
        # tanpa daftar grup palsu; tautan silang di /cari-lead ada.
        kode, body = http_get("/grup")
        self.assertEqual(kode, 200)
        self.assertIn("title='Grup'", body)
        self.assertIn("WhatsApp", body)
        self.assertIn("Facebook", body)
        self.assertIn("Telegram", body)
        # Daftar grup WA dari sumber live; bila WAHA tidak menjawab, halaman
        # menampilkan pesan jelas (bukan crash) — keduanya diterima di sini;
        # daftar pastinya dibuktikan live di luar suite.
        self.assertTrue("Scrape semua grup WhatsApp" in body
                        or "tidak bisa dimuat" in body)
        kode, body = http_get("/grup?channel=tg")
        self.assertEqual(kode, 200)
        self.assertIn("Grup Telegram — belum disiapkan", body)
        self.assertIn("Buka wizard Telegram", body)
        self.assertIn("/telegram-wizard", body)
        self.assertNotIn("Scrape grup ini", body)
    def test_36_tombol_scrape_grup_label_baru(self):
        # R39b — label tombol per grup kini "Scrape Grup" (bukan
        # "Scrape grup ini"), di tab WA maupun FB; tab Telegram tetap
        # tanpa tombol (kartu wizard R40).
        kode, body = http_get("/grup")
        self.assertEqual(kode, 200)
        self.assertNotIn("Scrape grup ini", body)
        self.assertTrue("Scrape Grup" in body
                        or "tidak bisa dimuat" in body)
        kode, body = http_get("/grup?channel=fb")
        self.assertEqual(kode, 200)
        self.assertNotIn("Scrape grup ini", body)


if __name__ == "__main__":
    unittest.main(verbosity=2)
