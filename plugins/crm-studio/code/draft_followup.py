#!/usr/bin/env python3
"""Otak follow-up — draft pesan ke-2+ dari riwayat lead (RAG) (Fase 2).

Konteks RAG: profil lead + seluruh thread + memori + arahan campaign +
stage + interest yang sudah dicoba (jangan ulangi) + CTA berhasil dari lead
mirip (Lapis 2). Draf disimpan sebagai messages (arah=keluar, status='draf').
MODUL INI TIDAK PERNAH MENGIRIM — pengiriman tetap lewat crm-channels + approval (R4).

Provider:
- `template` (aktif di VM): draf dari potongan riwayat nyata, 3+ variasi per
  situasi; dilarang 2 draf beruntun identik untuk lead yang sama.
- `ollama` (kode siap; model live BELUM terverifikasi dari VM — Ollama di
  MacBook tidak terjangkau: curl 100.69.79.1:11434 -> http 000, exit 52).
  POST {base_url}/api/chat. Gagal/timeout -> fallback otomatis ke `template`
  (dicatat di hasil). Base URL default http://127.0.0.1:11434 (benar bila
  kode ini dijalankan dari sisi MacBook/BINDER); override env OLLAMA_BASE_URL.
"""
import json
import os
import random
import urllib.error
import urllib.request
from datetime import datetime
from zoneinfo import ZoneInfo

import crm_db as db
import memory
import segment

WIB = ZoneInfo("Asia/Jakarta")
OLLAMA_BASE = os.environ.get("OLLAMA_BASE_URL", "http://127.0.0.1:11434")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "deepseek-r1:1.5b")

_VARIASI_SAPAAN = ["Halo", "Selamat pagi", "Selamat siang", "Hai"]
_VARIASI_PENUTUP = [
    "Boleh saya kirim contoh singkatnya?",
    "Mau saya kirim demo singkatnya?",
    "Boleh saya kirimkan contohnya supaya bisa dilihat dulu?",
]


def build_context(lead_id: str) -> dict:
    h = memory.get_lead_history(lead_id)
    lead, stage = h["lead"], h["stage"] or {}
    camp = None
    if stage.get("campaign_id"):
        camp = db.query_one(
            "SELECT nama, arahan, aturan FROM campaigns WHERE id = %s"
            % db.esc(stage["campaign_id"]))
    mirip = []
    try:
        for m in segment.cari_mirip(lead_id, k=3):
            s = db.query_one(
                "SELECT kategori, cta FROM lead_stages WHERE lead_id = %s"
                % db.esc(m["id"]))
            mirip.append({"nama": m["nama"], "kategori": s["kategori"] if s else "?",
                          "cta": (s or {}).get("cta") or "-"})
    except SystemExit:
        mirip = []
    return {"lead": lead, "stage": stage, "pesan": h["pesan"],
            "memori": h["memori"], "campaign": camp, "mirip": mirip}


def _draf_template(ctx: dict) -> str:
    lead, stage = ctx["lead"], ctx["stage"]
    nama = lead["nama"]
    masuk = [p for p in ctx["pesan"] if p["arah"] == "masuk"]
    balasan = masuk[-1]["isi"] if masuk else ""
    intent = masuk[-1].get("intent") if masuk else None
    kategori = stage.get("kategori", "cold")
    tried = stage.get("interest_dicoba") or []
    arahan = (ctx["campaign"] or {}).get("arahan") or ""
    sapaan = random.choice(_VARIASI_SAPAAN)
    penutup = random.choice(_VARIASI_PENUTUP)
    rating = lead.get("rating")
    rating_txt = f"rating {rating}" if rating else "ulasannya bagus"

    if intent in ("tanya_harga",):
        isi = (f"{sapaan}, terima kasih sudah bertanya soal biaya. Untuk resto sekelas "
               f"{nama} ({rating_txt}), paketnya mulai dari yang paling ringan dulu — "
               f"tanpa biaya pasang di awal. {penutup}")
    elif intent in ("tanya_join", "tanya_rekening", "transaksi"):
        isi = (f"{sapaan}, senang sekali {nama} mau lanjut. Saya kirim dulu rincian "
               f"langkah join-nya supaya bisa dicek pelan-pelan, baru kita atur "
               f"jadwal mulai. {penutup}")
    elif intent in ("tertarik",):
        isi = (f"{sapaan}, terima kasih responsnya. Sesuai obrolan tadi soal "
               f"\"{balasan[:80]}\", saya siapkan contoh yang paling cocok untuk "
               f"{nama}. {penutup}")
    elif intent in ("tidak_jelas",) and balasan:
        isi = (f"{sapaan}, terima kasih sudah membalas. Maksud saya tadi: kami bantu "
               f"{nama} mengingatkan pelanggan lama supaya repeat order, otomatis "
               f"lewat WhatsApp. {penutup}")
    elif kategori == "warm":
        isi = (f"{sapaan}, saya Patria dari BINDER. Melanjutkan obrolan kita soal "
               f"{nama} — {arahan[:100] if arahan else 'follow-up pelanggan lama'}."
               f" {penutup}")
    else:  # cold / follow-up pertama sesudah pesan awal
        isi = (f"{sapaan}, saya Patria dari BINDER. {nama} ({rating_txt}) — "
               f"pelanggan yang sudah pernah datang bisa diingatkan otomatis supaya "
               f"balik lagi. {penutup}")
    if tried:
        isi += f" (Catatan: interest {', '.join(tried)} sudah dicoba — pakai sudut berbeda.)"
    return isi


def _draf_ollama(ctx: dict) -> str:
    lead, stage = ctx["lead"], ctx["stage"]
    masuk = [p for p in ctx["pesan"] if p["arah"] == "masuk"]
    thread = "\n".join(
        f"{'Patria' if p['arah'] == 'keluar' else 'Lead'}: {p['isi']}"
        for p in ctx["pesan"][-8:])
    prompt = (
        "Kamu Patria dari BINDER, menulis follow-up WhatsApp Bahasa Indonesia yang "
        "natural, bukan bahasa iklan. Tulis SATU pesan singkat (maks 300 karakter).\n"
        f"Lead: {lead['nama']}, kota {lead.get('kota')}, rating {lead.get('rating')}, "
        f"kategori minat {', '.join(lead.get('minat') or [])}.\n"
        f"Stage: {stage.get('kategori')}. Interest yang sudah dicoba: "
        f"{', '.join(stage.get('interest_dicoba') or []) or 'belum ada'} — jangan ulangi.\n"
        f"Arahan campaign: {(ctx['campaign'] or {}).get('arahan') or '-'}\n"
        f"Riwayat percakapan:\n{thread}\n"
        "Balas HANYA dengan isi pesan, tanpa pembuka/penjelas.")
    body = json.dumps({
        "model": OLLAMA_MODEL,
        "messages": [{"role": "user", "content": prompt}],
        "stream": False,
        "options": {"temperature": 0.7},
    }).encode()
    req = urllib.request.Request(
        OLLAMA_BASE + "/api/chat", data=body,
        headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=120) as r:
        data = json.loads(r.read())
    teks = (data.get("message") or {}).get("content", "").strip()
    if not teks:
        raise ValueError("respons Ollama kosong")
    return teks


def draft_followup(lead_id: str, provider: str = "template",
                   channel: str = "whatsapp", campaign_id: str | None = None,
                   akun_operator_id: str | None = None) -> dict:
    """Susun + simpan draf follow-up (status='draf', TIDAK dikirim).
    campaign_id: bila diisi, draf diatribusikan ke campaign itu (dipakai
    runner); bila kosong, pakai campaign dari stage lead (perilaku Fase 2).
    G3: draf tercatat beserta akun pengirimnya (akun_operator_id).
    Return {lead_id, draf, provider, fallback, alasan}."""
    ctx = build_context(lead_id)
    stage = ctx["stage"] or {}
    if campaign_id is None:
        campaign_id = stage.get("campaign_id")
    draf = None
    dipakai, fallback, alasan = provider, False, ""
    if provider == "ollama":
        try:
            draf = _draf_ollama(ctx)
        except Exception as e:  # noqa: BLE001 — fallback terdokumentasi
            dipakai, fallback = "template", True
            alasan = f"Ollama gagal ({type(e).__name__}: {e}) — fallback template"
    if draf is None:
        draf = _draf_template(ctx)
    # Larangan identik beruntun: bila sama dengan draf terakhir, pilih variasi lain.
    terakhir = db.query_one(
        "SELECT isi FROM messages WHERE lead_id = %s AND arah='keluar' "
        "AND status='draf' ORDER BY waktu DESC LIMIT 1" % db.esc(lead_id))
    percobaan = 0
    while terakhir and terakhir["isi"] == draf and percobaan < 5:
        draf = _draf_template(ctx)
        percobaan += 1
    db.exec_sql(
        "INSERT INTO messages (lead_id, campaign_id, arah, isi, channel, status, akun_operator_id, waktu) "
        "VALUES (%s, %s, 'keluar', %s, %s, 'draf', %s, now())"
        % (db.esc(lead_id), db.esc(campaign_id) if campaign_id else "NULL",
           db.esc(draf), db.esc(channel),
           db.esc(akun_operator_id) if akun_operator_id else "NULL"))
    return {"lead_id": lead_id, "draf": draf, "provider": dipakai,
            "fallback": fallback, "alasan": alasan,
            "stage": stage.get("kategori"), "panjang": len(draf)}


if __name__ == "__main__":
    import sys
    prov = sys.argv[2] if len(sys.argv) > 2 else "template"
    print(json.dumps(draft_followup(sys.argv[1], prov), ensure_ascii=False, indent=2))
