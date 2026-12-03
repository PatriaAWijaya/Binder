#!/usr/bin/env python3
"""Backup harian database CRM Studio — Fase 5.

pg_dump custom format (bisa `pg_restore`) + sha256 + retensi 7 hari +
verifikasi tiap run (`pg_restore -l` dan, dengan --verify-restore,
restore ke DB scratch + bandingkan hitungan lead).

  python3 code/backup.py [--verify-restore]

Password HANYA dari `code/.env` via env PGPASSWORD (pola crm_db.py);
nilai tidak pernah dicetak. Berkas `.env*` TIDAK ikut di-backup —
operator menyimpan salinannya terpisah (docs/OPERATOR.md).
Stdlib saja. Semua waktu WIB (R6).
"""
import argparse
import hashlib
import os
import subprocess
import sys
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))

import crm_db as db  # noqa: E402

WIB = ZoneInfo("Asia/Jakarta")
BASE = Path(__file__).resolve().parent
BACKUP_DIR = BASE / "data" / "backups"
RETENSI_HARI = 7
DB = "crm_studio"
ROLE = "crm_studio"
RESTORE_TEST_DB = "crm_studio_restore_test"


def _env() -> dict:
    return dict(os.environ, PGPASSWORD=db.read_password())


def _jalan(cmd: list[str], **kw) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, text=True, capture_output=True, **kw)


def buat_backup() -> tuple[Path, Path]:
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    stempel = datetime.now(WIB).strftime("%Y-%m-%d-%H%M")
    dump = BACKUP_DIR / f"{DB}-{stempel}.dump"
    r = _jalan(["pg_dump", "-h", "127.0.0.1", "-U", ROLE, "-d", DB,
                "-F", "c", "-f", str(dump)], env=_env())
    if r.returncode != 0:
        print(r.stderr, end="", file=sys.stderr)
        raise SystemExit(f"pg_dump gagal, exit {r.returncode}")
    sha = hashlib.sha256(dump.read_bytes()).hexdigest()
    sha_path = dump.with_suffix(".dump.sha256")
    sha_path.write_text(f"{sha}  {dump.name}\n")
    return dump, sha_path


def bersihkan_retensi() -> list[str]:
    batas = datetime.now(WIB) - timedelta(days=RETENSI_HARI)
    dihapus = []
    for p in BACKUP_DIR.glob(f"{DB}-*.dump"):
        try:
            tgl = datetime.strptime(p.stem[len(DB) + 1:len(DB) + 11], "%Y-%m-%d")
        except ValueError:
            continue
        if datetime(tgl.year, tgl.month, tgl.day, tzinfo=WIB) < batas:
            p.unlink(missing_ok=True)
            p.with_suffix(".dump.sha256").unlink(missing_ok=True)
            dihapus.append(p.name)
    return dihapus


def verifikasi_daftar(dump: Path) -> int:
    """pg_restore -l harus mengembalikan daftar isi (>0 baris)."""
    r = _jalan(["pg_restore", "-l", str(dump)])
    if r.returncode != 0:
        raise SystemExit(f"pg_restore -l gagal: {r.stderr.strip()}")
    baris = [b for b in r.stdout.splitlines() if b.strip()]
    return len(baris)


def verifikasi_restore(dump: Path) -> dict:
    """Restore dump ke DB scratch + bandingkan hitungan dengan DB nyata.

    Role `crm_studio` TIDAK punya hak CREATEDB (terbukti 30 Nov 2026) —
    pembuatan/penghapusan DB scratch dilakukan sebagai superuser postgres
    (`su postgres`), restore-nya sebagai role crm_studio (pemilik DB).
    """
    env = _env()

    def _sebagai_postgres(sql: str) -> None:
        r = subprocess.run(
            ["su", "postgres", "-c",
             "psql -v ON_ERROR_STOP=1 -d postgres"],
            input=sql, text=True, capture_output=True)
        if r.returncode != 0:
            raise SystemExit(f"perintah superuser gagal: {r.stderr.strip()[-300:]}")

    _sebagai_postgres(f"DROP DATABASE IF EXISTS {RESTORE_TEST_DB};")
    _sebagai_postgres(f"CREATE DATABASE {RESTORE_TEST_DB} OWNER {ROLE};")
    # Ekstensi vector wajib ada SEBELUM restore: tabel leads memakai
    # kolom embedding vector(384); tanpa ekstensi, CREATE TABLE leads
    # gagal dan semua FK ikut gagal (terbukti 30 Nov 2026).
    _sebagai_postgres(f"\\c {RESTORE_TEST_DB}\n"
                      "CREATE EXTENSION IF NOT EXISTS vector;")
    try:
        r = _jalan(["pg_restore", "-h", "127.0.0.1", "-U", ROLE,
                    "-d", RESTORE_TEST_DB, "--no-owner", "--no-privileges",
                    str(dump)], env=env)
        if r.returncode != 0:
            # Satu error yang diketahui tidak berbahaya: dump berisi
            # COMMENT ON EXTENSION vector, dan hanya pemilik ekstensi
            # (superuser postgres) yang boleh menjalankannya — restore
            # sebagai role crm_studio selalu gagal di baris itu saja.
            # Terima bila SEMUA error adalah error itu; error lain = gagal.
            galat = [b.strip() for b in r.stderr.splitlines()
                     if "ERROR:" in b]
            if (galat and all("must be owner of extension vector" in b
                              for b in galat)):
                print("catatan: pg_restore melewatkan COMMENT ON EXTENSION "
                      "vector (bukan pemilik ekstensi) — isi restore tetap utuh")
            else:
                raise SystemExit(f"pg_restore gagal: {r.stderr.strip()[-500:]}")
        hasil = {}
        for k, sql in (("leads", "SELECT count(*) FROM leads"),
                       ("messages", "SELECT count(*) FROM messages"),
                       ("lead_stages", "SELECT count(*) FROM lead_stages")):
            hasil[k + "_restore"] = int(db.query_scalar(sql, db=RESTORE_TEST_DB))
            hasil[k + "_nyata"] = int(db.query_scalar(sql, db=DB))
        return hasil
    finally:
        try:
            _sebagai_postgres(f"DROP DATABASE IF EXISTS {RESTORE_TEST_DB};")
        except SystemExit:
            pass


def main() -> int:
    ap = argparse.ArgumentParser(description="Backup harian CRM Studio")
    ap.add_argument("--verify-restore", action="store_true",
                    help="restore dump ke DB scratch + bandingkan hitungan")
    args = ap.parse_args()
    dump, sha_path = buat_backup()
    ukuran = dump.stat().st_size
    n_daftar = verifikasi_daftar(dump)
    print(f"backup: {dump.name} ({ukuran} byte, sha256 {sha_path.read_text().split()[0][:12]}…, "
          f"{n_daftar} entri pg_restore -l)")
    if args.verify_restore:
        hasil = verifikasi_restore(dump)
        cocok = all(hasil[k + "_restore"] == hasil[k + "_nyata"]
                    for k in ("leads", "messages", "lead_stages"))
        print("verifikasi restore: " + ", ".join(
            f"{k} {hasil[k + '_restore']}=={hasil[k + '_nyata']}"
            for k in ("leads", "messages", "lead_stages")))
        if not cocok:
            print("GAGAL: hitungan restore tidak sama dengan DB nyata")
            return 1
    dihapus = bersihkan_retensi()
    if dihapus:
        print(f"retensi 7 hari: dihapus {len(dihapus)} dump lama")
    print(f"backup OK: {dump}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
