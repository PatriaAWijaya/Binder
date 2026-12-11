#!/usr/bin/env python3
"""Ekspor CSV lead — per segmen / kategori funnel / semua (crm-scrape.md §11).

Kolom: field lead + kategori funnel + campaign terakhir + CTA terakhir +
flag atensi. Dipakai operator sekarang (CLI); tombol "Unduh CSV" di UI = Fase 4.

Pakai: export_csv.py [--segment NAMA | --kategori cold|warm|hot|blokir | --semua]
         [--out FILE]   (tanpa --out: tulis ke stdout)
"""
import argparse
import csv
import sys

import crm_db as db
import segment

KOLOM = ["nama", "telepon", "telepon_lain", "email", "website", "kota", "alamat", "kategori",
         "rating", "jumlah_ulasan", "sumber", "minat", "skor", "sosial", "funnel",
         "campaign_terakhir", "cta_terakhir", "flag_atensi",
         "kemungkinan_kebutuhan"]


def ambil(segment: str | None, kategori: str | None) -> list[dict]:
    where = ""
    join_seg = ""
    if segment:
        join_seg = "JOIN lead_segments ls2 ON ls2.lead_id = l.id " \
                   "JOIN segments s2 ON s2.id = ls2.segment_id"
        where = " AND s2.nama = %s" % db.esc(segment)
    if kategori:
        where += " AND ls.kategori = %s" % db.esc(kategori)
    return db.query(
        "SELECT l.nama, l.telepon, l.telepon_lain, l.email, l.website, l.kota, l.alamat, "
        "l.kategori, l.rating, l.jumlah_ulasan, l.sumber, "
        "array_to_string(l.minat, ';') AS minat, l.skor, "
        "l.sosial::text AS sosial, "
        "ls.kategori AS funnel, c.nama AS campaign_terakhir, ls.cta AS cta_terakhir, "
        "ls.flag_atensi FROM leads l "
        "LEFT JOIN lead_stages ls ON ls.lead_id = l.id "
        "LEFT JOIN campaigns c ON c.id = ls.campaign_id "
        + join_seg + " WHERE 1=1" + where + " ORDER BY l.nama")


def main() -> int:
    ap = argparse.ArgumentParser()
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--segment")
    g.add_argument("--kategori", choices=["cold", "warm", "hot", "tunda",
                                           "blokir"])
    g.add_argument("--semua", action="store_true")
    ap.add_argument("--out")
    args = ap.parse_args()
    rows = ambil(args.segment, args.kategori)
    f = open(args.out, "w", newline="", encoding="utf-8") if args.out else sys.stdout
    w = csv.DictWriter(f, fieldnames=KOLOM)
    w.writeheader()
    for r in rows:
        # R23: kemungkinan kebutuhan (label + alasan) — aturan kanonis
        # di segment.kemungkinan_kebutuhan, sama dengan /database.
        label_butuh, alasan_butuh = segment.kemungkinan_kebutuhan(r)
        r["kemungkinan_kebutuhan"] = "%s (%s)" % (label_butuh, alasan_butuh)
        w.writerow({k: ("" if r.get(k) is None else r[k]) for k in KOLOM})
    if args.out:
        f.close()
        print(f"{len(rows)} baris -> {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
