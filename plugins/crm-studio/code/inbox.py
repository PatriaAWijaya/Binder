#!/usr/bin/env python3
"""Inbox terpadu CRM Studio — Fase 3.

Satu thread per lead lintas channel (R13): tabel `messages` sudah punya
kolom `channel`, jadi balasan WA / Telegram / Messenger untuk lead yang
sama tampil dalam satu thread urut waktu — tanpa penyimpanan kedua.
Chatwoot: server Chatwoot tidak di-deploy di VM ini (tanpa Docker/Ruby);
inbox ini + halaman Inbox Studio UI (Fase 4) adalah inbox terpadu yang
berjalan. Integrasi WAHA->Chatwoot didokumentasikan di fase3-design.md §7
untuk Fase 5 (butuh host Docker / server terpisah).

Fase 3 (G3): balasan tercatat beserta akun penerimanya
(`messages.akun_operator_id`); inbox bisa difilter per akun.
"""
import crm_db as db
import memory


def inbox_terbaru(limit: int = 20, akun_operator_id: str | None = None,
                  channel: str | None = None) -> list[dict]:
    """Balasan masuk terbaru lintas channel + nama lead + stage + intent.
    G3: filter per akun penerima (akun_operator_id) dan/atau per channel."""
    where = ["m.arah = 'masuk'"]
    if akun_operator_id:
        where.append("m.akun_operator_id = %s" % db.esc(akun_operator_id))
    if channel:
        where.append("m.channel = %s" % db.esc(channel))
    return db.query(
        "SELECT m.id, m.lead_id, l.nama, m.isi, m.channel, m.intent, "
        "m.waktu, m.akun_operator_id, a.handle AS akun_handle, "
        "a.nama_tampilan AS akun_nama, ls.kategori AS stage "
        "FROM messages m JOIN leads l ON l.id = m.lead_id "
        "LEFT JOIN lead_stages ls ON ls.lead_id = m.lead_id "
        "LEFT JOIN akun_operator a ON a.id = m.akun_operator_id "
        "WHERE " + " AND ".join(where) +
        " ORDER BY m.waktu DESC LIMIT %d" % int(limit))


def thread_lead(lead_id: str) -> dict:
    """Seluruh thread satu lead lintas channel (alias get_lead_history)."""
    return memory.get_lead_history(lead_id)


def ringkasan_inbox() -> dict:
    """Hitungan balasan masuk per channel + per akun + yang belum dibalas follow-up."""
    per_channel = db.query(
        "SELECT channel, count(*) AS jumlah FROM messages "
        "WHERE arah = 'masuk' GROUP BY channel ORDER BY channel")
    per_akun = db.query(
        "SELECT COALESCE(a.handle, '(akun lama)') AS akun, "
        "count(*) AS jumlah FROM messages m "
        "LEFT JOIN akun_operator a ON a.id = m.akun_operator_id "
        "WHERE m.arah = 'masuk' GROUP BY a.handle ORDER BY jumlah DESC")
    total = int(db.query_scalar(
        "SELECT count(*) FROM messages WHERE arah = 'masuk'"))
    return {"total_masuk": total,
            "per_channel": {r["channel"]: r["jumlah"] for r in per_channel},
            "per_akun": {r["akun"]: r["jumlah"] for r in per_akun}}
