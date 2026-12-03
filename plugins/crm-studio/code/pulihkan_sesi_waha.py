#!/usr/bin/env python3
"""Pulihkan sesi WAHA `crm-pilot` sesudah WAHA restart — Fase 5.

Latar (terbukti 30 Nov 2026): registry sesi WAHA hanya di memori — restart
server mengosongkannya walau kredensial auth tersimpan di disk
(`wacrm-work/.sessions/noweb/crm-pilot/`). Sesi harus dibuat ulang
(CREATE + daftarkan webhook + START); kredensial lama dipakai lagi
sehingga TIDAK perlu scan QR ulang bila kredensial masih sah.

  python3 code/pulihkan_sesi_waha.py

Exit: 0 sesi WORKING (atau sudah WORKING), 2 sesi SCAN_QR_CODE
(butuh Patria scan ulang — kredensial tidak lagi sah), 1 gagal lain.
Kunci API dibaca dari code/.env.waha + code/.env.webhook; nilai
tidak pernah dicetak. Stdlib saja.
"""
import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

BASE = Path(__file__).resolve().parent
WAHA_URL = "http://127.0.0.1:3000"
SESSION = "crm-pilot"
WEBHOOK_URL = "http://127.0.0.1:3200/waha/webhook"


def _baca_env(nama_file: str, kunci: str) -> str | None:
    p = BASE / nama_file
    if not p.exists():
        return None
    for line in p.read_text().splitlines():
        if line.startswith(kunci + "="):
            v = line.split("=", 1)[1].strip()
            return v or None
    return None


def _panggil(method: str, path: str, body: dict | None = None,
             key: str = "") -> tuple[int, dict]:
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(
        f"{WAHA_URL}{path}", data=data, method=method,
        headers={"Content-Type": "application/json", "X-Api-Key": key})
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read() or b"{}")
        except Exception:
            return e.code, {"error": f"HTTP {e.code}"}


def main() -> int:
    key = _baca_env(".env.waha", "WAHA_API_KEY")
    if not key:
        print("WAHA_API_KEY tidak ditemukan di code/.env.waha")
        return 1
    hmac = _baca_env(".env.webhook", "WEBHOOK_HMAC_KEY")

    kode, sesi = _panggil("GET", f"/api/sessions/{SESSION}", key=key)
    if kode == 200:
        status = sesi.get("status")
        if status == "WORKING":
            print(f"sesi {SESSION}: sudah WORKING "
                  f"({(sesi.get('me') or {}).get('id') or '-'})")
            return 0
        if status in ("STARTING", "SCAN_QR_CODE"):
            print(f"sesi {SESSION}: sudah ada, status {status} — dibiarkan")
            return 0
        if status == "STOPPED":
            print(f"sesi {SESSION}: STOPPED — mendaftarkan webhook + start ...")
            _daftarkan_webhook(key, hmac)
            return _start_dan_tunggu(key)
        if status == "FAILED":
            print(f"sesi {SESSION}: FAILED — menghapus + membuat ulang ...")
            _panggil("DELETE", f"/api/sessions/{SESSION}", key=key)
            return _buat_ulang(key, hmac)
        print(f"sesi {SESSION}: status tak dikenal {status}")
        return 1
    if kode != 404:
        print(f"GET sesi gagal: HTTP {kode}: {sesi}")
        return 1

    print(f"sesi {SESSION}: tidak ada di registry — membuat ulang ...")
    return _buat_ulang(key, hmac)


def _daftarkan_webhook(key: str, hmac: str | None) -> None:
    if not hmac:
        print("PERINGATAN: WEBHOOK_HMAC_KEY tidak ditemukan — webhook "
              "tidak didaftarkan (balasan masuk tidak sampai ke Studio)")
        return
    kode, r = _panggil("PUT", f"/api/sessions/{SESSION}", {
        "config": {"webhooks": [{
            "url": WEBHOOK_URL,
            "events": ["message", "session.status"],
            "hmac": {"key": hmac},
            "retries": {"delaySeconds": 2, "attempts": 5,
                        "policy": "linear"},
        }]}},
        key=key)
    if kode in (200, 201):
        print(f"webhook {WEBHOOK_URL} didaftarkan ke sesi")
    else:
        print(f"PERINGATAN: daftar webhook gagal HTTP {kode}: {r}")


def _buat_ulang(key: str, hmac: str | None) -> int:
    kode, r = _panggil("POST", "/api/sessions", {"name": SESSION}, key=key)
    if kode not in (200, 201):
        print(f"CREATE sesi gagal: HTTP {kode}: {r}")
        return 1
    print(f"sesi {SESSION}: dibuat (status {r.get('status')})")
    _daftarkan_webhook(key, hmac)
    return _start_dan_tunggu(key)


def _start_dan_tunggu(key: str) -> int:
    kode, r = _panggil("POST", f"/api/sessions/{SESSION}/start", key=key)
    if kode not in (200, 201):
        print(f"START sesi gagal: HTTP {kode}: {r}")
        return 1
    for _ in range(12):
        time.sleep(5)
        kode, sesi = _panggil("GET", f"/api/sessions/{SESSION}", key=key)
        status = sesi.get("status")
        if status == "WORKING":
            print(f"sesi {SESSION}: WORKING "
                  f"({(sesi.get('me') or {}).get('id') or '-'}) — "
                  "kredensial lama dipakai lagi, tanpa scan ulang")
            return 0
        if status == "SCAN_QR_CODE":
            print(f"sesi {SESSION}: SCAN_QR_CODE — kredensial lama tidak "
                  "lagi sah; butuh Patria scan QR baru (nomor khusus)")
            return 2
        if status == "FAILED":
            print(f"sesi {SESSION}: FAILED — lihat log WAHA")
            return 1
    print(f"sesi {SESSION}: status terakhir {status} sesudah 60 detik")
    return 1


if __name__ == "__main__":
    sys.exit(main())
