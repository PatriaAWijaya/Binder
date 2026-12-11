#!/usr/bin/env python3
"""Uji handshake verifikasi webhook Messenger seperti yang dilakukan Meta.

Membaca MESSENGER_VERIFY_TOKEN dari code/.env.messenger (tidak pernah
dicetak), lalu:
  1. GET /messenger/webhook?hub.mode=subscribe&hub.verify_token=<token>
     &hub.challenge=TEST123  -> harus 200 + body TEST123.
  2. GET yang sama dengan token salah -> harus 403.
Jalankan sesudah webhook_server.py (re)start.
"""
import sys
import urllib.request
import urllib.error
from pathlib import Path

BASE = Path(__file__).resolve().parent


def baca_verify() -> str:
    for line in (BASE / ".env.messenger").read_text().splitlines():
        if line.startswith("MESSENGER_VERIFY_TOKEN="):
            return line.split("=", 1)[1].strip()
    return ""


def get(url: str):
    try:
        with urllib.request.urlopen(url, timeout=10) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


def main() -> int:
    token = baca_verify()
    if not token:
        print("GAGAL: MESSENGER_VERIFY_TOKEN tidak ada di .env.messenger")
        return 1
    ok = True
    s, b = get("http://127.0.0.1:3200/messenger/webhook"
               "?hub.mode=subscribe&hub.verify_token=" + token +
               "&hub.challenge=TEST123")
    print(f"token benar: HTTP {s} body={b!r}")
    ok = ok and s == 200 and b == "TEST123"
    s, b = get("http://127.0.0.1:3200/messenger/webhook"
               "?hub.mode=subscribe&hub.verify_token=SALAH"
               "&hub.challenge=TEST123")
    print(f"token salah: HTTP {s} body={b!r}")
    ok = ok and s == 403
    print("HASIL: LOLOS" if ok else "HASIL: GAGAL")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
