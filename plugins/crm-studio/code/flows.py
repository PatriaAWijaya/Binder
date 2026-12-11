#!/usr/bin/env python3
"""Katalog flow scrape — Fase 4 B-7.

Flow adalah DATA (JSON), bukan kode: {nama, deskripsi, sumber, parameter,
preset_enrichment, segmen_tujuan}. Memasang flow = satu klik membuat job
dari flow itu (tanpa mekanisme token — distribusi kita lewat paket
Marketplace, bukan token seperti MailerFind). Pengguna bisa menyimpan
konfigurasi job-nya sendiri sebagai flow ("Simpan sebagai flow").

Penyimpanan: code/data/flows/*.json (live, bisa diedit); bila direktori
tidak ada (mis. di paket instalasi), fallback ke BAWAAN di modul ini —
flow "Cari resto Surabaya" selalu tersedia.
"""
import json
import re
from pathlib import Path

BASE = Path(__file__).resolve().parent
FLOW_DIR = BASE / "data" / "flows"

BAWAAN = {
    "Cari resto Surabaya": {
        "nama": "Cari resto Surabaya",
        "deskripsi": ("Cari tempat makan di Surabaya dari Google Maps, "
                      "lalu perkaya dengan preset Hemat."),
        "sumber": "maps",
        "parameter": {"keyword": "resto", "kota": "Surabaya", "jumlah": 10},
        "preset_enrichment": "Hemat",
        "segmen_tujuan": "Resto Surabaya — Cold",
    },
}


def _slug(nama: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", (nama or "").strip().lower()).strip("-")


def daftar_flow() -> list[dict]:
    """Semua flow: JSON di data/flows/ + bawaan (bawaan kalah bila ada
    JSON bernama sama)."""
    hasil: dict[str, dict] = dict(BAWAAN)
    if FLOW_DIR.is_dir():
        for p in sorted(FLOW_DIR.glob("*.json")):
            try:
                data = json.loads(p.read_text(encoding="utf-8"))
                if data.get("nama") and data.get("sumber"):
                    hasil[data["nama"]] = data
            except (ValueError, OSError):
                continue
    return [hasil[k] for k in sorted(hasil)]


def baca_flow(nama: str) -> dict | None:
    for f in daftar_flow():
        if f["nama"] == nama:
            return f
    return None


def simpan_flow(flow: dict) -> dict:
    """Simpan flow sebagai JSON di data/flows/<slug>.json."""
    nama = (flow.get("nama") or "").strip()
    sumber = (flow.get("sumber") or "").strip()
    if not nama or not sumber:
        raise ValueError("flow butuh nama + sumber")
    data = {"nama": nama,
            "deskripsi": (flow.get("deskripsi") or "").strip(),
            "sumber": sumber,
            "parameter": flow.get("parameter") or {},
            "preset_enrichment": flow.get("preset_enrichment"),
            "segmen_tujuan": flow.get("segmen_tujuan")}
    FLOW_DIR.mkdir(parents=True, exist_ok=True)
    (FLOW_DIR / f"{_slug(nama)}.json").write_text(
        json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    return data


def pasang_flow(nama: str) -> str:
    """Pasang flow: buat job DB dari parameter flow itu. Return job_id."""
    import scrape_jobs as jobs_mod  # noqa: PLC0415 — lazy, hindari siklus
    flow = baca_flow(nama)
    if flow is None:
        raise ValueError(f"flow tidak ditemukan: {nama}")
    return jobs_mod.buat_job_db(flow["sumber"], dict(flow.get("parameter") or {}))
