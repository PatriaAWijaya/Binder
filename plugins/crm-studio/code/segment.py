#!/usr/bin/env python3
"""Segmentasi CRM Studio — Lapis 1 aturan + Lapis 2 embedding + Lapis 3 skor (Fase 2).

Lapis 1: jenis usaha dari kata kunci nama + tier rating/ulasan/kelengkapan (tag).
Lapis 2: impor embedding J1 Colab (all-MiniLM-L6-v2, 384 dim) — dicocokkan via
telepon ternormalisasi — ke `leads.embedding` (pgvector) + segmen cluster.
Lapis 3: skor = round(rating*10) + min(20, ulasan//100) + website?10 + email?10
         + balasan positif?20. Rumus eksplisit di fase2-design.md §2.3.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import crm_db as db
import numpy as np

BASE = Path(__file__).resolve().parent
J1_DIR = Path.home() / "workspace" / "colab-integration" / "code" / "runs" / "j1-embedding"

JENIS_KEYWORDS = [
    ("kopi-kedai", ["kopi", "kafe", "cafe", "coffee", "kedai", "brew", "roaster"]),
    ("seafood", ["seafood"]),
    ("masakan-indonesia", ["ayam", "bakar", "indonesia", "nasi", "soto", "gudeg", "warung", "rumah makan"]),
    ("jepang", ["japanese", "japan", "sushi", "ramen"]),
    ("steak-barat", ["steak", "barat", "western", "grill"]),
]


def jenis_usaha(nama: str) -> tuple[str, list[str]]:
    n = (nama or "").lower()
    tags = []
    utama = "restoran-umum"
    for jenis, kws in JENIS_KEYWORDS:
        cocok = [k for k in kws if k in n]
        if cocok:
            if utama == "restoran-umum":
                utama = jenis
            tags.extend(cocok)
    return utama, sorted(set(tags))


def tier_rating(rating) -> str:
    if rating is None:
        return "tanpa-rating"
    if rating >= 4.8:
        return "unggulan"
    if rating >= 4.5:
        return "baik"
    return "berkembang"


def tier_ulasan(jumlah) -> str:
    if jumlah is None:
        return "tanpa-ulasan"
    return "ramai" if jumlah >= 1000 else "sepi"


def skor_lead_row(r: dict) -> int:
    rating = r.get("rating") or 0
    ulasan = r.get("jumlah_ulasan") or 0
    skor = round(float(rating) * 10) + min(20, int(ulasan) // 100)
    if r.get("website"):
        skor += 10
    if r.get("email"):
        skor += 10
    # +20 bila pernah membalas positif (intent tertarik/tanya_*); 0 untuk semua lead saat ini.
    return skor


def tag_lead(lead_id: str, tags: list[str]) -> list[str]:
    row = db.query_one("SELECT minat FROM leads WHERE id = %s" % db.esc(lead_id))
    if row is None:
        raise ValueError(f"lead {lead_id} tidak ditemukan")
    lama = row.get("minat") or []
    baru = sorted(set(lama) | set(tags))
    arr = "ARRAY[" + ",".join(db.esc(t) for t in baru) + "]" if baru else "'{}'"
    db.exec_sql("UPDATE leads SET minat = %s WHERE id = %s" % (arr, db.esc(lead_id)))
    return baru


def score_lead(lead_id: str) -> int:
    row = db.query_one("SELECT * FROM leads WHERE id = %s" % db.esc(lead_id))
    if row is None:
        raise ValueError(f"lead {lead_id} tidak ditemukan")
    skor = skor_lead_row(row)
    db.exec_sql("UPDATE leads SET skor = %d WHERE id = %s" % (skor, db.esc(lead_id)))
    return skor


def _segment_terdaftar(nama: str, aturan: dict, cluster_id: str | None = None) -> str:
    row = db.query_one(
        "SELECT id FROM segments WHERE nama = %s" % db.esc(nama))
    if row:
        return row["id"]
    return db.insert_returning_id(
        "INSERT INTO segments (nama, aturan, cluster_id) VALUES (%s, %s, %s) RETURNING id"
        % (db.esc(nama), db.esc(json.dumps(aturan, ensure_ascii=False)),
           db.esc(cluster_id) if cluster_id else "NULL"))


def _tambah_anggota(segment_id: str, lead_ids: list[str]) -> int:
    n = 0
    for lid in lead_ids:
        db.exec_sql(
            "INSERT INTO lead_segments (lead_id, segment_id) VALUES (%s, %s) "
            "ON CONFLICT DO NOTHING" % (db.esc(lid), db.esc(segment_id)))
        n += 1
    db.exec_sql(
        "UPDATE segments SET jumlah_lead = "
        "(SELECT count(*) FROM lead_segments WHERE segment_id = %s) WHERE id = %s"
        % (db.esc(segment_id), db.esc(segment_id)))
    return n


def segment_leads() -> dict:
    """Lapis 1: kelompokkan semua lead menurut jenis usaha; tier jadi tag."""
    leads = db.query("SELECT * FROM leads ORDER BY nama")
    hasil: dict[str, list[str]] = {}
    for l in leads:
        utama, kws = jenis_usaha(l["nama"])
        hasil.setdefault(utama, []).append(l["id"])
        tags = [utama, tier_rating(l.get("rating")), tier_ulasan(l.get("jumlah_ulasan"))]
        tags.append("siap-digital" if l.get("website") else "butuh-digital")
        tags.extend(kws)
        tag_lead(l["id"], tags)
    ringkasan = {}
    for jenis, ids in sorted(hasil.items()):
        sid = _segment_terdaftar(
            f"{jenis.replace('-', ' ').title()} — Surabaya",
            {"lapis": 1, "jenis_usaha": jenis, "kota": "Surabaya"})
        _tambah_anggota(sid, ids)
        ringkasan[jenis] = len(ids)
    return {"segmen_jenis": ringkasan, "total_lead": len(leads)}


def score_all() -> dict:
    leads = db.query("SELECT * FROM leads")
    skor = {l["id"]: score_lead(l["id"]) for l in leads}
    nilai = sorted(skor.values())
    return {"total": len(nilai), "min": min(nilai) if nilai else 0,
            "max": max(nilai) if nilai else 0,
            "rerata": round(sum(nilai) / len(nilai), 1) if nilai else 0}


def import_embeddings(npz_path: str | None = None,
                      clusters_path: str | None = None) -> dict:
    """Lapis 2: impor embedding J1 Colab ke pgvector + segmen cluster.
    Pencocokan via telepon ternormalisasi. Return statistik kecocokan."""
    npz_path = Path(npz_path or J1_DIR / "embeddings.npz")
    clusters_path = Path(clusters_path or J1_DIR / "clusters.json")
    d = np.load(npz_path)
    emb = d["embeddings"]
    place_ids = [str(p) for p in d["place_id"]]
    idx_by_place = {p: i for i, p in enumerate(place_ids)}
    clusters = json.loads(clusters_path.read_text(encoding="utf-8"))
    # Pencocokan: telepon lead -> entri clusters.json (telepon) -> place_id -> baris npz.
    # (Jangan asumsikan urutan clusters.json sama dengan urutan npz.)
    vec_by_phone: dict[str, list] = {}
    cluster_of: dict[str, int] = {}
    for c in clusters:
        tel = db.norm_phone(c.get("telepon"))
        pid = c.get("place_id")
        if tel and pid in idx_by_place:
            vec_by_phone[tel] = emb[idx_by_place[pid]]
            cluster_of[tel] = c.get("cluster")
    top_words = {}
    # Kata kunci teratas per cluster dari output.json J1 (bila ada).
    out_json = J1_DIR / "output.json"
    if out_json.exists():
        o = json.loads(out_json.read_text(encoding="utf-8"))
        for c in o.get("clusters", []):
            top_words[c["cluster"]] = c.get("top_words", [])[:3]

    leads = db.query("SELECT id, telepon, nama FROM leads")
    cocok = tidak_cocok = 0
    anggota_cluster: dict[int, list[str]] = {}
    tmp = BASE / "data" / "_emb_import.sql"
    lines = ["BEGIN;"]
    for lid in leads:
        tel = db.norm_phone(lid.get("telepon"))
        vec = vec_by_phone.get(tel) if tel else None
        if vec is None:
            tidak_cocok += 1
            continue
        vec_txt = "[" + ",".join(f"{x:.6f}" for x in vec) + "]"
        lines.append("UPDATE leads SET embedding = '%s' WHERE id = %s;"
                     % (vec_txt, db.esc(lid["id"])))
        cocok += 1
        cl = cluster_of.get(tel)
        if cl is not None and cl >= 0:
            anggota_cluster.setdefault(int(cl), []).append(lid["id"])
    lines.append("COMMIT;")
    tmp.write_text("\n".join(lines), encoding="utf-8")
    db.exec_file(tmp)
    segmen_cluster = {}
    for cl, ids in sorted(anggota_cluster.items()):
        kata = ", ".join(top_words.get(cl, [])) or f"cluster {cl}"
        sid = _segment_terdaftar(
            f"Cluster J1-{cl} ({kata}) — Surabaya",
            {"lapis": 2, "model": "all-MiniLM-L6-v2", "sumber": "colab-j1",
             "top_words": top_words.get(cl, [])},
            cluster_id=f"j1-{cl}")
        _tambah_anggota(sid, ids)
        segmen_cluster[f"j1-{cl}"] = len(ids)
    return {"cocok": cocok, "tidak_cocok": tidak_cocok,
            "total_lead": len(leads), "segmen_cluster": segmen_cluster,
            "noise_tanpa_segmen": len(leads) - sum(len(v) for v in anggota_cluster.values())}


def label_skor(skor) -> str:
    """Skor mentah -> label biasa (ui-design.md §4.3: bukan angka 48–78)."""
    if skor is None:
        return "Belum dinilai"
    if skor >= 65:
        return "Tinggi"
    if skor >= 50:
        return "Sedang"
    return "Rendah"


def kemungkinan_kebutuhan(r: dict) -> tuple[str, str]:
    """Kemungkinan lead butuh niche yang ditawarkan (R23, vonis Patria
    5 Des 2026 ~14:11 WIB): chatbot + follow-up otomatis untuk resto.

    Tiga sinyal, semuanya dari data yang sudah ada (bukan ditebak):
    (1) Tanpa website — kolom website kosong (tag "butuh-digital"):
    chatbot WhatsApp jadi kanal digital pertama mereka. (2) Ramai —
    jumlah ulasan >= 1000 (tag "ramai"): volume pelanggan tinggi ->
    volume chat tinggi -> balasan manual kewalahan. (3) Rating bagus —
    rating >= 4.5 (tag "baik"/"unggulan"): usaha mapan yang menjaga
    reputasi, paling siap mengadopsi.
    3 sinyal -> "Tinggi", 2 -> "Sedang", 0-1 -> "Rendah". Alasan =
    daftar sinyal yang kena ("Tanpa website · Ramai · Rating 4.9");
    0 sinyal -> "Tanpa sinyal kebutuhan".
    "Belum bisa dinilai" bila kurang dari 2 dari 3 sinyal bisa
    diketahui — yaitu rating DAN jumlah ulasan dua-duanya kosong
    (website selalu "diketahui": kosong = tanpa website, mengikuti
    konvensi tag butuh-digital di segment_leads).
    Return (label, alasan). Dipakai /database, ekspor CSV, dan uji."""
    rating = r.get("rating")
    ulasan = r.get("jumlah_ulasan")
    sinyal = []
    if not r.get("website"):
        sinyal.append("Tanpa website")
    if ulasan is not None and int(ulasan) >= 1000:
        sinyal.append("Ramai")
    if rating is not None and float(rating) >= 4.5:
        sinyal.append("Rating %g" % float(rating))
    dikenal = 1 + (ulasan is not None) + (rating is not None)
    if dikenal < 2:
        return "Belum bisa dinilai", "Rating/ulasan belum ada"
    if len(sinyal) == 3:
        label = "Tinggi"
    elif len(sinyal) == 2:
        label = "Sedang"
    else:
        label = "Rendah"
    return label, " · ".join(sinyal) if sinyal else "Tanpa sinyal kebutuhan"


def buat_segmen_dropdown(jenis_usaha_pilih: str, kota: str | None = None,
                         minat: str | None = None) -> dict:
    """Buat segmen dari pilihan dropdown klien (G2 Tahap 3).

    jenis_usaha_pilih: salah satu kunci JENIS_KEYWORDS atau 'restoran-umum'.
    Anggota = lead yang jenis usahanya (dari nama) cocok + kota cocok (bila
    diisi) + punya tag minat itu (bila diisi). Nama segmen diturunkan dari
    pilihan (bila sudah ada segmen bernama sama, dipakai ulang — anggota
    ditambah idempotent). Return {segment_id, nama, jumlah}."""
    jenis_valid = [j for j, _ in JENIS_KEYWORDS] + ["restoran-umum"]
    if jenis_usaha_pilih not in jenis_valid:
        raise ValueError(f"jenis usaha tidak dikenal: {jenis_usaha_pilih}")
    label_jenis = jenis_usaha_pilih.replace("-", " ").title()
    nama = f"{label_jenis} — {kota or 'Semua kota'}"
    if minat:
        nama += f" · {minat}"
    leads = db.query("SELECT id, nama, kota, minat FROM leads ORDER BY nama")
    anggota = []
    for l in leads:
        utama, _ = jenis_usaha(l["nama"])
        if utama != jenis_usaha_pilih:
            continue
        if kota and (l.get("kota") or "") != kota:
            continue
        if minat and minat not in (l.get("minat") or []):
            continue
        anggota.append(l["id"])
    sid = _segment_terdaftar(
        nama, {"lapis": "g2-dropdown", "jenis_usaha": jenis_usaha_pilih,
               "kota": kota, "minat": minat})
    _tambah_anggota(sid, anggota)
    jumlah = int(db.query_scalar(
        "SELECT count(*) FROM lead_segments WHERE segment_id = %s"
        % db.esc(sid)))
    return {"segment_id": sid, "nama": nama, "jumlah": jumlah}


def cari_mirip(lead_id: str, k: int = 5) -> list[dict]:
    """Lead paling mirip (cosine, pgvector) — yang punya embedding saja."""
    return db.query(
        "SELECT l2.id, l2.nama, l2.rating, "
        "l2.embedding <-> l1.embedding AS jarak "
        "FROM leads l1, leads l2 "
        "WHERE l1.id = %s AND l2.id <> l1.id "
        "AND l1.embedding IS NOT NULL AND l2.embedding IS NOT NULL "
        "ORDER BY jarak LIMIT %d" % (db.esc(lead_id), k))


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "segment"
    if cmd == "segment":
        print(json.dumps(segment_leads(), ensure_ascii=False, indent=2))
    elif cmd == "score":
        print(json.dumps(score_all(), ensure_ascii=False, indent=2))
    elif cmd == "embed":
        print(json.dumps(import_embeddings(), ensure_ascii=False, indent=2))
    elif cmd == "mirip":
        print(json.dumps(cari_mirip(sys.argv[2]), ensure_ascii=False, indent=2))
    else:
        print("pakai: segment.py [segment|score|embed|mirip <lead_id>]")
