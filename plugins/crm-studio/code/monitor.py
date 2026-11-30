#!/usr/bin/env python3
"""Monitoring CRM Studio — Fase 5.

Satu pass pemeriksaan (Postgres, sesi WAHA, webhook, Studio, kesegaran
backup, pemakaian caps, ruang disk). Menulis:
  code/data/monitor-status.json — status terakhir per komponen + waktu WIB
  code/data/alerts.jsonl        — satu baris per ALERT (transisi status saja)

Alert hanya saat transisi ok -> fail (dan satu baris pemulihan fail -> ok)
supaya run berulang tidak membanjiri log. Monitor TIDAK me-restart
layanan sendiri — restart adalah tugas start-crm-studio.sh / operator.

  python3 code/monitor.py --check   (exit 0 semua ok, 1 ada WARNING/CRITICAL)

Stdlib saja. Kredensial hanya dibaca (nilai tidak pernah dicetak).
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import urllib.request
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))

import crm_db as db  # noqa: E402

WIB = ZoneInfo("Asia/Jakarta")
BASE = Path(__file__).resolve().parent
STATUS_PATH = BASE / "data" / "monitor-status.json"
ALERTS_PATH = BASE / "data" / "alerts.jsonl"
BACKUP_DIR = BASE / "data" / "backups"
WAHA_URL = "http://127.0.0.1:3000"
SESSION = "crm-pilot"


def _sekarang() -> str:
    return datetime.now(WIB).isoformat(timespec="seconds")


def _http_get(url: str, timeout: int = 5) -> tuple[int | None, str]:
    try:
        with urllib.request.urlopen(url, timeout=timeout) as r:
            return r.status, r.read().decode(errors="replace")
    except Exception as e:  # noqa: BLE001
        return None, f"{type(e).__name__}: {e}"


def _waha_status() -> dict:
    key = None
    p = BASE / ".env.waha"
    if p.exists():
        for line in p.read_text().splitlines():
            if line.startswith("WAHA_API_KEY="):
                key = line.split("=", 1)[1].strip()
    if not key:
        return {"ok": False, "level": "CRITICAL",
                "detail": "WAHA_API_KEY tidak ditemukan di code/.env.waha"}
    req = urllib.request.Request(
        f"{WAHA_URL}/api/sessions/{SESSION}",
        headers={"x-api-key": key})
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            data = json.loads(r.read() or b"{}")
    except Exception as e:  # noqa: BLE001
        return {"ok": False, "level": "CRITICAL",
                "detail": f"API sesi tidak menjawab: {type(e).__name__}: {e}"}
    status = data.get("status")
    me = (data.get("me") or {}).get("id") or "-"
    if status == "WORKING":
        return {"ok": True, "level": "OK",
                "detail": f"sesi {SESSION} WORKING ({me})"}
    return {"ok": False, "level": "CRITICAL",
            "detail": f"sesi {SESSION} berstatus {status} (bukan WORKING)"}


def cek_semua() -> dict:
    hasil = {}
    # Postgres
    r = subprocess.run(["pg_isready"], text=True, capture_output=True)
    if r.returncode == 0:
        try:
            n = int(db.query_scalar("SELECT count(*) FROM leads"))
            hasil["postgres"] = {"ok": True, "level": "OK",
                                 "detail": f"menerima koneksi, {n} lead"}
        except SystemExit as e:
            hasil["postgres"] = {"ok": False, "level": "CRITICAL",
                                 "detail": f"koneksi DB gagal: {e}"}
    else:
        hasil["postgres"] = {"ok": False, "level": "CRITICAL",
                             "detail": "pg_isready gagal (Postgres tidak jalan)"}
    # WAHA sesi
    hasil["waha_sesi"] = _waha_status()
    # Webhook
    kode, _ = _http_get("http://127.0.0.1:3200/health")
    hasil["webhook"] = ({"ok": True, "level": "OK", "detail": "health 200"}
                        if kode == 200 else
                        {"ok": False, "level": "WARNING",
                         "detail": f"health tidak 200 (kode {kode})"})
    # Studio
    kode, _ = _http_get("http://127.0.0.1:3300/health")
    hasil["studio"] = ({"ok": True, "level": "OK", "detail": "health 200"}
                       if kode == 200 else
                       {"ok": False, "level": "WARNING",
                        "detail": f"health tidak 200 (kode {kode})"})
    # Backup (kesegaran <36 jam)
    terbaru = None
    if BACKUP_DIR.exists():
        dumps = sorted(BACKUP_DIR.glob("crm_studio-*.dump"),
                       key=lambda p: p.stat().st_mtime, reverse=True)
        if dumps:
            terbaru = dumps[0]
    if terbaru:
        umur_jam = ((datetime.now(WIB).timestamp() - terbaru.stat().st_mtime)
                    / 3600)
        hasil["backup"] = ({"ok": True, "level": "OK",
                            "detail": f"{terbaru.name} ({umur_jam:.1f} jam lalu)"}
                           if umur_jam < 36 else
                           {"ok": False, "level": "WARNING",
                            "detail": f"backup terakhir {umur_jam:.1f} jam lalu"})
    else:
        hasil["backup"] = {"ok": False, "level": "WARNING",
                           "detail": "belum ada backup di data/backups/"}
    # Caps (pemakaian hari ini vs cap)
    try:
        import caps as caps_mod
        info = caps_mod.boleh_kirim("whatsapp")
        persen = (100 * info["terpakai"] / max(info["cap"], 1))
        if not info["boleh"]:
            hasil["caps"] = {"ok": False, "level": "WARNING",
                             "detail": f"whatsapp {info['terpakai']}/{info['cap']} "
                                       f"({persen:.0f}%) — cap tercapai"}
        elif persen >= 80:
            hasil["caps"] = {"ok": True, "level": "WARNING",
                             "detail": f"whatsapp {info['terpakai']}/{info['cap']} "
                                       f"({persen:.0f}%) hari ini — mendekati cap"}
        else:
            hasil["caps"] = {"ok": True, "level": "OK",
                             "detail": f"whatsapp {info['terpakai']}/{info['cap']} hari ini"}
    except SystemExit as e:
        hasil["caps"] = {"ok": False, "level": "WARNING",
                         "detail": f"cek caps gagal: {e}"}
    # Disk
    try:
        du = shutil.disk_usage(BASE)
        persen_kosong = 100 * du.free / du.total
        hasil["disk"] = ({"ok": True, "level": "OK",
                          "detail": f"kosong {du.free // (1024**3)} GB "
                                    f"({persen_kosong:.0f}%)"}
                         if persen_kosong >= 10 else
                         {"ok": False, "level": "WARNING",
                          "detail": f"ruang kosong tinggal {persen_kosong:.1f}%"})
    except Exception as e:  # noqa: BLE001
        hasil["disk"] = {"ok": False, "level": "WARNING",
                         "detail": f"cek disk gagal: {e}"}
    return hasil


def simpan(hasil: dict) -> list[dict]:
    """Tulis status + alert transisi. Return daftar alert baru."""
    lama = {}
    if STATUS_PATH.exists():
        try:
            lama = json.loads(STATUS_PATH.read_text()).get("komponen", {})
        except Exception:
            lama = {}
    alert_baru = []
    for nama, cek in hasil.items():
        dulu = (lama.get(nama) or {}).get("ok")
        if dulu is not None and dulu != cek["ok"]:
            level = cek["level"] if not cek["ok"] else "PEMULIHAN"
            alert_baru.append({"waktu": _sekarang(), "level": level,
                               "komponen": nama, "detail": cek["detail"]})
        elif dulu is None and not cek["ok"]:
            alert_baru.append({"waktu": _sekarang(), "level": cek["level"],
                               "komponen": nama, "detail": cek["detail"]})
    if alert_baru:
        with open(ALERTS_PATH, "a", encoding="utf-8") as f:
            for a in alert_baru:
                f.write(json.dumps(a, ensure_ascii=False) + "\n")
    STATUS_PATH.write_text(json.dumps(
        {"waktu": _sekarang(), "komponen": hasil}, ensure_ascii=False, indent=2))
    return alert_baru


def main() -> int:
    ap = argparse.ArgumentParser(description="Monitoring CRM Studio")
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    hasil = cek_semua()
    alert_baru = simpan(hasil)
    terburuk = "OK"
    for nama, cek in hasil.items():
        print(f"{nama}: {cek['level']} — {cek['detail']}")
        if cek["level"] == "CRITICAL":
            terburuk = "CRITICAL"
        elif cek["level"] == "WARNING" and terburuk != "CRITICAL":
            terburuk = "WARNING"
    for a in alert_baru:
        print(f"ALERT [{a['level']}] {a['komponen']}: {a['detail']}")
    if not args.check:
        print("jalankan dengan --check untuk pemeriksaan terjadwal")
    return 0 if terburuk == "OK" else 1


if __name__ == "__main__":
    sys.exit(main())
