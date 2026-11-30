#!/usr/bin/env python3
"""Kirim batch pertama Fase 1 via WAHA — Pilot Resto Surabaya #1.
DEFAULT: --dry-run (hanya menampilkan rencana, tidak mengirim).
--send: mengirim 20 pesan dengan pengaman:
  - sesi WAHA `crm-pilot` wajib WORKING (menolak bila SCAN_QR_CODE/STOPPED/FAILED)
  - jam aktif 09:00–20:00 WIB (menolak di luar jam — R4 jam tenang)
  - jeda 120 detik antar kirim; maks 20/hari (batch ini)
  - tiap hasil DICATAT SEGERA per pesan (append) ke data/kirim-pertama-20.log.jsonl
    + data/kirim-pertama-20.sql (INSERT ke tabel messages) — R6 semua tercatat.
  - resume: nomor yang sudah tercatat "terkirim" di log DILEWATI (anti-duplikat).
  - bila sendText timeout/error: cek store WAHA (riwayat chat) apakah pesan
    fromMe dengan isi sama sudah ada — bila ya, catat "terkirim" (bukan gagal).
Penggunaan: python3 code/send_batch.py [--dry-run | --send]
Revisi 30 Nov 2026 13:20 WIB: timeout 30->120 dtk (Baileys lambat di kirim pertama),
pencatatan per-pesan + resume, sesudah crash timeout pada pesan #1 (pesan #1
ternyata SUDAH terkirim — terkonfirmasi di store WAHA — tapi skrip lama crash
tanpa mencatat apa pun).
"""
import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

BASE = Path(__file__).resolve().parent
BATCH_PATH = BASE / "data" / "batch-pertama-20.json"
LOG_PATH = BASE / "data" / "kirim-pertama-20.log.jsonl"
SQL_PATH = BASE / "data" / "kirim-pertama-20.sql"
WAHA_URL = "http://127.0.0.1:3000"
SESSION = "crm-pilot"
WIB = ZoneInfo("Asia/Jakarta")
SEND_TIMEOUT = 120


def read_secret(path: Path, key: str) -> str:
    for line in path.read_text().splitlines():
        if line.startswith(key + "="):
            return line.split("=", 1)[1].strip()
    raise SystemExit(f"{key} tidak ditemukan di {path}")


def waha(method: str, path: str, api_key: str, body: dict | None = None,
         timeout: int = 30) -> tuple[int, dict]:
    req = urllib.request.Request(
        WAHA_URL + path,
        method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"x-api-key": api_key, "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


def esc(s: str) -> str:
    return "'" + s.replace("'", "''") + "'"


def already_in_store(api_key: str, chat_id: str, text: str) -> bool:
    """Cek riwayat chat WAHA: apakah pesan fromMe dengan isi sama sudah ada."""
    try:
        code, msgs = waha("GET", f"/api/{SESSION}/chats/{chat_id}/messages"
                                 "?limit=5&downloadMedia=false", api_key, timeout=15)
        if code != 200 or not isinstance(msgs, list):
            return False
        return any(m.get("fromMe") and m.get("body") == text for m in msgs)
    except Exception:
        return False


def load_sent() -> set:
    sent = set()
    if LOG_PATH.exists():
        for line in LOG_PATH.read_text(encoding="utf-8").splitlines():
            try:
                r = json.loads(line)
            except json.JSONDecodeError:
                continue
            if r.get("status") == "terkirim":
                sent.add(r.get("telepon"))
    return sent


def record(batch: dict, result: dict) -> None:
    with open(LOG_PATH, "a", encoding="utf-8") as f:
        f.write(json.dumps(result, ensure_ascii=False) + "\n")
    msg = next(i["pesan"] for i in batch["items"] if i["no"] == result["no"])
    line = ("INSERT INTO messages (lead_id, campaign_id, arah, isi, channel, status, waktu) "
            "SELECT l.id, c.id, 'keluar', %s, 'whatsapp', %s, %s "
            "FROM leads l, campaigns c WHERE l.telepon = %s AND c.nama = %s;"
            % (esc(msg), esc(result["status"]), esc(result["waktu"]),
               esc(result["telepon"]), esc(batch["campaign"])))
    with open(SQL_PATH, "a", encoding="utf-8") as f:
        f.write(line + "\n")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true", default=True)
    ap.add_argument("--send", action="store_true")
    args = ap.parse_args()
    dry = not args.send

    batch = json.loads(BATCH_PATH.read_text())
    api_key = read_secret(BASE / ".env.waha", "WAHA_API_KEY")

    status, sess = waha("GET", f"/api/sessions/{SESSION}", api_key)
    state = sess.get("status") if isinstance(sess, dict) else None
    print(f"sesi {SESSION}: {state} (HTTP {status})")
    if not dry and state != "WORKING":
        print(f"MENOLAK: sesi belum WORKING ({state}) — pairing dulu, lalu kirim.")
        return 2
    now = datetime.now(WIB)
    if not dry and not (9 <= now.hour < 20):
        print(f"MENOLAK: di luar jam aktif (sekarang {now:%H:%M} WIB, aktif 09:00–20:00).")
        return 2

    sent = load_sent()
    print(f"mode: {'DRY-RUN (tidak mengirim)' if dry else 'KIRIM'} | {len(batch['items'])} pesan | "
          f"jeda 120 detik | jam {now:%H:%M} WIB | sudah terkirim di log: {len(sent)}")
    n_ok = n_fail = n_skip = 0
    for i, item in enumerate(batch["items"], 1):
        chat_id = f"{item['telepon']}@c.us"
        if not dry and item["telepon"] in sent:
            print(f"  [{i:2d}] LEWATI {item['nama']} (sudah terkirim — anti-duplikat)")
            n_skip += 1
            continue
        if dry:
            print(f"  [{i:2d}] DRY {item['nama']} ({chat_id}): {item['pesan'][:60]}...")
            continue
        try:
            code, resp = waha("POST", "/api/sendText", api_key,
                              {"chatId": chat_id, "text": item["pesan"], "session": SESSION},
                              timeout=SEND_TIMEOUT)
            ok = code in (200, 201)
            err = None if ok else f"HTTP {code}"
        except Exception as e:  # timeout / koneksi putus — verifikasi ke store
            print(f"  [{i:2d}] TIMEOUT/ERROR {item['nama']} ({type(e).__name__}) — cek store WAHA...")
            if already_in_store(api_key, chat_id, item["pesan"]):
                code, ok, err = None, True, "respons timeout, terkonfirmasi di store WAHA"
            else:
                code, ok, err = None, False, f"{type(e).__name__}: {e}"
        result = {"no": i, "nama": item["nama"], "telepon": item["telepon"],
                  "status": "terkirim" if ok else "gagal",
                  "waktu": datetime.now(WIB).isoformat(), "http": code}
        if err:
            result["catatan"] = err
        print(f"  [{i:2d}] {'OK' if ok else 'GAGAL'} {item['nama']} (HTTP {code})")
        record(batch, result)
        if ok:
            n_ok += 1
        else:
            n_fail += 1
        if i < len(batch["items"]):
            time.sleep(120)

    if not dry:
        print(f"SELESAI: terkirim {n_ok}, gagal {n_fail}, dilewati (sudah terkirim) {n_skip} "
              f"| tercatat: {LOG_PATH} + {SQL_PATH}")
    return 0 if n_fail == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
