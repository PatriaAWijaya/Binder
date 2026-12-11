#!/usr/bin/env python3
"""Uji /peta Leaflet CRM Studio — stdlib unittest atas DB scratch `crm_studio_test`.

Leaflet 1.9.4 + MarkerCluster 1.5.3 di-vendor di code/static/ (bukan CDN,
R2); /api/peta.geojson dari query yang sama dengan hal_peta(); SVG lama
tetap sebagai fallback. Server uji: instans `studio_server.py` di port
3398 (STUDIO_TOKEN uji; onboarding + sesi diarahkan ke /tmp supaya state
live tidak tersentuh). Jalankan: python3 code/test_peta.py
"""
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
# R19: gerbang lisensi butuh lisensi aktif — uji memakai lisensi sementara
# tier A (kunci throwaway, bukan produksi).
lisensi.pasang_lisensi_uji(tier="A", hari=365)
os.environ["STUDIO_TOKEN"] = "TOKEN-UJI-PETA"
os.environ["STUDIO_ONBOARDING_PATH"] = "/tmp/peta-onboarding.json"
os.environ["STUDIO_SESI_PATH"] = "/tmp/peta-sesi.json"

import crm_db as db  # noqa: E402
from test_fase3 import buat_db_test  # noqa: E402

TEST_DB = "crm_studio_test"
PORT = 3398
URL = f"http://127.0.0.1:{PORT}"
ONB_UJI = Path("/tmp/peta-onboarding.json")
SESI_UJI = Path("/tmp/peta-sesi.json")


def http_get(path: str):
    req = urllib.request.Request(URL + path)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, r.read().decode(), dict(r.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(), dict(e.headers)


def seed() -> dict:
    ids = {}

    def buat_lead(nama, tel, kategori, lat=None, lng=None):
        lid = db.insert_returning_id(
            "INSERT INTO leads (nama, telepon, kota, kategori, "
            "rating, jumlah_ulasan, sumber, mode, skor) VALUES (%s, %s, "
            "'Surabaya', 'restoran', 4.8, 500, 'maps', 'keyword', 70) "
            "RETURNING id" % (db.esc(nama), db.esc(tel)))
        ids[nama] = lid
        db.exec_sql("INSERT INTO lead_stages (lead_id, kategori) VALUES (%s, %s)"
                    % (db.esc(lid), db.esc(kategori)))
        if lat is not None and lng is not None:
            db.exec_sql("UPDATE leads SET latitude = %s, longitude = %s "
                        "WHERE id = %s" % (lat, lng, db.esc(lid)))
        return lid

    # Tiga lead berkoordinat (satu per funnel) + satu tanpa koordinat.
    buat_lead("Resto Peta Cold", "628000000801", "cold", -7.2800, 112.7500)
    buat_lead("Resto Peta Warm", "628000000802", "warm", -7.2700, 112.7600)
    buat_lead("Resto Peta Hot", "628000000803", "hot", -7.2900, 112.7400)
    buat_lead("Resto Peta Tanpa Koordinat", "628000000804", "cold")
    return ids


class TestPeta(unittest.TestCase):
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
        env["STUDIO_TOKEN"] = "TOKEN-UJI-PETA"
        cls.server = subprocess.Popen(
            [sys.executable, str(BASE / "studio_server.py")],
            env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(30):
            try:
                code, _, _ = http_get("/health")
                if code == 200:
                    break
            except Exception:
                time.sleep(0.5)
        else:
            raise SystemExit("studio server uji Peta tidak jalan")

    @classmethod
    def tearDownClass(cls):
        cls.server.terminate()
        cls.server.wait(timeout=10)
        for p in (ONB_UJI, SESI_UJI):
            p.unlink(missing_ok=True)

    def test_01_geojson_tiga_lead_berkoordinat(self):
        code, body, headers = http_get("/api/peta.geojson")
        self.assertEqual(code, 200)
        self.assertIn("application/json", headers.get("Content-Type", ""))
        gj = json.loads(body)
        self.assertEqual(gj["type"], "FeatureCollection")
        feats = gj["features"]
        # Lead tanpa koordinat tidak ikut (3 dari 4).
        self.assertEqual(len(feats), 3)
        kats = {f["properties"]["kategori"] for f in feats}
        self.assertEqual(kats, {"cold", "warm", "hot"})
        for f in feats:
            self.assertEqual(f["geometry"]["type"], "Point")
            lng, lat = f["geometry"]["coordinates"]
            self.assertTrue(-7.30 < lat < -7.26, f"lat di luar Surabaya: {lat}")
            self.assertTrue(112.73 < lng < 112.77, f"lng di luar Surabaya: {lng}")
            for kunci in ("id", "nama", "kota", "kategori"):
                self.assertIn(kunci, f["properties"])

    def test_02_peta_memuat_leaflet_lokal_bukan_cdn(self):
        code, body, _ = http_get("/peta")
        self.assertEqual(code, 200)
        self.assertIn("/static/leaflet/leaflet.js", body)
        self.assertIn("/static/leaflet/leaflet.css", body)
        self.assertIn("/static/peta.js", body)
        self.assertIn("/static/markercluster/leaflet.markercluster.js", body)
        self.assertIn("id='peta-leaflet'", body)
        self.assertIn("id='peta-fallback'", body)
        self.assertIn("3 lead berkoordinat dari 4 total", body)
        for cdn in ("unpkg.com", "cdn.jsdelivr.net", "cdnjs.cloudflare.com",
                    "unpkg", "jsdelivr"):
            self.assertNotIn(cdn, body)

    def test_03_statis_tersaji_dari_studio(self):
        code, body, headers = http_get("/static/leaflet/leaflet.js")
        self.assertEqual(code, 200)
        self.assertIn("Leaflet 1.9.4", body)
        code, body, headers = http_get("/static/leaflet/leaflet.css")
        self.assertEqual(code, 200)
        self.assertIn("text/css", headers.get("Content-Type", ""))
        self.assertIn(".leaflet-pane", body)
        code, body, _ = http_get("/static/peta.js")
        self.assertEqual(code, 200)
        self.assertIn("markerClusterGroup", body)
        self.assertIn("tile.openstreetmap.org", body)
        self.assertIn("OpenStreetMap", body)
        self.assertIn("/api/peta.geojson", body)
        code, body, _ = http_get("/static/markercluster/leaflet.markercluster.js")
        self.assertEqual(code, 200)
        # Anti path traversal: di luar code/static/ -> 404.
        code, _, _ = http_get("/static/../studio_server.py")
        self.assertEqual(code, 404)
        code, _, _ = http_get("/static/%2e%2e/.env")
        self.assertEqual(code, 404)

    def test_04_fallback_svg_tetap_ada(self):
        code, body, _ = http_get("/peta")
        self.assertEqual(code, 200)
        self.assertIn("<svg", body)
        # Tepat 3 titik (satu per lead berkoordinat); lead tanpa koordinat
        # tidak digambar. (Ikon rail menu Peta juga punya <circle> — hitung
        # hanya titik lead yang memakai kutip ganda + r="7".)
        self.assertEqual(body.count('<circle cx="'), 3)
        self.assertIn("id='peta-fallback-catatan'", body)
        # Tabel per kota tetap ada.
        self.assertIn("Per kota", body)

    def test_05_warna_funnel_sama_dengan_svg(self):
        # Vonis 5 Des 2026 ~10:32 WIB: hot = maroon #800000 (bukan
        # hijau), blokir = dark grey #444444 (bukan abu-abu sedang).
        _, body, _ = http_get("/static/peta.js")
        for potong in ('cold: "#007cf7"', 'warm: "#ff9412"',
                       'hot: "#800000"', 'blokir: "#444444"'):
            self.assertIn(potong, body)
        _, body, _ = http_get("/peta")
        for warna in ("#007cf7", "#ff9412", "#800000", "#444444"):
            self.assertIn(warna, body)
        # Warna lama tidak boleh muncul lagi sebagai warna funnel
        # di /peta (hijau di legenda/titik SVG). Catatan: hex #31cf76
        # tetap ada di CSS sebagai token --openbot-success, jadi
        # yang diperiksa adalah pemakaian funnel-nya saja.
        self.assertNotIn('fill="#31cf76"', body)
        self.assertNotIn("color:#31cf76", body)

    def test_06_cluster_ikut_warna_funnel_bukan_default(self):
        # Vonis Patria 5 Des 2026 ~15:49 WIB: cluster MarkerCluster
        # dulu berwarna default berdasarkan JUMLAH isi (hijau/kuning/
        # orange) sehingga tidak cocok dengan legend. Kini warna
        # cluster = funnel mayoritas isinya (seri diputus funnel
        # terpanas hot > warm > cold > blokir), lewat iconCreateFunction
        # + divIcon sendiri (class marker-cluster-funnel), bukan kelas
        # default small/medium/large.
        _, body, _ = http_get("/static/peta.js")
        self.assertIn("iconCreateFunction", body)
        self.assertIn("getAllChildMarkers", body)
        self.assertIn("marker-cluster-funnel", body)
        self.assertIn('var urutan = ["hot", "warm", "cold", "blokir"]', body)
        for potong in ('cold: "#007cf7"', 'warm: "#ff9412"',
                       'hot: "#800000"', 'blokir: "#444444"'):
            self.assertIn(potong, body)
        self.assertNotIn("marker-cluster-small", body)
        self.assertNotIn("marker-cluster-medium", body)
        self.assertNotIn("marker-cluster-large", body)
        # Marker individu membawa kategorinya di options supaya
        # iconCreateFunction bisa menghitung mayoritas.
        self.assertIn("kategori: p.kategori", body)


if __name__ == "__main__":
    unittest.main(verbosity=2)
