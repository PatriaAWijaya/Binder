#!/usr/bin/env python3
"""Impor lead gosom (resto Surabaya) ke Postgres CRM Studio — Fase 1.
Stdlib saja. Membaca code/data/resto-surabaya.csv, menulis code/data/import.sql.
Jalankan: python3 code/import_leads.py && psql -f code/data/import.sql
Normalisasi telepon ke digit +62...; dedup by place_id; ON CONFLICT DO NOTHING.
"""
import csv
import re
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent
CSV_PATH = BASE / "data" / "resto-surabaya.csv"
SQL_PATH = BASE / "data" / "import.sql"

SEGMENT = "Resto Surabaya — Cold"
CAMPAIGN = "Pilot Resto Surabaya #1"


def esc(s: str) -> str:
    return "'" + s.replace("'", "''") + "'"


def norm_phone(raw: str) -> str | None:
    if not raw:
        return None
    d = re.sub(r"\D", "", raw)
    if d.startswith("0"):
        d = "62" + d[1:]
    if not d.startswith("62") or len(d) < 10 or len(d) > 15:
        return None
    return d


def main() -> int:
    rows = list(csv.DictReader(open(CSV_PATH, encoding="utf-8")))
    seen: set[str] = set()
    leads = []
    for r in rows:
        key = r.get("place_id") or r.get("cid") or (r.get("title") or "") + "|" + (r.get("phone") or "")
        if not key or key in seen:
            continue
        seen.add(key)
        phone = norm_phone(r.get("phone") or "")
        if not phone:
            continue
        title = (r.get("title") or "").strip()
        if not title:
            continue
        try:
            rating = float(r.get("review_rating") or 0) or None
        except ValueError:
            rating = None
        try:
            rc = int(float(r.get("review_count") or 0)) or None
        except ValueError:
            rc = None
        leads.append({
            "nama": title,
            "telepon": phone,
            "website": (r.get("website") or "").strip() or None,
            "alamat": (r.get("address") or "").strip() or None,
            "kategori": "restoran",
            "rating": rating,
            "jumlah_ulasan": rc,
            "sumber": "maps",
            "mode": "keyword",
            "minat": ["restoran", "surabaya"],
        })
    # Urutkan: rating tertinggi dulu (batch pertama = 20 teratas)
    leads.sort(key=lambda x: (-(x["rating"] or 0), x["nama"]))

    out = []
    out.append("-- Impor lead resto Surabaya — digenerate %s, %d lead unik bertelepon"
               % ("2026-11-30", len(leads)))
    out.append("BEGIN;")
    for l in leads:
        cols = ["nama", "telepon", "website", "kota", "alamat", "kategori",
                "rating", "jumlah_ulasan", "sumber", "mode", "minat", "skor"]
        vals = [
            esc(l["nama"]), esc(l["telepon"]),
            esc(l["website"]) if l["website"] else "NULL",
            esc("Surabaya"),
            esc(l["alamat"]) if l["alamat"] else "NULL",
            esc(l["kategori"]),
            str(l["rating"]) if l["rating"] is not None else "NULL",
            str(l["jumlah_ulasan"]) if l["jumlah_ulasan"] is not None else "NULL",
            esc(l["sumber"]), esc(l["mode"]),
            "ARRAY[" + ",".join(esc(m) for m in l["minat"]) + "]",
            str(int((l["rating"] or 0) * 10)),
        ]
        out.append(
            "INSERT INTO leads (%s) VALUES (%s) "
            "ON CONFLICT (telepon, sumber) DO NOTHING;"
            % (", ".join(cols), ", ".join(vals))
        )
    out.append(
        "INSERT INTO segments (nama, aturan) VALUES (%s, %s) "
        "ON CONFLICT DO NOTHING;"
        % (esc(SEGMENT),
           esc('{"kategori": "restoran", "kota": "Surabaya", "sumber": "maps"}'))
    )
    out.append(
        "INSERT INTO campaigns (nama, segment_id, channel, aturan, status, arahan, dibuat_oleh) "
        "SELECT %s, s.id, 'whatsapp', %s, 'draft', %s, 'patria' FROM segments s "
        "WHERE s.nama = %s AND NOT EXISTS "
        "(SELECT 1 FROM campaigns c WHERE c.nama = %s);"
        % (esc(CAMPAIGN),
           esc('{"jeda_hari": 2, "maks_followup": 4, "jam_aktif": "09:00-20:00", '
               '"batas_harian": 20, "jeda_minimum_detik": 120}'),
           esc("Pilot: tawarkan sistem chatbot + follow-up otomatis untuk resto "
               "di Surabaya (balas chat pelanggan, ingatkan pelanggan lama). "
               "Batch pertama wajib disetujui Patria."),
           esc(SEGMENT), esc(CAMPAIGN))
    )
    out.append(
        "INSERT INTO lead_stages (lead_id, kategori, campaign_id) "
        "SELECT l.id, 'cold', (SELECT id FROM campaigns WHERE nama = %s) "
        "FROM leads l WHERE l.sumber = 'maps' AND l.kategori = 'restoran' "
        "ON CONFLICT (lead_id) DO NOTHING;" % esc(CAMPAIGN)
    )
    out.append(
        "UPDATE segments SET jumlah_lead = "
        "(SELECT count(*) FROM leads WHERE sumber='maps' AND kategori='restoran') "
        "WHERE nama = %s;" % esc(SEGMENT)
    )
    out.append("COMMIT;")
    SQL_PATH.write_text("\n".join(out) + "\n", encoding="utf-8")
    print(f"lead unik bertelepon: {len(leads)} -> {SQL_PATH}")
    for l in leads[:5]:
        print(f"  - {l['nama']} | {l['telepon']} | rating {l['rating']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
