#!/usr/bin/env python3
"""Pulihkan database CRM Studio sesudah VM restart menghapus lapisan sistem.

Postgres yang terpasang via apt HILANG tiap VM restart (lapisan sistem
ephemeral); skrip ini membangun ulang dari nol secara idempotent:
role + database + ekstensi pgvector + skema + impor lead.

  python3 code/recover_db.py [--tanpa-data-pilot]

Flag --tanpa-data-pilot (dipakai installer paket marketplace):
bangun role + database + pgvector + skema SAJA, tanpa impor 71 lead
pilot Patria (data pilot TIDAK ikut paket; host bersih mulai dari
database kosong).

Membaca password HANYA dari code/.env (CRM_DB_PASSWORD) — nilai tidak
pernah dicetak ke log. Role: crm_studio (tidak terdokumentasi di Fase 1;
direkonstruksi saat pemulihan 30 Nov 2026 — catat bila Fase 1 memakai
nama lain). Semua waktu WIB di log aplikasi.
Stdlib saja.
"""
import argparse
import os
import subprocess
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent
ENV_PATH = BASE / ".env"
SCHEMA_PATH = BASE / "sql" / "001_schema_fase1.sql"
IMPORT_SQL = BASE / "data" / "import.sql"
ROLE = "crm_studio"
DB = "crm_studio"


def read_password() -> str:
    for line in ENV_PATH.read_text().splitlines():
        if line.startswith("CRM_DB_PASSWORD="):
            pw = line.split("=", 1)[1].strip()
            if not pw:
                raise SystemExit("CRM_DB_PASSWORD kosong di code/.env")
            return pw
    raise SystemExit("CRM_DB_PASSWORD tidak ditemukan di code/.env")


def esc(s: str) -> str:
    return "'" + s.replace("'", "''") + "'"


def psql_as_postgres(sql: str, db: str = "postgres") -> None:
    """Jalankan SQL sebagai superuser postgres.
    Linux: peer auth via `su postgres` (Debian). Darwin (Fase A): tidak ada
    `su postgres` — user macOS adalah pemilik cluster Homebrew-nya sendiri
    dan superuser; jalankan psql langsung sebagai user saat ini.
    """
    if sys.platform == "darwin":
        cmd = ["psql", "-v", "ON_ERROR_STOP=1", "-d", db]
    else:
        cmd = ["su", "postgres", "-c", f"psql -v ON_ERROR_STOP=1 -d {db}"]
    r = subprocess.run(
        cmd, input=sql, text=True, capture_output=True,
    )
    if r.returncode != 0:
        print(r.stdout, end="")
        print(r.stderr, end="", file=sys.stderr)
        raise SystemExit(f"psql (postgres) gagal, exit {r.returncode}")
    if r.stdout.strip():
        print(r.stdout, end="")


def psql_as_role(sql_file: Path, pw: str) -> None:
    """Jalankan berkas SQL sebagai role crm_studio via TCP (scram)."""
    env = dict(os.environ, PGPASSWORD=pw)
    r = subprocess.run(
        ["psql", "-h", "127.0.0.1", "-U", ROLE, "-d", DB,
         "-v", "ON_ERROR_STOP=1", "-f", str(sql_file)],
        env=env, text=True, capture_output=True,
    )
    if r.returncode != 0:
        print(r.stdout, end="")
        print(r.stderr, end="", file=sys.stderr)
        raise SystemExit(f"psql ({ROLE} <- {sql_file.name}) gagal, exit {r.returncode}")
    if r.stdout.strip():
        print(r.stdout, end="")


def psql_as_role_query(sql: str, pw: str) -> str:
    env = dict(os.environ, PGPASSWORD=pw)
    r = subprocess.run(
        ["psql", "-h", "127.0.0.1", "-U", ROLE, "-d", DB,
         "-t", "-A", "-c", sql],
        env=env, text=True, capture_output=True,
    )
    if r.returncode != 0:
        print(r.stderr, end="", file=sys.stderr)
        raise SystemExit(f"query verifikasi gagal: {sql}")
    return r.stdout.strip()


def main() -> int:
    ap = argparse.ArgumentParser(description="Pulihkan database CRM Studio")
    ap.add_argument("--tanpa-data-pilot", action="store_true",
                    help="skema saja, tanpa impor 71 lead pilot (instalasi bersih)")
    args = ap.parse_args()
    pw = read_password()

    # 1. Role (buat bila belum ada; samakan password bila sudah ada)
    psql_as_postgres(
        "DO $$ BEGIN "
        f"IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='{ROLE}') THEN "
        f"CREATE ROLE {ROLE} LOGIN PASSWORD {esc(pw)}; "
        f"ELSE ALTER ROLE {ROLE} WITH PASSWORD {esc(pw)}; END IF; END $$;"
    )
    print(f"role {ROLE}: ok")

    # 2. Database (buat bila belum ada)
    psql_as_postgres(
        "SELECT 'CREATE DATABASE " + DB + " OWNER " + ROLE + "' "
        f"WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname='{DB}') \\gexec"
    )
    print(f"database {DB}: ok")

    # 3. pgvector (Fase 2 butuh; bukan blocker bila gagal — catat saja)
    try:
        psql_as_postgres("CREATE EXTENSION IF NOT EXISTS vector;", db=DB)
        print("ekstensi vector: ok")
    except SystemExit as e:
        print(f"PERINGATAN: ekstensi vector gagal ({e}) — bukan blocker pemulihan, catat untuk Fase 2")

    # 4. Regenerasi import.sql dari CSV (deterministik), lalu skema + impor.
    #    Dilewati bila --tanpa-data-pilot (instalasi bersih paket).
    if args.tanpa_data_pilot:
        print("tanpa data pilot: impor lead dilewati (instalasi bersih)")
        psql_as_role(SCHEMA_PATH, pw)
        print("skema 001_schema_fase1.sql: ok")
    else:
        r = subprocess.run([sys.executable, str(BASE / "import_leads.py")],
                           text=True, capture_output=True)
        if r.returncode != 0:
            print(r.stdout, end="")
            print(r.stderr, end="", file=sys.stderr)
            raise SystemExit("import_leads.py gagal")
        print("import.sql diregenerasi dari resto-surabaya.csv")
        psql_as_role(SCHEMA_PATH, pw)
        print("skema 001_schema_fase1.sql: ok")
        psql_as_role(IMPORT_SQL, pw)
        print("impor lead: ok")

    # 5. Verifikasi (angka saja, tanpa isi lead)
    q = {
        "tabel": "SELECT count(*) FROM information_schema.tables WHERE table_schema='public'",
        "leads": "SELECT count(*) FROM leads",
        "mobile": "SELECT count(*) FROM leads WHERE telepon LIKE '628%'",
        "landline": "SELECT count(*) FROM leads WHERE telepon LIKE '623%'",
        "cold": "SELECT count(*) FROM lead_stages WHERE kategori='cold'",
        "segments": "SELECT count(*) FROM segments",
        "campaigns": "SELECT count(*) FROM campaigns",
        "vector": "SELECT count(*) FROM pg_extension WHERE extname='vector'",
    }
    print("--- VERIFIKASI ---")
    for k, sql in q.items():
        print(f"{k}: {psql_as_role_query(sql, pw)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
