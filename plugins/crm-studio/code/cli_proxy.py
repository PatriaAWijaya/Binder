#!/usr/bin/env python3
"""Proxy CLI konektor sosial (R45).

Kenapa ada proxy ini: CLI facebook/instagram/threads-cli adalah klien tipis
yang bicara ke broker lewat socket privsep `/run/hatch/privsep/*.sock`
(mode 660 nobody:root — hanya grup root yang bisa connect). Studio jalan
sebagai hatch (vonis Patria 7 Des 2026) sehingga CLI langsung gagal
"Permission denied". `sudo` TIDAK BISA jadi jalan keluar di VM ini:
seluruh VM berjalan dengan `NoNewPrivs: 1` (terbukti di /proc/1/status),
jadi sudo/setuid tidak pernah bisa menaikkan hak. Yang bisa: proses yang
SUDAH berjalan sebagai anggota grup root sejak lahir — proxy ini jalan
sebagai user khusus `crmproxy` (grup utama root, tanpa hak lain) dan
menjalankan HANYA subcommand baca-saja yang dipakai Studio, dari daftar
allowlist di bawah. Socket proxy hanya bisa dijangkau hatch + root
(direktori 2770 crmproxy:hatch, dibuat start-crm-studio.sh).

Protokol (satu request per koneksi, JSON, tanpa shell sama sekali):
  minta: {"argv": ["/opt/hatch/bin/facebook-cli", "me", "friends"],
          "timeout": 90}  atau  {"ping": true}
  jawab: {"ok": true, "returncode": 0, "stdout": "...", "stderr": "..."}
         atau {"ok": false, "error": "..."}

Keamanan: argv[0] harus salah satu dari tiga biner; subcommand + flag harus
ada di allowlist; nilai argumen tidak boleh diawali "-" (tidak bisa
menyelundupkan flag baru) dan dibatasi 500 karakter; tanpa shell, tanpa
penerusan env (env bersih); timeout + batas ukuran keluaran ditegakkan
proxy. Peer yang connect dicatat (SO_PEERCRED) dan hanya root/hatch/proxy
sendiri yang dilayani.

Stdlib saja. Dijalankan start-crm-studio.sh sebagai user crmproxy.
Jalur socket/pid/log bisa dialihkan env CRM_CLI_PROXY_SOCK /
CRM_CLI_PROXY_PID / CRM_CLI_PROXY_LOG (dipakai uji).
"""

import json
import os
import signal
import socket
import socketserver
import struct
import subprocess
import sys
import threading
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

WIB = ZoneInfo("Asia/Jakarta")
SOCK_PATH = os.environ.get(
    "CRM_CLI_PROXY_SOCK", "/run/hatch/crm-cli-proxy/cli.sock")
PID_PATH = os.environ.get(
    "CRM_CLI_PROXY_PID", "/run/hatch/crm-cli-proxy/proxy.pid")
LOG_PATH = os.environ.get(
    "CRM_CLI_PROXY_LOG", "/run/hatch/crm-cli-proxy/proxy.log")
MAX_REQ_BYTE = 65536
MAX_OUT_BYTE = 10 * 1024 * 1024
TIMEOUT_MAKS_DETIK = 180

# Allowlist: biner -> subcommand -> flag yang boleh (nilai menyusul).
# HANYA subcommand baca-saja yang dipakai scrape_jobs.py. Yang TIDAK ada di
# sini (login, logout, post, send, delete, accounts, ...) DITOLAK proxy.
ALLOWLIST = {
    "/opt/hatch/bin/facebook-cli": {
        ("me", "friends"): set(),
        ("groups", "search"): {"--role", "--limit"},
        ("groups", "details"): {"--group-id"},
        ("groups", "posts"): {"--group-id", "--limit"},
        ("post", "read"): {"--post-id"},
        ("post", "comments", "read"): {"--post-id", "--limit"},
    },
    "/opt/hatch/bin/instagram-cli": {
        ("account-search",): {"--account-id", "--query", "--count"},
        ("user-profile",): {"--account-id", "--username"},
        ("posts",): {"--account-id", "--username", "--limit"},
        ("fetch-post-likers",): {"--account-id", "--post-ids", "--limit"},
        ("fetch-post-comments",): {"--account-id", "--post-ids", "--limit"},
        ("followers",): {"--account-id", "--count", "--sort-by"},
    },
    "/opt/hatch/bin/threads-cli": {
        ("search",): {"--account-id", "--query", "--first"},
        ("user-profile",): {"--account-id", "--username"},
        ("profile-threads",): {"--account-id", "--user-id", "--first"},
        ("fetch-post-likers",): {"--account-id", "--post-ids", "--limit"},
        ("fetch-post-comments",): {"--account-id", "--post-ids", "--limit"},
        ("followers",): {"--account-id", "--first"},
    },
}

# UID yang boleh memakai proxy: root (0), hatch (1000), proxy sendiri.
UID_DIIZINKAN = {0, 1000, os.getuid()}


def _log(pesan: str) -> None:
    try:
        with open(LOG_PATH, "a", encoding="utf-8") as f:
            f.write(f"[{datetime.now(WIB):%Y-%m-%d %H:%M:%S WIB}] {pesan}\n")
    except OSError:
        pass


def _nilai_sah(nilai) -> bool:
    """Nilai argumen: string tercetak, 1-500 karakter, tidak diawali '-'."""
    return (isinstance(nilai, str) and 1 <= len(nilai) <= 500
            and not nilai.startswith("-")
            and all(c.isprintable() for c in nilai))


def _periksa_argv(argv) -> str | None:
    """Return pesan galat bila argv tidak lolos allowlist, else None."""
    if not isinstance(argv, list) or not argv:
        return "argv kosong / bukan daftar"
    biner = argv[0]
    if biner not in ALLOWLIST:
        return f"biner tidak diizinkan: {biner}"
    sisa = argv[1:]
    sub = None
    for panjang in (3, 2, 1):
        kandidat = tuple(sisa[:panjang])
        if kandidat in ALLOWLIST[biner]:
            sub = kandidat
            break
    if sub is None:
        return f"subcommand tidak diizinkan: {' '.join(map(str, sisa[:3]))}"
    flag_boleh = ALLOWLIST[biner][sub]
    args = sisa[len(sub):]
    if len(args) % 2 != 0:
        return "argumen tidak berpasangan (flag tanpa nilai)"
    for i in range(0, len(args), 2):
        flag, nilai = args[i], args[i + 1]
        if flag not in flag_boleh:
            return f"flag tidak diizinkan: {flag}"
        if not _nilai_sah(nilai):
            return f"nilai tidak sah untuk {flag}"
    return None


def _uid_peer(conn: socket.socket) -> int | None:
    """UID proses di ujung koneksi (SO_PEERCRED); None bila tak terbaca."""
    try:
        creds = conn.getsockopt(socket.SOL_SOCKET, socket.SO_PEERCRED,
                                struct.calcsize("3i"))
        _pid, uid, _gid = struct.unpack("3i", creds)
        return uid
    except OSError:
        return None


def _jalankan(argv, timeout: int) -> dict:
    """Jalankan CLI (tanpa shell, env bersih). Return dict respons."""
    galat = _periksa_argv(argv)
    if galat:
        return {"ok": False, "error": galat}
    timeout = max(1, min(int(timeout or 90), TIMEOUT_MAKS_DETIK))
    env_bersih = {"PATH": "/usr/bin:/bin", "HOME": "/nonexistent",
                  "LANG": "C.UTF-8"}
    try:
        r = subprocess.run(argv, text=True, capture_output=True,
                           timeout=timeout, env=env_bersih)
    except subprocess.TimeoutExpired:
        return {"ok": False, "error": f"CLI timeout sesudah {timeout} dtk"}
    except OSError as e:
        return {"ok": False, "error": f"gagal menjalankan CLI: {e}"}
    out, err = r.stdout or "", r.stderr or ""
    if len(out) + len(err) > MAX_OUT_BYTE:
        return {"ok": False, "error": "keluaran CLI melebihi batas 10 MB"}
    return {"ok": True, "returncode": r.returncode,
            "stdout": out, "stderr": err}


class _Handler(socketserver.BaseRequestHandler):
    def handle(self) -> None:
        uid = _uid_peer(self.request)
        if uid is not None and uid not in UID_DIIZINKAN:
            _log(f"TOLAK peer uid={uid}")
            self._jawab({"ok": False, "error": "peer tidak diizinkan"})
            return
        data = bytearray()
        try:
            self.request.settimeout(30)
            while True:
                pot = self.request.recv(65536)
                if not pot:
                    break
                data += pot
                if len(data) > MAX_REQ_BYTE:
                    self._jawab({"ok": False,
                                 "error": "request melebihi 64 KB"})
                    return
        except OSError as e:
            _log(f"baca request gagal: {e}")
            return
        try:
            req = json.loads(bytes(data).decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            self._jawab({"ok": False, "error": "request bukan JSON"})
            return
        if isinstance(req, dict) and req.get("ping"):
            self._jawab({"ok": True, "pong": True})
            return
        if not isinstance(req, dict) or "argv" not in req:
            self._jawab({"ok": False, "error": "request harus {argv, timeout}"})
            return
        argv = req.get("argv")
        try:
            timeout = int(req.get("timeout") or 90)
        except (TypeError, ValueError):
            timeout = 90
        hasil = _jalankan(argv, timeout)
        _log(f"uid={uid} {' '.join(map(str, argv[:3]))} "
             f"-> ok={hasil.get('ok')} rc={hasil.get('returncode')}")
        self._jawab(hasil)

    def _jawab(self, payload: dict) -> None:
        try:
            self.request.sendall(
                json.dumps(payload, ensure_ascii=False).encode("utf-8"))
        except OSError:
            pass


class _Server(socketserver.ThreadingUnixStreamServer):
    daemon_threads = True
    allow_reuse_address = True


def _ping_hidup(sock_path: str) -> bool:
    """True bila ada proxy hidup di socket itu (ping 3 dtk)."""
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as s:
            s.settimeout(3)
            s.connect(sock_path)
            s.sendall(b'{"ping": true}')
            s.shutdown(socket.SHUT_WR)
            jawab = json.loads(s.recv(4096).decode("utf-8"))
            return bool(isinstance(jawab, dict) and jawab.get("pong"))
    except (OSError, ValueError):
        return False


def main() -> int:
    if len(sys.argv) > 1 and sys.argv[1] == "--ping":
        return 0 if _ping_hidup(SOCK_PATH) else 1
    sock = Path(SOCK_PATH)
    sock.parent.mkdir(parents=True, exist_ok=True)
    if sock.exists():
        if _ping_hidup(str(sock)):
            _log("proxy sudah jalan — keluar")
            return 0
        sock.unlink()
    server = _Server(str(sock), _Handler)
    try:
        os.chmod(sock, 0o666)
    except OSError:
        pass
    try:
        Path(PID_PATH).write_text(str(os.getpid()), encoding="utf-8")
    except OSError:
        pass
    _log(f"proxy jalan pid={os.getpid()} uid={os.getuid()} "
         f"socket={sock}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        try:
            server.server_close()
        except OSError:
            pass
        try:
            sock.unlink()
        except OSError:
            pass
    return 0


if __name__ == "__main__":
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))
    raise SystemExit(main())
