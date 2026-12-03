#!/usr/bin/env python3
"""Backfill koordinat lead pilot dari CSV gosom — Fase 5.

`code/data/resto-surabaya.csv` punya latitude/longitude untuk semua baris.
Cocokkan ke `leads` via telepon ternormalisasi (pola crm_db.norm_phone).
Hanya mengisi yang masih NULL — tidak menimpa koordinat yang sudah ada,
tidak mengarang koordinat untuk lead yang tidak cocok (dilaporkan).

  python3 code/backfill_koordinat.py [--dry-run]
"""
import argparse
import csv
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import crm_db as db  # noqa: E402

BASE = Path(__file__).resolve().parent
CSV_PATH = BASE / "data" / "resto-surabaya.csv"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    leads = db.query(
        "SELECT id, telepon, latitude, longitude FROM leads")
    by_phone = {}
    for lead in leads:
        p = db.norm_phone(lead.get("telepon"))
        if p:
            by_phone[p] = lead
    cocok = tidak_cocok = sudah_terisi = 0
    contoh_tidak_cocok = []
    with open(CSV_PATH, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            p = db.norm_phone(row.get("phone"))
            lat, lng = (row.get("latitude") or "").strip(), (row.get("longitude") or "").strip()
            if not p or not lat or not lng:
                continue
            lead = by_phone.get(p)
            if lead is None:
                tidak_cocok += 1
                if len(contoh_tidak_cocok) < 5:
                    contoh_tidak_cocok.append(row.get("title") or p)
                continue
            if lead.get("latitude") is not None and lead.get("longitude") is not None:
                sudah_terisi += 1
                continue
            cocok += 1
            if not args.dry_run:
                db.exec_sql(
                    "UPDATE leads SET latitude = %s, longitude = %s WHERE id = %s"
                    % (lat, lng, db.esc(lead["id"])))
    total_koordinat = int(db.query_scalar(
        "SELECT count(*) FROM leads WHERE latitude IS NOT NULL "
        "AND longitude IS NOT NULL"))
    total_lead = int(db.query_scalar("SELECT count(*) FROM leads"))
    print(f"baris CSV cocok + diisi: {cocok} | sudah terisi: {sudah_terisi} | "
          f"tidak cocok (bukan lead DB): {tidak_cocok}")
    if contoh_tidak_cocok:
        print("contoh tidak cocok: " + "; ".join(contoh_tidak_cocok))
    print(f"lead berkoordinat: {total_koordinat}/{total_lead} "
          f"({'DRY-RUN' if args.dry_run else 'tersimpan'})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
