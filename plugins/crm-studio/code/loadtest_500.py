#!/usr/bin/env python3
"""Uji beban 500 lead CRM Studio — Fase 5 (DRY-RUN SAJA).

Memakai data NYATA J3 Colab (`leads_500.csv`: 500 lead hasil scrape,
0 sintetis, 448 bertelepon + 52 tanpa telepon) di DB scratch
`crm_studio_loadtest` — TIDAK PERNAH di DB nyata (R5: tidak ada data
karangan; tidak ada pesan nyata yang dikirim).

Alur yang diuji (jalur Studio/runner/inbox, bukan pipeline Colab):
  impor 500 lead -> segmentasi Lapis 1+3 -> campaign dry-run penuh
  (draf per lead) -> inbox -> ekspor CSV.
Tiap tahap diukur waktunya; ambang total <10 menit.
DB scratch di-drop sesudah run (kecuali --keep).

  python3 code/loadtest_500.py [--keep]
"""
import argparse
import csv
import json
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

# DB scratch HARUS diset sebelum import modul CRM (crm_db membacanya
# dari env saat dipakai).
import os
os.environ["CRM_DB_NAME"] = "crm_studio_loadtest"

sys.path.insert(0, str(Path(__file__).resolve().parent))

import crm_db as db  # noqa: E402

WIB = ZoneInfo("Asia/Jakarta")
BASE = Path(__file__).resolve().parent
J3_CSV = Path("/home/hatch/workspace/colab-integration/code/runs/j3-loadtest/leads_500.csv")
SCRATCH_DB = "crm_studio_loadtest"
ROLE = "crm_studio"
AMBANG_TOTAL_DETIK = 600


def _jalan(cmd: list[str], inp: str | None = None) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, input=inp, text=True, capture_output=True)


def _sebagai_postgres(sql: str) -> None:
    r = _jalan(["su", "postgres", "-c",
                "psql -v ON_ERROR_STOP=1 -d postgres"], inp=sql)
    if r.returncode != 0:
        print(r.stdout, end="")
        print(r.stderr, end="", file=sys.stderr)
        raise SystemExit(f"perintah superuser gagal: {sql[:100]}")


def siapkan_db() -> None:
    _sebagai_postgres(f"DROP DATABASE IF EXISTS {SCRATCH_DB};")
    _sebagai_postgres(f"CREATE DATABASE {SCRATCH_DB} OWNER {ROLE};")
    _sebagai_postgres(f"\\c {SCRATCH_DB}\nCREATE EXTENSION IF NOT EXISTS vector;")
    for mig in ("001_schema_fase1.sql", "002_fase2.sql", "003_fase3.sql",
                "004_fase5.sql", "005_media.sql", "006_multiakun.sql",
                "007_fase4.sql", "008_b5.sql", "009_tunda.sql"):
        db.exec_file(BASE / "sql" / mig, db=SCRATCH_DB)


def impor_j3() -> dict:
    hasil = {"baru": 0, "ganda": 0, "tanpa_telepon": 0, "total_baris": 0}
    with open(J3_CSV, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            hasil["total_baris"] += 1
            tel = db.norm_phone(row.get("telepon"))
            if not tel:
                hasil["tanpa_telepon"] += 1
                continue
            sudah = db.query_one(
                "SELECT id FROM leads WHERE telepon = %s AND sumber = %s"
                % (db.esc(tel), db.esc(row.get("sumber") or "scrape")),
                db=SCRATCH_DB)
            if sudah:
                hasil["ganda"] += 1
                continue
            try:
                rating = float(row.get("rating") or 0) or None
            except ValueError:
                rating = None
            try:
                jml = int(float(row.get("review_count") or 0))
            except ValueError:
                jml = 0
            db.exec_sql(
                "INSERT INTO leads (nama, telepon, kota, kategori, rating, "
                "jumlah_ulasan, sumber, mode) VALUES (%s, %s, %s, %s, %s, "
                "%d, %s, 'keyword')"
                % (db.esc((row.get("nama") or "").strip() or "Tanpa nama"),
                   db.esc(tel),
                   db.esc((row.get("area") or "").strip() or None),
                   db.esc((row.get("kategori") or "").strip() or None),
                   ("NULL" if rating is None else str(rating)), jml,
                   db.esc(row.get("sumber") or "scrape")),
                db=SCRATCH_DB)
            db.exec_sql(
                "INSERT INTO lead_stages (lead_id) SELECT id FROM leads "
                "WHERE telepon = %s AND sumber = %s "
                "ON CONFLICT (lead_id) DO NOTHING"
                % (db.esc(tel), db.esc(row.get("sumber") or "scrape")),
                db=SCRATCH_DB)
            hasil["baru"] += 1
    return hasil


def main() -> int:
    ap = argparse.ArgumentParser(description="Uji beban 500 lead (dry-run)")
    ap.add_argument("--keep", action="store_true",
                    help="jangan drop DB scratch sesudah run")
    args = ap.parse_args()
    t0 = time.time()
    tahap: dict[str, float] = {}

    import segment as segment_mod  # noqa: E402
    import campaign_runner as runner_mod  # noqa: E402
    import inbox as inbox_mod  # noqa: E402
    import export_csv as export_mod  # noqa: E402

    t = time.time()
    siapkan_db()
    tahap["siapkan_db"] = round(time.time() - t, 1)
    t = time.time()
    impor = impor_j3()
    tahap["impor_500"] = round(time.time() - t, 1)
    print(f"impor J3: {impor}")
    n_lead = int(db.query_scalar("SELECT count(*) FROM leads", db=SCRATCH_DB))
    print(f"lead di DB scratch: {n_lead}")

    t = time.time()
    seg = segment_mod.segment_leads()
    skor = segment_mod.score_all()
    tahap["segmentasi"] = round(time.time() - t, 1)
    print(f"segmentasi: {seg} | skor: {skor}")

    segmen_id = db.query_one(
        "SELECT id FROM segments ORDER BY created_at DESC LIMIT 1",
        db=SCRATCH_DB)["id"]
    # Segmentasi Lapis 1 membuat banyak segmen; campaign loadtest memakai
    # segmen SEMUA lead (buat segmen gabungan bila perlu).
    db.exec_sql(
        "INSERT INTO segments (nama, aturan, jumlah_lead) VALUES "
        "('loadtest-semua', '{}', %d) RETURNING id" % n_lead, db=SCRATCH_DB)
    segmen_semua = db.query_one(
        "SELECT id FROM segments WHERE nama = 'loadtest-semua'",
        db=SCRATCH_DB)["id"]
    db.exec_sql(
        "INSERT INTO lead_segments (lead_id, segment_id) "
        "SELECT id, %s FROM leads ON CONFLICT DO NOTHING"
        % db.esc(segmen_semua), db=SCRATCH_DB)
    camp_id = db.insert_returning_id(
        "INSERT INTO campaigns (nama, segment_id, channel, aturan, status) "
        "VALUES ('Loadtest 500 (dry-run)', %s, 'whatsapp', '{}', 'draft') "
        "RETURNING id" % db.esc(segmen_semua), db=SCRATCH_DB)

    t = time.time()
    hasil = runner_mod.jalankan(camp_id, dry_run=True, maks=None)
    tahap["runner_dry_run"] = round(time.time() - t, 1)
    print(f"runner dry-run: {hasil}")

    t = time.time()
    ring = inbox_mod.ringkasan_inbox()
    baris_csv = export_mod.ambil(None, None)
    tahap["inbox_export"] = round(time.time() - t, 1)
    print(f"inbox: {ring} | baris ekspor CSV: {len(baris_csv)}")

    total = round(time.time() - t0, 1)
    laporan = {
        "waktu": datetime.now(WIB).isoformat(timespec="seconds"),
        "sumber_data": str(J3_CSV),
        "impor": impor, "lead_db": n_lead,
        "runner": hasil, "inbox": ring, "baris_csv": len(baris_csv),
        "waktu_tahap_detik": tahap, "total_detik": total,
        "ambang_detik": AMBANG_TOTAL_DETIK,
        "lolos": total < AMBANG_TOTAL_DETIK
                and hasil.get("terkirim", 0) == 0
                and hasil.get("gagal", 0) == 0,
    }
    log_path = BASE / "data" / ("loadtest-500-%s.json"
                                % datetime.now(WIB).strftime("%Y-%m-%d-%H%M"))
    log_path.write_text(json.dumps(laporan, ensure_ascii=False, indent=2))
    print(f"total: {total} detik (ambang {AMBANG_TOTAL_DETIK}) | "
          f"lolos: {laporan['lolos']} | log: {log_path}")
    if not args.keep:
        _sebagai_postgres(f"DROP DATABASE IF EXISTS {SCRATCH_DB};")
        print("DB scratch di-drop")
    return 0 if laporan["lolos"] else 1


if __name__ == "__main__":
    sys.exit(main())
