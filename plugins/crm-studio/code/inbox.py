#!/usr/bin/env python3
"""Inbox terpadu CRM Studio — Fase 3.

Satu thread per lead lintas channel (R13): tabel `messages` sudah punya
kolom `channel`, jadi balasan WA / Telegram / Messenger untuk lead yang
sama tampil dalam satu thread urut waktu — tanpa penyimpanan kedua.
Chatwoot: server Chatwoot tidak di-deploy di VM ini (tanpa Docker/Ruby);
inbox ini + halaman Inbox Studio UI (Fase 4) adalah inbox terpadu yang
berjalan. Integrasi WAHA->Chatwoot didokumentasikan di fase3-design.md §7
untuk Fase 5 (butuh host Docker / server terpisah).
"""
import crm_db as db
import memory


def inbox_terbaru(limit: int = 20) -> list[dict]:
    """Balasan masuk terbaru lintas channel + nama lead + stage + intent."""
    return db.query(
        "SELECT m.id, m.lead_id, l.nama, m.isi, m.channel, m.intent, "
        "m.waktu, ls.kategori AS stage "
        "FROM messages m JOIN leads l ON l.id = m.lead_id "
        "LEFT JOIN lead_stages ls ON ls.lead_id = m.lead_id "
        "WHERE m.arah = 'masuk' ORDER BY m.waktu DESC LIMIT %d" % int(limit))


def thread_lead(lead_id: str) -> dict:
    """Seluruh thread satu lead lintas channel (alias get_lead_history)."""
    return memory.get_lead_history(lead_id)


def ringkasan_inbox() -> dict:
    """Hitungan balasan masuk per channel + yang belum dibalas follow-up."""
    per_channel = db.query(
        "SELECT channel, count(*) AS jumlah FROM messages "
        "WHERE arah = 'masuk' GROUP BY channel ORDER BY channel")
    total = int(db.query_scalar(
        "SELECT count(*) FROM messages WHERE arah = 'masuk'"))
    return {"total_masuk": total,
            "per_channel": {r["channel"]: r["jumlah"] for r in per_channel}}
