#!/usr/bin/env python3
"""Channel kirim CRM Studio — Fase 3 (multi-channel).

Stdlib saja. Satu registry untuk WhatsApp (WAHA), Telegram (Bot API),
Messenger (Graph API). Semua kirim melewati guard yang sama (R4 + R9):
jam aktif 09:00-20:00 WIB, campaign berstatus `berjalan`, lead tidak Blokir,
tidak ada pesan identik beruntun, anti-duplikat, batas harian.
Dry-run adalah default: tanpa `--send` / `dry_run=False`, tidak ada API
channel yang dipanggil — hanya draf yang dicatat.

Kredensial (nilai tidak pernah dicetak ke log):
- WhatsApp: `code/.env.waha` (WAHA_API_KEY) — sudah ada sejak Fase 1.
- Telegram: `code/.env.telegram` (TELEGRAM_BOT_TOKEN) — bila tidak ada,
  fallback ke surrogate konektor `custom.telegram` (@mybinder_bot; gate
  Telegram 30 Nov 2026 — token mentah tidak pernah dibaca/dicetak;
  surrogate ditukar proxy egress menjadi token asli saat request ke
  api.telegram.org; pola sama seperti get_me.py, surrogate mentah di path
  URL tanpa encode). Tanpa semua sumber itu, kirim Telegram menolak
  dengan pesan jelas. Override uji: env TELEGRAM_BOT_TOKEN +
  TELEGRAM_API_BASE.
- Messenger: `code/.env.messenger` (MESSENGER_PAGE_TOKEN) — BELUM ADA:
  butuh Page access token dari Patria. Tanpa file ini, kirim Messenger
  menolak dengan pesan jelas. Override uji: env MESSENGER_PAGE_TOKEN +
  MESSENGER_API_BASE.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import crm_db as db
import funnel

WIB = ZoneInfo("Asia/Jakarta")
BASE = Path(__file__).resolve().parent
WAHA_URL = "http://127.0.0.1:3000"
SESSION = "crm-pilot"
TELEGRAM_API = "https://api.telegram.org"
MESSENGER_API = "https://graph.facebook.com/v21.0"
SEND_TIMEOUT = 120
JAM_MULAI, JAM_SELESAI = 9, 20  # jam aktif WIB (R4)

# channel -> kolom identitas di tabel leads
IDENTITAS = {"whatsapp": "telepon", "telegram": "telegram_chat_id",
             "messenger": "messenger_psid"}
CHANNELS = ["whatsapp", "telegram", "messenger"]


def read_secret(path: Path, key: str) -> str | None:
    """Baca satu kunci dari file .env (nama file saja yang dicatat)."""
    if not path.exists():
        return None
    for line in path.read_text().splitlines():
        if line.startswith(key + "="):
            v = line.split("=", 1)[1].strip()
            return v or None
    return None


def _surrogate_telegram_token() -> str | None:
    """Surrogate konektor custom.telegram (@mybinder_bot).

    Token mentah tidak pernah dibaca/dicetak di sini — yang dikembalikan
    adalah surrogate `hsurr:...` yang ditukar proxy egress menjadi token
    asli saat request ke api.telegram.org (pola get_me.py). Gagal apa pun
    -> None (pemanggil menampilkan pesan error yang jelas).
    """
    try:
        sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
        from dynamic_credentials import dynamic_credential_entry
        entry = dynamic_credential_entry("custom.telegram")
        return str(entry["surrogate"]).strip() or None
    except Exception:
        return None


def telegram_token() -> str | None:
    """Urutan resolusi token Telegram: env -> .env.telegram -> surrogate
    konektor custom.telegram (gate 30 Nov 2026)."""
    return (os.environ.get("TELEGRAM_BOT_TOKEN")
            or read_secret(BASE / ".env.telegram", "TELEGRAM_BOT_TOKEN")
            or _surrogate_telegram_token())


def messenger_token() -> str | None:
    return os.environ.get("MESSENGER_PAGE_TOKEN") or read_secret(
        BASE / ".env.messenger", "MESSENGER_PAGE_TOKEN")


def channel_untuk_lead(lead: dict, daftar_channel: list[str]) -> str | None:
    """Channel pertama (urut daftar) yang identitasnya dimiliki lead."""
    for ch in daftar_channel:
        kolom = IDENTITAS.get(ch)
        if kolom and lead.get(kolom):
            return ch
    return None


def _jam_aktif(now=None) -> bool:
    now = now or datetime.now(WIB)
    return JAM_MULAI <= now.hour < JAM_SELESAI


def _cek_guard(lead_id: str, isi: str, campaign_id: str | None,
               channel: str, now=None) -> str | None:
    """Return alasan penolakan, atau None bila lolos semua guard."""
    if not _jam_aktif(now):
        return (f"di luar jam aktif (sekarang {(now or datetime.now(WIB)):%H:%M} "
                f"WIB, aktif {JAM_MULAI:02d}:00-{JAM_SELESAI:02d}:00)")
    stage = funnel.get_stage(lead_id)
    if stage and stage.get("kategori") == "blokir":
        return "lead berstatus Blokir (opt-out mutlak, R4)"
    if campaign_id:
        camp = db.query_one(
            "SELECT status, aturan FROM campaigns WHERE id = %s" % db.esc(campaign_id))
        if camp is None:
            return f"campaign {campaign_id} tidak ditemukan"
        if camp["status"] != "berjalan":
            return f"campaign berstatus {camp['status']} (bukan berjalan)"
        aturan = camp.get("aturan") or {}
        batas = int(aturan.get("batas_harian", 20))
        terkirim_hari_ini = int(db.query_scalar(
            "SELECT count(*) FROM messages WHERE campaign_id = %s AND arah = 'keluar' "
            "AND status = 'terkirim' AND waktu >= date_trunc('day', now())"
            % db.esc(campaign_id)))
        if terkirim_hari_ini >= batas:
            return f"batas harian tercapai ({terkirim_hari_ini}/{batas})"
        # Fase 5 — cap per pengirim + warm-up nomor (caps.py).
        import caps as caps_mod
        cek_cap = caps_mod.boleh_kirim(channel)
        if not cek_cap["boleh"]:
            return cek_cap["alasan"]
        sudah = db.query_one(
            "SELECT id FROM messages WHERE lead_id = %s AND campaign_id = %s "
            "AND arah = 'keluar' AND status = 'terkirim' LIMIT 1"
            % (db.esc(lead_id), db.esc(campaign_id)))
        if sudah:
            return "sudah terkirim di campaign ini (anti-duplikat)"
    terakhir = db.query_one(
        "SELECT isi FROM messages WHERE campaign_id = %s AND arah = 'keluar' "
        "AND status = 'terkirim' ORDER BY waktu DESC LIMIT 1"
        % db.esc(campaign_id)) if campaign_id else None
    if terakhir and (terakhir.get("isi") or "").strip() == isi.strip():
        return "pesan identik dengan kiriman terakhir campaign (dilarang beruntun)"
    return None


def _catat(lead_id: str, isi: str, channel: str, status: str,
           campaign_id: str | None) -> None:
    db.exec_sql(
        "INSERT INTO messages (lead_id, campaign_id, arah, isi, channel, status, waktu) "
        "VALUES (%s, %s, 'keluar', %s, %s, %s, now())"
        % (db.esc(lead_id), db.esc(campaign_id) if campaign_id else "NULL",
           db.esc(isi), db.esc(channel), db.esc(status)))


def _post_json(url: str, body: dict, headers: dict | None = None,
               timeout: int = 30) -> tuple[int, dict]:
    data = json.dumps(body).encode()
    req = urllib.request.Request(url, data=data, method="POST",
                                 headers={"Content-Type": "application/json",
                                          **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read() or b"{}")
        except Exception:
            return e.code, {"error": f"HTTP {e.code}"}


def _waha_kirim(telepon: str, isi: str) -> tuple[bool, str]:
    api_key = read_secret(BASE / ".env.waha", "WAHA_API_KEY")
    if not api_key:
        return False, "WAHA_API_KEY tidak ditemukan di code/.env.waha"
    code, resp = _post_json(
        f"{WAHA_URL}/api/sendText",
        {"chatId": f"{telepon}@c.us", "text": isi, "session": SESSION},
        headers={"x-api-key": api_key}, timeout=SEND_TIMEOUT)
    if code in (200, 201):
        return True, f"WAHA HTTP {code}"
    return False, f"WAHA HTTP {code}: {resp}"


def _telegram_kirim(chat_id: str, isi: str) -> tuple[bool, str]:
    token = telegram_token()
    if not token:
        return False, ("TELEGRAM_BOT_TOKEN tidak ditemukan "
                       "(code/.env.telegram belum ada — token tidak bisa "
                       "diambil dari sandbox; lihat fase3-design.md §0)")
    base = os.environ.get("TELEGRAM_API_BASE", TELEGRAM_API)
    code, resp = _post_json(f"{base}/bot{token}/sendMessage",
                            {"chat_id": chat_id, "text": isi}, timeout=30)
    if code == 200 and resp.get("ok") and (resp.get("result") or {}).get("message_id"):
        return True, f"Telegram message_id {(resp['result']['message_id'])}"
    return False, f"Telegram HTTP {code}: {resp}"


def _messenger_kirim(psid: str, isi: str) -> tuple[bool, str]:
    token = messenger_token()
    if not token:
        return False, ("MESSENGER_PAGE_TOKEN tidak ditemukan "
                       "(code/.env.messenger belum ada — butuh Page access "
                       "token dari Patria; lihat fase3-design.md §0)")
    base = os.environ.get("MESSENGER_API_BASE", MESSENGER_API)
    code, resp = _post_json(
        f"{base}/me/messages?access_token={token}",
        {"recipient": {"id": psid}, "message": {"text": isi}}, timeout=30)
    if code == 200 and resp.get("message_id"):
        return True, f"Messenger message_id {resp['message_id']}"
    return False, f"Messenger HTTP {code}: {resp}"


_PENGIRIM = {"whatsapp": _waha_kirim, "telegram": _telegram_kirim,
             "messenger": _messenger_kirim}


def kirim(lead_id: str, isi: str, channel: str, campaign_id: str | None = None,
          dry_run: bool = True, now=None) -> dict:
    """Kirim satu pesan lewat satu channel (dengan semua guard R4).
    dry_run=True (default): hanya catat sebagai draf, tanpa panggil API."""
    if channel not in CHANNELS:
        raise ValueError(f"channel tidak dikenal: {channel}")
    lead = db.query_one("SELECT * FROM leads WHERE id = %s" % db.esc(lead_id))
    if lead is None:
        raise ValueError(f"lead {lead_id} tidak ditemukan")
    kolom = IDENTITAS[channel]
    identitas = lead.get(kolom)
    if not identitas:
        return {"lead_id": lead_id, "channel": channel, "status": "dilewati",
                "alasan": f"lead tidak punya identitas {channel} ({kolom})"}
    if dry_run:
        _catat(lead_id, isi, channel, "draf", campaign_id)
        return {"lead_id": lead_id, "channel": channel, "status": "draf",
                "alasan": "dry-run (tidak memanggil API channel)"}
    alasan = _cek_guard(lead_id, isi, campaign_id, channel, now=now)
    if alasan:
        return {"lead_id": lead_id, "channel": channel, "status": "ditolak",
                "alasan": alasan}
    ok, info = _PENGIRIM[channel](str(identitas), isi)
    status = "terkirim" if ok else "gagal"
    _catat(lead_id, isi, channel, status, campaign_id)
    return {"lead_id": lead_id, "channel": channel, "status": status,
            "info": info}


def daftar_channel_campaign(campaign_id: str) -> list[str]:
    """Channel campaign: kolom `channels` bila terisi, fallback `[channel]`."""
    camp = db.query_one(
        "SELECT channel, channels FROM campaigns WHERE id = %s" % db.esc(campaign_id))
    if camp is None:
        raise ValueError(f"campaign {campaign_id} tidak ditemukan")
    chans = camp.get("channels")
    if chans:
        return [c for c in chans if c in CHANNELS]
    return [camp["channel"]] if camp["channel"] in CHANNELS else []
