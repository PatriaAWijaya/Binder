#!/usr/bin/env python3
"""Uji lisensi tahunan CRM Studio (R19) — stdlib unittest.

Mencakup: Ed25519 murni-Python (vektor RFC 8032 + silang OpenSSL),
format kode, verifikasi (valid/palsu/kedaluwarsa/dicabut), penyimpanan
mode 600, status (termasuk owner bypass + dashboard tetap terbaca
saat kedaluwarsa), guard MCP (tanpa kode tool ditolak, dengan kode
tool jalan), serta harga + batas tier final.

Tidak menyentuh DB live: uji MCP memakai DB scratch crm_studio_test
(dibangun ulang tiap run). Jalankan: python3 code/test_lisensi.py
"""
import json
import os
import stat
import subprocess
import sys
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE))
os.environ["CRM_DB_NAME"] = "crm_studio_test"

import lisensi  # noqa: E402
import crm_db as db  # noqa: E402

TEST_DB = "crm_studio_test"


def su_psql(sql: str, dbname: str = "postgres") -> None:
    r = subprocess.run(["su", "postgres", "-c",
                        f"psql -v ON_ERROR_STOP=1 -d {dbname}"],
                       input=sql, text=True, capture_output=True)
    if r.returncode != 0:
        raise SystemExit(f"su psql gagal: {r.stderr}")


def buat_db_test() -> None:
    su_psql(f"DROP DATABASE IF EXISTS {TEST_DB};")
    su_psql(f"CREATE DATABASE {TEST_DB} OWNER crm_studio;")
    su_psql("CREATE EXTENSION IF NOT EXISTS vector;", dbname=TEST_DB)
    for nama in ("001_schema_fase1.sql", "002_fase2.sql", "003_fase3.sql",
                 "004_fase5.sql", "005_media.sql", "006_multiakun.sql",
                 "007_fase4.sql", "008_b5.sql", "009_tunda.sql"):
        env = dict(os.environ, PGPASSWORD=db.read_password())
        r = subprocess.run(["psql", "-h", "127.0.0.1", "-U", "crm_studio",
                            "-d", TEST_DB, "-v", "ON_ERROR_STOP=1",
                            "-f", str(BASE / "sql" / nama)],
                           env=env, text=True, capture_output=True)
        if r.returncode != 0:
            raise SystemExit(f"skema {nama} gagal di DB test: {r.stderr}")


SEED_UJI = bytes.fromhex(
    "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60")


class TestEd25519(unittest.TestCase):
    def test_vektor_rfc8032_1(self):
        # RFC 8032 §7.1 TEST 1: seed -> kunci publik + tanda tangan pesan kosong.
        pk = lisensi._kunci_publik_dari_seed(SEED_UJI)
        self.assertEqual(
            pk.hex(),
            "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a")
        sig = lisensi.tanda_tangani(SEED_UJI, b"")
        self.assertEqual(
            sig.hex(),
            "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e06522490155"
            "5fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b")
        self.assertTrue(lisensi.verifikasi_tanda_tangan(pk, b"", sig))

    def test_tolak_pesan_dan_sig_beda(self):
        pk = lisensi._kunci_publik_dari_seed(SEED_UJI)
        sig = lisensi.tanda_tangani(SEED_UJI, b"pesan asli")
        self.assertFalse(lisensi.verifikasi_tanda_tangan(pk, b"pesan lain", sig))
        rusak = sig[:-1] + bytes([sig[-1] ^ 1])
        self.assertFalse(lisensi.verifikasi_tanda_tangan(pk, b"pesan asli", rusak))

    def test_silang_openssl(self):
        # Kunci OpenSSL -> tanda tangan OpenSSL diverifikasi modul ini,
        # dan sebaliknya (membuktikan implementasi murni-Python ini standar).
        tmp = Path(tempfile.mkdtemp())
        subprocess.run(["openssl", "genpkey", "-algorithm", "ED25519",
                        "-out", str(tmp / "priv.pem")], check=True,
                       capture_output=True)
        der = subprocess.run(["openssl", "pkey", "-in", str(tmp / "priv.pem"),
                              "-outform", "DER"], check=True,
                             capture_output=True).stdout
        seed = der[-32:]
        pk_der = subprocess.run(["openssl", "pkey", "-in", str(tmp / "priv.pem"),
                                 "-pubout", "-outform", "DER"], check=True,
                                capture_output=True).stdout
        pk = pk_der[-32:]
        self.assertEqual(lisensi._kunci_publik_dari_seed(seed), pk)
        (tmp / "pesan.txt").write_bytes(b"pesan lintas openssl")
        subprocess.run(["openssl", "pkeyutl", "-sign", "-inkey",
                        str(tmp / "priv.pem"), "-rawin", "-in",
                        str(tmp / "pesan.txt"), "-out", str(tmp / "sig.bin")],
                       check=True, capture_output=True)
        sig_ossl = (tmp / "sig.bin").read_bytes()
        self.assertTrue(lisensi.verifikasi_tanda_tangan(
            pk, b"pesan lintas openssl", sig_ossl))
        sig_saya = lisensi.tanda_tangani(seed, b"pesan lintas openssl")
        (tmp / "sig_saya.bin").write_bytes(sig_saya)
        subprocess.run(["openssl", "pkey", "-in", str(tmp / "priv.pem"),
                        "-pubout", "-out", str(tmp / "pub.pem")], check=True,
                       capture_output=True)
        r = subprocess.run(["openssl", "pkeyutl", "-verify", "-pubin",
                            "-inkey", str(tmp / "pub.pem"), "-rawin", "-in",
                            str(tmp / "pesan.txt"), "-sigfile",
                            str(tmp / "sig_saya.bin")], capture_output=True)
        self.assertEqual(r.returncode, 0)


class TestFormatKode(unittest.TestCase):
    def setUp(self):
        self.info = lisensi.pasang_lisensi_uji(tier="B", hari=365)

    def test_buat_urai_verifikasi(self):
        kode = self.info["kode"]
        self.assertTrue(kode.startswith("CRM-B-"))
        self.assertNotIn("0", kode.split("-", 2)[2])
        self.assertNotIn("O", kode.split("-", 2)[2])
        self.assertNotIn("1", kode.split("-", 2)[2])
        self.assertNotIn("I", kode.split("-", 2)[2])
        info = lisensi.urai_kode(kode)
        self.assertEqual(info["tier"], "B")
        self.assertEqual(info["client_id"], "uji-lisensi")
        ok, payload = lisensi.verifikasi_kode(kode)
        self.assertTrue(ok)
        self.assertEqual(payload["tier"], "B")

    def test_kode_rusak_ditolak(self):
        kode = self.info["kode"]
        rusak = kode[:-4] + "AAAA"
        ok, alasan = lisensi.verifikasi_kode(rusak)
        self.assertFalse(ok)
        self.assertEqual(alasan, "palsu")
        self.assertFalse(lisensi.verifikasi_kode("bukan kode")[0])
        self.assertFalse(lisensi.verifikasi_kode("")[0])

    def test_universal_tanpa_kedaluwarsa(self):
        seed = bytes.fromhex("11" * 32)
        pk = lisensi._kunci_publik_dari_seed(seed)
        os.environ["CRM_LICENCE_PUBKEY"] = pk.hex()
        hari_ini = date(2026, 12, 4)
        kode = lisensi.buat_kode(seed, "UNIVERSAL", "patria-owner",
                                 hari_ini, None)
        info = lisensi.urai_kode(kode)
        self.assertEqual(info["tier"], "UNIVERSAL")
        self.assertIsNone(info["kedaluwarsa"])
        self.assertTrue(lisensi.verifikasi_kode(kode)[0])

    def test_kunci_produksi_tertanam(self):
        # Kunci publik produksi HARUS tertanam di modul (bukan kosong) —
        # kalau kosong, validasi kode klien nyata gagal total.
        self.assertEqual(len(bytes.fromhex(lisensi.KUNCI_PUBLIK_HEX)), 32)
        jalur_univ = Path(BASE / ".lisensi_universal")
        if not jalur_univ.exists():
            self.skipTest("berkas kode universal produksi tidak ada "
                          "(bukan di mesin produksi)")
        kode_univ = jalur_univ.read_text().strip()
        os.environ.pop("CRM_LICENCE_PUBKEY", None)
        ok, info = lisensi.verifikasi_kode(kode_univ)
        self.assertTrue(ok, "kode universal produksi tidak terverifikasi "
                        "dengan kunci publik yang tertanam")
        self.assertEqual(info["tier"], "UNIVERSAL")


class TestStatus(unittest.TestCase):
    def test_tanpa_kode(self):
        with tempfile.TemporaryDirectory() as d:
            os.environ["CRM_LICENCE_FILE"] = str(Path(d) / "kosong.env")
            st = lisensi.status_lisensi()
            self.assertFalse(st["aktif"])
            self.assertEqual(st["alasan"], "tidak-ada")
            self.assertTrue(lisensi.halaman_aktivasi_perlu(st))
            self.assertFalse(lisensi.dashboard_boleh_dibaca(st))

    def test_owner_bypass_tanpa_kode(self):
        with tempfile.TemporaryDirectory() as d:
            os.environ["CRM_LICENCE_FILE"] = str(Path(d) / "kosong.env")
            st = lisensi.status_lisensi(akun_sesi="patria")
            self.assertTrue(st["aktif"])
            self.assertEqual(st["tier"], "UNIVERSAL")
            self.assertEqual(st["alasan"], "owner")
            self.assertFalse(lisensi.halaman_aktivasi_perlu(st))
            st2 = lisensi.status_lisensi(akun_sesi="klien-lain")
            self.assertFalse(st2["aktif"])

    def test_aktif_dan_pengingat(self):
        lisensi.pasang_lisensi_uji(tier="A", hari=20)
        st = lisensi.status_lisensi()
        self.assertTrue(st["aktif"])
        self.assertEqual(st["tier"], "A")
        self.assertEqual(st["batas_akun"], 10)
        self.assertEqual(st["sisa_hari"], 20)
        self.assertTrue(st["perlu_perpanjang"])

    def test_kedaluwarsa_kunci_tool_tapi_dashboard_terbaca(self):
        lisensi.pasang_lisensi_uji(tier="C", hari=-1)
        st = lisensi.status_lisensi()
        self.assertFalse(st["aktif"])
        self.assertEqual(st["alasan"], "kedaluwarsa")
        self.assertEqual(st["tier"], "C")
        self.assertFalse(lisensi.halaman_aktivasi_perlu(st))
        self.assertTrue(lisensi.dashboard_boleh_dibaca(st))

    def test_simpan_kode_mode_600(self):
        info = lisensi.pasang_lisensi_uji(tier="B", hari=365)
        with tempfile.TemporaryDirectory() as d:
            jalur = Path(d) / ".env.licence"
            os.environ["CRM_LICENCE_FILE"] = str(jalur)
            st = lisensi.simpan_kode(info["kode"])
            self.assertTrue(st["aktif"])
            self.assertEqual(stat.S_IMODE(jalur.stat().st_mode), 0o600)
            self.assertEqual(lisensi.baca_kode(), info["kode"])
        with self.assertRaises(ValueError):
            lisensi.simpan_kode("CRM-B-AAAA")

    def test_blocklist_menolak(self):
        info = lisensi.pasang_lisensi_uji(tier="B", hari=365)
        nonce = lisensi.urai_kode(info["kode"])["nonce"]
        import lisensi_blocklist as bl
        lama = list(bl.NONCE_DICABUT)
        bl.NONCE_DICABUT.append(nonce)
        try:
            ok, alasan = lisensi.verifikasi_kode(info["kode"])
            self.assertFalse(ok)
            self.assertEqual(alasan, "dicabut")
        finally:
            bl.NONCE_DICABUT[:] = lama

    def test_harga_dan_batas_tier_final(self):
        self.assertEqual(lisensi.HARGA, {"C": 600000, "B": 1000000,
                                         "A": 1500000})
        # Vonis 5 Des 2026: batas PER CHANNEL; UNIVERSAL setara Tier A.
        self.assertEqual(lisensi.TIER_BATAS, {"C": 1, "B": 5, "A": 10,
                                              "UNIVERSAL": 10})


class TestGuardMCP(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        buat_db_test()

    def _jalankan_mcp(self, env: dict):
        # env = dict LENGKAP untuk proses anak (dibangun pemanggil).
        proc = subprocess.Popen([sys.executable, str(BASE / "mcp_server.py")],
                                stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                text=True, env=env)
        return proc

    def _kirim(self, proc, obj):
        proc.stdin.write(json.dumps(obj) + "\n")
        proc.stdin.flush()
        return json.loads(proc.stdout.readline())

    def test_tanpa_kode_tools_call_ditolak(self):
        with tempfile.TemporaryDirectory() as d:
            # Env bersih: TANPA kunci uji dari test lain di proses ini.
            env = dict(os.environ)
            env.pop("CRM_LICENCE_PUBKEY", None)
            env["CRM_LICENCE_FILE"] = str(Path(d) / "kosong.env")
            proc = self._jalankan_mcp(env)
            try:
                r = self._kirim(proc, {"jsonrpc": "2.0", "id": 1,
                                       "method": "initialize", "params": {
                                           "protocolVersion": "2024-11-05",
                                           "capabilities": {},
                                           "clientInfo": {"name": "t",
                                                          "version": "0"}}})
                self.assertIn("result", r)
                self.assertEqual(r["result"]["serverInfo"]["name"], "crm-studio")
                self.assertEqual(r["result"]["serverInfo"]["version"], "0.7.1")
                r = self._kirim(proc, {"jsonrpc": "2.0", "id": 2,
                                       "method": "tools/list"})
                # R40: 36 -> 39 (+1 scrape_telegram_group).
                self.assertEqual(len(r["result"]["tools"]), 39)
                r = self._kirim(proc, {"jsonrpc": "2.0", "id": 3,
                                       "method": "tools/call", "params": {
                                           "name": "campaign_stats",
                                           "arguments": {}}})
                self.assertTrue(r["result"]["isError"])
                teks = r["result"]["content"][0]["text"]
                self.assertIn("lisensi", teks.lower())
            finally:
                proc.stdin.close()
                proc.wait(timeout=10)

    def test_dengan_kode_tools_call_jalan(self):
        info = lisensi.pasang_lisensi_uji(tier="B", hari=365)
        env = dict(os.environ, CRM_LICENCE_FILE=info["berkas"],
                   CRM_LICENCE_PUBKEY=os.environ["CRM_LICENCE_PUBKEY"])
        proc = self._jalankan_mcp(env)
        try:
            self._kirim(proc, {"jsonrpc": "2.0", "id": 1, "method": "initialize",
                               "params": {"protocolVersion": "2024-11-05",
                                          "capabilities": {},
                                          "clientInfo": {"name": "t",
                                                         "version": "0"}}})
            r = self._kirim(proc, {"jsonrpc": "2.0", "id": 2, "method": "tools/call",
                                   "params": {"name": "campaign_stats",
                                              "arguments": {}}})
            self.assertFalse(r["result"].get("isError", False))
            isi = json.loads(r["result"]["content"][0]["text"])
            self.assertIn("campaigns", isi)

        finally:
            proc.stdin.close()
            proc.wait(timeout=10)

    def test_kode_kedaluwarsa_tools_call_ditolak(self):
        info = lisensi.pasang_lisensi_uji(tier="C", hari=-1)
        env = dict(os.environ, CRM_LICENCE_FILE=info["berkas"],
                   CRM_LICENCE_PUBKEY=os.environ["CRM_LICENCE_PUBKEY"])
        proc = self._jalankan_mcp(env)
        try:
            self._kirim(proc, {"jsonrpc": "2.0", "id": 1, "method": "initialize",
                               "params": {"protocolVersion": "2024-11-05",
                                          "capabilities": {},
                                          "clientInfo": {"name": "t",
                                                         "version": "0"}}})
            r = self._kirim(proc, {"jsonrpc": "2.0", "id": 2, "method": "tools/call",
                                   "params": {"name": "campaign_stats",
                                              "arguments": {}}})
            self.assertTrue(r["result"]["isError"])
            self.assertIn("kedaluwarsa",
                          r["result"]["content"][0]["text"].lower())
        finally:
            proc.stdin.close()
            proc.wait(timeout=10)


if __name__ == "__main__":
    unittest.main(verbosity=2)
