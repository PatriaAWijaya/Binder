#!/usr/bin/env python3
"""Pasang MESSENGER_APP_SECRET ke code/.env.messenger dari stdin.

Pola aman (lihat ~/AGENTS.md, pelajaran 17 Nov 2026): nilai secret TIDAK
pernah lewat chat, argumen, env, atau log. Patria menyimpan secret ke file
mode 600 di MacBook, lalu installer ini membaca lewat stdin:

  python3 ~/workspace/mac_ssh_auth.py "cat ~/.messenger_app_secret" \\
      | python3 code/install_messenger_secret_from_mac.py

Installer memvalidasi (tidak kosong, 32 karakter hex seperti App Secret
Meta), menulis/mengganti baris MESSENGER_APP_SECRET di .env.messenger
(mode 600), dan hanya mencetak status — TIDAK PERNAH mencetak nilai.
Sesudah ini, restart webhook_server.py agar secret terbaca (dibaca sekali
saat import).
"""
import re
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent
ENV_PATH = BASE / ".env.messenger"


def main() -> int:
    secret = sys.stdin.read().strip()
    if not secret:
        print("GAGAL: stdin kosong — tidak ada secret yang dibaca", file=sys.stderr)
        return 1
    if len(secret) != 32 or not re.fullmatch(r"[0-9a-fA-F]{32}", secret):
        print(f"GAGAL: format secret tidak dikenali "
              f"(panjang {len(secret)}, diharapkan 32 karakter hex)",
              file=sys.stderr)
        return 1
    lines = []
    if ENV_PATH.exists():
        lines = [l for l in ENV_PATH.read_text().splitlines()
                 if not l.startswith("MESSENGER_APP_SECRET=")]
    lines.append("MESSENGER_APP_SECRET=" + secret)
    ENV_PATH.write_text("\n".join(lines) + "\n")
    ENV_PATH.chmod(0o600)
    print("OK: MESSENGER_APP_SECRET tersimpan di code/.env.messenger (mode 600)")
    print("Langkah berikut: restart webhook_server.py agar secret terbaca")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
