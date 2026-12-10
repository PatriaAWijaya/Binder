#!/usr/bin/env python3
"""Memori CRM Studio — log balasan + ringkasan thread (Fase 2).

`log_reply` = satu alur lengkap balasan masuk: simpan pesan -> deteksi intent
-> transisi funnel -> perbarui memori. `get_lead_history` = konteks RAG.
`summarize_thread` = ringkasan ekstraktif (bukan LLM).
Ekspor DeepBrain = file JSONL (integrasi live DeepBrain BELUM terverifikasi —
repo privat tidak ada di VM; format file-first siap di-ingest).
"""
import json
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import crm_db as db
import funnel
import intent as intent_mod

WIB = ZoneInfo("Asia/Jakarta")
BASE = Path(__file__).resolve().parent


def log_reply(lead_id: str, isi: str, channel: str = "whatsapp",
              campaign_id: str | None = None, waktu=None,
              akun_operator_id: str | None = None) -> dict:
    """Catat satu balasan masuk + jalankan intent + funnel. Return ringkasan hasil.
    G3: balasan tercatat beserta akun penerimanya (akun_operator_id)."""
    intent, conf, cocok = intent_mod.classify(isi)
    stage_sebelum = funnel.get_stage(lead_id)
    if stage_sebelum is None:
        raise ValueError(f"lead {lead_id} belum punya baris lead_stages")
    if campaign_id is None:
        campaign_id = stage_sebelum.get("campaign_id")
    cta = cocok[0] if cocok else None
    # Tahap 1 (R48): kembalikan id baris pesan masuk — webhook butuh id ini
    # untuk mengantrekan balasan (antrean_balasan.message_masuk_id) dan
    # worker butuh id untuk balasan_ai.message_masuk_id.
    message_id = db.insert_returning_id(
        "INSERT INTO messages (lead_id, campaign_id, arah, isi, channel, status, intent, akun_operator_id, waktu) "
        "VALUES (%s, %s, 'masuk', %s, %s, 'dibalas', %s, %s, %s) RETURNING id"
        % (db.esc(lead_id), db.esc(campaign_id) if campaign_id else "NULL",
           db.esc(isi), db.esc(channel), db.esc(intent),
           db.esc(akun_operator_id) if akun_operator_id else "NULL",
           db.esc(waktu) if waktu else "now()"))
    try:
        transisi = funnel.advance_stage(
            lead_id, "reply", intent=intent, campaign_id=campaign_id,
            cta=cta, alasan=f"balasan: {intent} ({', '.join(cocok) if cocok else 'tanpa kata kunci'})")
    except ValueError as e:
        transisi = {"dari": stage_sebelum["kategori"], "ke": stage_sebelum["kategori"],
                    "intent": intent, "alasan": f"transisi ditolak: {e}",
                    "flag_atensi": stage_sebelum.get("flag_atensi", False)}
    return {"lead_id": lead_id, "message_id": message_id,
            "intent": intent, "confidence": conf,
            "kata_kunci": cocok, "dari": transisi["dari"], "ke": transisi["ke"],
            "alasan": transisi["alasan"]}


def get_lead_history(lead_id: str) -> dict:
    lead = db.query_one("SELECT * FROM leads WHERE id = %s" % db.esc(lead_id))
    if lead is None:
        raise ValueError(f"lead {lead_id} tidak ditemukan")
    stage = funnel.get_stage(lead_id)
    pesan = db.query(
        "SELECT arah, isi, channel, status, intent, waktu FROM messages "
        "WHERE lead_id = %s ORDER BY waktu" % db.esc(lead_id))
    memori = db.query(
        "SELECT ringkasan, created_at FROM memories WHERE lead_id = %s "
        "ORDER BY created_at DESC LIMIT 20" % db.esc(lead_id))
    return {"lead": lead, "stage": stage, "pesan": pesan, "memori": memori}


def summarize_thread(lead_id: str) -> str:
    """Ringkasan ekstraktif thread: hitungan, pesan terakhir, stage, CTA."""
    h = get_lead_history(lead_id)
    keluar = [p for p in h["pesan"] if p["arah"] == "keluar"]
    masuk = [p for p in h["pesan"] if p["arah"] == "masuk"]
    stage = h["stage"] or {}
    lead = h["lead"]
    terakhir_keluar = keluar[-1]["isi"][:200] if keluar else "-"
    terakhir_masuk = masuk[-1]["isi"][:200] if masuk else "-"
    intent_terakhir = masuk[-1].get("intent") if masuk else "-"
    ringkasan = (
        f"Lead {lead['nama']} ({lead.get('kota') or '-'}), stage {stage.get('kategori', '?')}. "
        f"Pesan keluar {len(keluar)}, balasan masuk {len(masuk)}. "
        f"Tahap percakapan {stage.get('tahap_percakapan', 0)}. "
        f"CTA terakhir: {stage.get('cta') or '-'}. "
        f"Intent balasan terakhir: {intent_terakhir}. "
        f"Pesan keluar terakhir: {terakhir_keluar} | "
        f"Balasan terakhir: {terakhir_masuk}")
    db.exec_sql(
        "INSERT INTO memories (lead_id, ringkasan) VALUES (%s, %s)"
        % (db.esc(lead_id), db.esc(ringkasan)))
    return ringkasan


def export_deepbrain(tanggal: str | None = None) -> Path:
    """Ekspor semua memori ke JSONL file-first untuk DeepBrain.
    Format per baris: {lead_id, nama, ringkasan, stage, created_at}."""
    if tanggal is None:
        tanggal = datetime.now(WIB).strftime("%Y-%m-%d")
    rows = db.query(
        "SELECT m.lead_id, l.nama, m.ringkasan, ls.kategori AS stage, m.created_at "
        "FROM memories m JOIN leads l ON l.id = m.lead_id "
        "LEFT JOIN lead_stages ls ON ls.lead_id = m.lead_id ORDER BY m.created_at")
    out = BASE / "data" / f"deepbrain-export-{tanggal}.jsonl"
    with open(out, "w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    return out
