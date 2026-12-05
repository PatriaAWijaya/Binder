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


def http_get(path: str, headers: dict | None = None):
    req = urllib.request.Request(URL + path, headers=headers or {})
    with urllib.request.urlopen(req, timeout=15) as r:
        return r.status, r.read().decode()


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


_OPENER = urllib.request.build_opener(_NoRedirect)


def http_post(path: str, data: dict | None = None):
    body = urllib.parse.urlencode(data or {}).encode() if data is not None else b""
    req = urllib.request.Request(URL + path, data=body, method="POST")
    try:
        with _OPENER.open(req, timeout=15) as r:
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
        self.assertFalse(ig["terhubung"])
        self.assertTrue(ig["segera_hadir"])
        self.assertIn("Segera hadir", ig["tampil"])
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
        # Tab DM Instagram: belum terhubung -> lencana "Segera hadir".
        code, body = http_get("/pengaturan?channel=instagram")
        self.assertEqual(code, 200)
        self.assertIn("DM Instagram", body)
        self.assertIn("Segera hadir", body)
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
        self.assertIn("Saya sudah scan", body)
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
        conn = http.client.HTTPConnection("127.0.0.1", PORT, timeout=15)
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
            with urllib.request.urlopen(req, timeout=15) as r:
                code, body = r.status, r.read()
        except urllib.error.HTTPError as e:
            code, body = e.code, e.read()
        self.assertIn(code, (200, 503))
        if code == 503:
            self.assertIn("Kode QR", body.decode())


if __name__ == "__main__":
    unittest.main(verbosity=2)
