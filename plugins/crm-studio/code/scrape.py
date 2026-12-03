#!/usr/bin/env python3
"""Modul crm-scrape — Fase 5 (tools MCP: scrape_maps, import_csv,
list_leads, export_leads).

Mesin Maps = gosom/google-maps-scraper (MIT, biner di code/bin/) — pola
Fase 1 yang terbukti: flag `-proxies http://user:pass@hatch-egress-proxy:3128`
(kredensial dummy; proxy egress mengabaikannya), `-fast-mode`, `-geo`
bila ada. Tanpa flag proxy, Chromium gagal ERR_TUNNEL_CONNECTION_FAILED.

Scrape nyata memanggil jaringan + butuh waktu (menit) — uji unit memakai
`import_csv` atas CSV yang sudah ada; `scrape_maps` diuji smoke dengan
query kecil (depth rendah) di luar uji unit.
Stdlib saja. Semua waktu WIB (R6).
"""
import csv
import json
import subprocess
import sys
import tempfile
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))

import crm_db as db  # noqa: E402
import export_csv as export_mod  # noqa: E402

WIB = ZoneInfo("Asia/Jakarta")
BASE = Path(__file__).resolve().parent
GOSOM = BASE / "bin" / "google_maps_scraper"
PROXY = "http://user:pass@hatch-egress-proxy:3128"
TIMEOUT_DETIK = 900


def _norm_telepon(raw: str | None) -> str | None:
    return db.norm_phone(raw)


def impor_csv_gosom(csv_path: Path, sumber: str = "maps") -> dict:
    """Impor CSV format gosom ke `leads` (dedup telepon+sumber).
    Return {baru, ganda, tanpa_telepon, total_baris}."""
    hasil = {"baru": 0, "ganda": 0, "tanpa_telepon": 0, "total_baris": 0}
    ada = {r["telepon"] for r in db.query(
        "SELECT telepon FROM leads WHERE sumber = %s AND telepon IS NOT NULL"
        % db.esc(sumber)) if r.get("telepon")}
    with open(csv_path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            hasil["total_baris"] += 1
            tel = _norm_telepon(row.get("phone"))
            if not tel:
                hasil["tanpa_telepon"] += 1
                continue
            if tel in ada:
                hasil["ganda"] += 1
                continue
            nama = (row.get("title") or "").strip() or "Tanpa nama"
            try:
                rating = float(row.get("review_rating") or 0) or None
            except ValueError:
                rating = None
            try:
                jml = int(float(row.get("review_count") or 0))
            except ValueError:
                jml = 0
            lat = (row.get("latitude") or "").strip() or None
            lng = (row.get("longitude") or "").strip() or None
            db.exec_sql(
                "INSERT INTO leads (nama, telepon, website, kota, alamat, "
                "kategori, rating, jumlah_ulasan, sumber, mode, latitude, "
                "longitude) VALUES (%s, %s, %s, %s, %s, %s, %s, %d, %s, "
                "'keyword', %s, %s)"
                % (db.esc(nama), db.esc(tel),
                   db.esc((row.get("website") or "").strip() or None),
                   db.esc((row.get("area") or "").strip() or None),
                   db.esc((row.get("address") or "").strip() or None),
                   db.esc((row.get("category") or "").strip() or None),
                   ("NULL" if rating is None else str(rating)), jml,
                   db.esc(sumber),
                   ("NULL" if lat is None else lat),
                   ("NULL" if lng is None else lng)))
            db.exec_sql(
                "INSERT INTO lead_stages (lead_id) SELECT id FROM leads "
                "WHERE telepon = %s AND sumber = %s "
                "ON CONFLICT (lead_id) DO NOTHING"
                % (db.esc(tel), db.esc(sumber)))
            ada.add(tel)
            hasil["baru"] += 1
    return hasil


# Pemetaan kolom CSV pengguna -> kolom leads (vonis UI 3 kolom, 30 Nov 2026:
# user menambahkan database sendiri via impor CSV; header boleh memakai
# nama kolom apa pun dari daftar alias di bawah — huruf besar/kecil bebas).
_ALIAS_KOLOM = {
    "nama": ["nama", "name", "title", "nama_usaha", "usaha", "kontak",
             "contact", "nama_kontak"],
    "telepon": ["telepon", "phone", "telp", "no_hp", "nomor", "nomor_hp",
                "no_telepon", "whatsapp", "wa", "handphone", "hp",
                "no_whatsapp"],
    "email": ["email", "e-mail"],
    "website": ["website", "web", "situs", "url"],
    "kota": ["kota", "city", "area", "kabupaten", "wilayah"],
    "alamat": ["alamat", "address"],
    "kategori": ["kategori", "category", "jenis", "jenis_usaha"],
    "rating": ["rating", "review_rating", "nilai"],
    "jumlah_ulasan": ["jumlah_ulasan", "review_count", "ulasan", "reviews"],
    "latitude": ["latitude", "lat"],
    "longitude": ["longitude", "lng", "lon"],
    "place_id": ["place_id", "cid", "id_tempat"],
    "minat": ["minat", "interest", "tag", "tags"],
}


def _petakan_kolom(fieldnames: list[str] | None) -> dict[str, str]:
    """Header CSV -> nama kolom kanonis (hanya yang dikenali)."""
    peta: dict[str, str] = {}
    for h in fieldnames or []:
        kunci = (h or "").strip().lower().replace(" ", "_")
        for kanonis, alias in _ALIAS_KOLOM.items():
            if kunci in alias and kanonis not in peta:
                peta[kanonis] = h
    return peta


def _ke_float(raw: str | None) -> float | None:
    try:
        v = float((raw or "").strip().replace(",", "."))
    except (ValueError, TypeError):
        return None
    return v


def impor_csv_fleksibel(csv_path: Path, sumber: str = "csv") -> dict:
    """Impor CSV pengguna (kolom bebas, alias di _ALIAS_KOLOM) ke `leads`.

    Validasi: baris tanpa telepon valid -> `tanpa_telepon` (dilewati,
    dicatat di `errors`); baris tanpa nama diimpor sebagai "Tanpa nama".
    Dedup (telepon, sumber) — di berkas + di DB — dan place_id bila ada.
    Lead baru masuk stage Cold. Lat/lng disimpan bila valid.
    Return {baru, ganda, tanpa_telepon, total_baris, errors, sumber}."""
    hasil: dict = {"baru": 0, "ganda": 0, "tanpa_telepon": 0,
                   "total_baris": 0, "errors": [], "sumber": sumber}
    ada = {r["telepon"] for r in db.query(
        "SELECT telepon FROM leads WHERE sumber = %s AND telepon IS NOT NULL"
        % db.esc(sumber)) if r.get("telepon")}
    lihat_place: set[str] = set()
    with open(csv_path, newline="", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        peta = _petakan_kolom(reader.fieldnames)
        if "telepon" not in peta:
            hasil["errors"].append(
                "CSV tidak punya kolom telepon "
                "(yang dikenali: telepon/phone/telp/no_hp/nomor/whatsapp). "
                "Tidak ada baris yang diimpor.")
            return hasil
        for i, row in enumerate(reader, start=2):
            hasil["total_baris"] += 1
            ambil = lambda k: (row.get(peta[k]) or "").strip() if k in peta else ""
            tel = _norm_telepon(ambil("telepon"))
            if not tel:
                hasil["tanpa_telepon"] += 1
                if len(hasil["errors"]) < 5:
                    hasil["errors"].append(
                        f"baris {i}: tanpa telepon valid "
                        f"(nama: {ambil('nama') or '-'}) — dilewati")
                continue
            if tel in ada:
                hasil["ganda"] += 1
                continue
            pid = ambil("place_id")
            if pid and pid in lihat_place:
                hasil["ganda"] += 1
                continue
            if pid:
                lihat_place.add(pid)
            nama = ambil("nama") or "Tanpa nama"
            rating = _ke_float(ambil("rating"))
            try:
                jml = int(_ke_float(ambil("jumlah_ulasan")) or 0)
            except (ValueError, TypeError):
                jml = 0
            lat = _ke_float(ambil("latitude"))
            lng = _ke_float(ambil("longitude"))
            minat = [t.strip() for t in ambil("minat").split(",") if t.strip()]
            minat_sql = ("ARRAY[" + ",".join(db.esc(t) for t in minat) + "]"
                         if minat else "NULL")
            db.exec_sql(
                "INSERT INTO leads (nama, telepon, email, website, kota, "
                "alamat, kategori, rating, jumlah_ulasan, sumber, mode, "
                "latitude, longitude, minat) VALUES (%s, %s, %s, %s, %s, "
                "%s, %s, %s, %d, %s, 'csv', %s, %s, %s)"
                % (db.esc(nama), db.esc(tel),
                   db.esc(ambil("email") or None),
                   db.esc(ambil("website") or None),
                   db.esc(ambil("kota") or None),
                   db.esc(ambil("alamat") or None),
                   db.esc(ambil("kategori") or None),
                   ("NULL" if rating is None else str(rating)), jml,
                   db.esc(sumber),
                   ("NULL" if lat is None else str(lat)),
                   ("NULL" if lng is None else str(lng)),
                   minat_sql))
            db.exec_sql(
                "INSERT INTO lead_stages (lead_id) SELECT id FROM leads "
                "WHERE telepon = %s AND sumber = %s "
                "ON CONFLICT (lead_id) DO NOTHING"
                % (db.esc(tel), db.esc(sumber)))
            ada.add(tel)
            hasil["baru"] += 1
    return hasil


def scrape_maps(keyword: str, kota: str, maks: int = 50, depth: int = 10,
                geo: str | None = None) -> dict:
    """Jalankan gosom untuk satu query, impor hasilnya ke Postgres.

    `maks` membatasi baris yang diimpor (bukan yang di-scrape — gosom
    mengembalikan sebanyak depth mengizinkan). Return hitungan impor
    + path CSV hasil scrape (disimpan di data/scrape-<slug>.csv).
    """
    if not GOSOM.exists():
        raise SystemExit(f"biner gosom tidak ditemukan: {GOSOM}")
    query = f"{keyword} {kota}".strip()
    slug = "".join(c if c.isalnum() else "-" for c in query.lower())[:60]
    stempel = datetime.now(WIB).strftime("%Y-%m-%d-%H%M")
    out_csv = BASE / "data" / f"scrape-{slug}-{stempel}.csv"
    with tempfile.NamedTemporaryFile("w", suffix=".txt",
                                    delete=False) as tf:
        tf.write(query + "\n")
        input_path = tf.name
    cmd = [str(GOSOM), "-input", input_path, "-results", str(out_csv),
           "-fast-mode", "-depth", str(depth),
           "-proxies", PROXY]
    if geo:
        cmd += ["-geo", geo]
    r = subprocess.run(cmd, text=True, capture_output=True,
                       timeout=TIMEOUT_DETIK)
    Path(input_path).unlink(missing_ok=True)
    if r.returncode != 0 or not out_csv.exists():
        raise SystemExit(
            f"gosom gagal (exit {r.returncode}): "
            f"{(r.stderr or r.stdout or '')[-500:]}")
    hasil = impor_csv_gosom(out_csv)
    hasil["query"] = query
    hasil["csv"] = str(out_csv)
    if hasil["baru"] > maks:
        hasil["catatan"] = (f"diimpor {hasil['baru']} lead (melebihi maks {maks} "
                            "— maks membatasi impor berikutnya, bukan scrape ini)")
    return hasil


def import_csv(path: str, sumber: str = "csv") -> dict:
    """Impor CSV format gosom dari berkas (dipakai MCP + uji)."""
    p = Path(path)
    if not p.exists():
        raise ValueError(f"berkas tidak ditemukan: {path}")
    hasil = impor_csv_gosom(p, sumber=sumber)
    hasil["berkas"] = str(p)
    return hasil


def list_leads(kota: str | None = None, kategori: str | None = None,
               sumber: str | None = None, batas: int = 50) -> list[dict]:
    """Daftar lead dengan filter (dipakai MCP)."""
    where = []
    if kota:
        where.append("kota ILIKE %s" % db.esc(f"%{kota}%"))
    if kategori:
        where.append("kategori ILIKE %s" % db.esc(f"%{kategori}%"))
    if sumber:
        where.append("sumber = %s" % db.esc(sumber))
    sql = ("SELECT id, nama, telepon, website, kota, kategori, rating, "
           "jumlah_ulasan, sumber, skor FROM leads")
    if where:
        sql += " WHERE " + " AND ".join(where)
    sql += f" ORDER BY skor DESC LIMIT {int(batas)}"
    return db.query(sql)


def export_leads(segment: str | None = None,
                 kategori: str | None = None) -> list[dict]:
    """Baris ekspor CSV (dipakai MCP; format kolom sama export_csv.py)."""
    return export_mod.ambil(segment, kategori)


def main() -> int:
    import argparse
    ap = argparse.ArgumentParser(description="crm-scrape: Maps + impor CSV")
    ap.add_argument("--keyword", default="")
    ap.add_argument("--kota", default="")
    ap.add_argument("--maks", type=int, default=50)
    ap.add_argument("--depth", type=int, default=10)
    ap.add_argument("--geo", default=None)
    ap.add_argument("--import-csv", default=None)
    ap.add_argument("--sumber", default="maps")
    args = ap.parse_args()
    if args.import_csv:
        print(json.dumps(import_csv(args.import_csv, sumber=args.sumber),
                         ensure_ascii=False, indent=2))
        return 0
    if not args.keyword or not args.kota:
        print("--keyword + --kota wajib diisi (atau --import-csv <berkas>)")
        return 2
    print(json.dumps(scrape_maps(args.keyword, args.kota, maks=args.maks,
                                 depth=args.depth, geo=args.geo),
                     ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
