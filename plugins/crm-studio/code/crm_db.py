#!/usr/bin/env python3
"""Helper DB bersama CRM Studio Fase 2 — stdlib saja.

Akses Postgres mengikuti preseden Fase 1 (`recover_db.py`): `psql` CLI via
subprocess, role `crm_studio` lewat TCP (scram), password HANYA dari
`code/.env` (CRM_DB_PASSWORD) — nilai tidak pernah dicetak.
Nama database bisa dioverride env CRM_DB_NAME (uji memakai `crm_studio_test`).

Dua mode baca:
- `query(sql)` -> list[dict] via `SELECT row_to_json(t)` (aman untuk teks
  berisi newline/tanda baca — JSON meng-escape semuanya).
- `exec_sql(sql)` / `exec_file(path)` -> jalankan, raise SystemExit bila gagal.
"""
import json
import os
import subprocess
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent
ENV_PATH = BASE / ".env"
ROLE = "crm_studio"
DEFAULT_DB = "crm_studio"


def db_name() -> str:
    return os.environ.get("CRM_DB_NAME", DEFAULT_DB)


def read_password() -> str:
    for line in ENV_PATH.read_text().splitlines():
        if line.startswith("CRM_DB_PASSWORD="):
            pw = line.split("=", 1)[1].strip()
            if not pw:
                raise SystemExit("CRM_DB_PASSWORD kosong di code/.env")
            return pw
    raise SystemExit("CRM_DB_PASSWORD tidak ditemukan di code/.env")


def esc(s) -> str:
    """Escape literal SQL string (' -> ''). None -> NULL."""
    if s is None:
        return "NULL"
    return "'" + str(s).replace("'", "''") + "'"


def _psql(sql: str, db: str, extra_args: list | None = None) -> subprocess.CompletedProcess:
    env = dict(os.environ, PGPASSWORD=read_password())
    cmd = ["psql", "-h", "127.0.0.1", "-U", ROLE, "-d", db,
           "-v", "ON_ERROR_STOP=1"] + (extra_args or []) + ["-c", sql]
    return subprocess.run(cmd, env=env, text=True, capture_output=True)


def query(sql: str, db: str | None = None) -> list[dict]:
    """SELECT -> list[dict]. Pakai row_to_json supaya teks aman."""
    wrapped = "SELECT row_to_json(t) FROM (%s) t" % sql
    r = _psql(wrapped, db or db_name(), ["-t", "-A"])
    if r.returncode != 0:
        print(r.stderr, end="", file=sys.stderr)
        raise SystemExit(f"query gagal: {sql[:120]}")
    out = []
    for line in r.stdout.splitlines():
        line = line.strip()
        if line:
            out.append(json.loads(line))
    return out


def query_one(sql: str, db: str | None = None) -> dict | None:
    rows = query(sql, db)
    return rows[0] if rows else None


def insert_returning_id(sql: str, db: str | None = None) -> str:
    """INSERT ... RETURNING id -> id (string). Dipakai karena query()
    membungkus SQL dengan row_to_json yang tidak cocok untuk INSERT."""
    r = _psql(sql, db or db_name(), ["-t", "-A"])
    if r.returncode != 0:
        print(r.stderr, end="", file=sys.stderr)
        raise SystemExit(f"insert gagal: {sql[:120]}")
    # psql mencetak baris RETURNING + tag perintah ("INSERT 0 1") — ambil baris pertama.
    for line in r.stdout.splitlines():
        if line.strip():
            return line.strip()
    raise SystemExit("insert tidak mengembalikan id")


def query_scalar(sql: str, db: str | None = None):
    """SELECT satu nilai (mis. count(*))."""
    r = _psql(sql, db or db_name(), ["-t", "-A"])
    if r.returncode != 0:
        print(r.stderr, end="", file=sys.stderr)
        raise SystemExit(f"query gagal: {sql[:120]}")
    return r.stdout.strip()


def exec_sql(sql: str, db: str | None = None) -> str:
    r = _psql(sql, db or db_name())
    if r.returncode != 0:
        print(r.stdout, end="")
        print(r.stderr, end="", file=sys.stderr)
        raise SystemExit(f"exec gagal: {sql[:160]}")
    return r.stdout


def exec_file(path: Path, db: str | None = None) -> str:
    env = dict(os.environ, PGPASSWORD=read_password())
    cmd = ["psql", "-h", "127.0.0.1", "-U", ROLE, "-d", db or db_name(),
           "-v", "ON_ERROR_STOP=1", "-f", str(path)]
    r = subprocess.run(cmd, env=env, text=True, capture_output=True)
    if r.returncode != 0:
        print(r.stdout, end="")
        print(r.stderr, end="", file=sys.stderr)
        raise SystemExit(f"exec file gagal: {path}")
    return r.stdout


def norm_phone(raw: str | None) -> str | None:
    """Normalisasi telepon ke digit berawalan 62 (sama seperti import_leads.py)."""
    if not raw:
        return None
    import re
    d = re.sub(r"\D", "", raw)
    if d.startswith("0"):
        d = "62" + d[1:]
    if not d.startswith("62") or len(d) < 10 or len(d) > 15:
        return None
    return d
