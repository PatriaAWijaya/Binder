#!/usr/bin/env python3
"""Penerima webhook multi-channel CRM Studio — Fase 3 (WAHA + Telegram + Messenger).

Stdlib saja. Dengar di 127.0.0.1:3200 (localhost saja — semua pengirim webhook
satu host / proxy lokal dengan server ini, itu batas keamanannya).
Satu alur untuk semua channel: cocokkan identitas channel -> lead ->
`memory.log_reply` (intent + funnel + memori, sudah terbukti Fase 2).

Verifikasi per rute:
- WAHA: HMAC-SHA512 hex di header `X-Webhook-Hmac`, kunci dari
  `code/.env.webhook` (WEBHOOK_HMAC_KEY, mode 600).
- Telegram: bila `TELEGRAM_WEBHOOK_SECRET` ada di `code/.env.telegram`,
  header `X-Telegram-Bot-Api-Secret-Token` harus cocok; bila tidak ada
  secret, request diterima (localhost saja) dengan peringatan di log.
- Messenger: GET verifikasi `hub.verify_token` == MESSENGER_VERIFY_TOKEN
  (dari `code/.env.messenger`); POST: bila `MESSENGER_APP_SECRET` ada,
  header `X-Hub-Signature-256` = `sha256=` + HMAC-SHA256 body mentah.
  Tanpa secret, terima dengan peringatan (pola sama seperti WAHA).

Event yang diproses:
- WAHA `message` (abaikan fromMe, grup, status); `session.status` dicatat.
- Telegram `update.message` (abaikan tanpa text; abaikan `from.is_bot`).
- Messenger `entry[].messaging[]` (abaikan tanpa `message.text`:
  delivery/read/echo dicatat saja).
Balasan dari identitas channel yang tidak dikenal dicatat + diabaikan
(lead tidak dikarang, R5).

Jalankan: nohup python3 code/webhook_server.py > code/waha/webhook.log 2>&1 &
Port override: env WEBHOOK_PORT. DB override: env CRM_DB_NAME (uji).
"""
import hashlib
import hmac
import json
import os
import sys
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))

import crm_db as db  # noqa: E402
import memory  # noqa: E402

WIB = ZoneInfo("Asia/Jakarta")
BASE = Path(__file__).resolve().parent
LOG = BASE / "waha" / "webhook.log"
PORT = int(os.environ.get("WEBHOOK_PORT", "3200"))


def _baca_env(nama_file: str, kunci: str) -> str:
    path = BASE / nama_file
    if not path.exists():
        return ""
    for line in path.read_text().splitlines():
        if line.startswith(kunci + "="):
            return line.split("=", 1)[1].strip()
    return ""


HMAC_KEY = _baca_env(".env.webhook", "WEBHOOK_HMAC_KEY")
TELEGRAM_SECRET = (_baca_env(".env.telegram", "TELEGRAM_WEBHOOK_SECRET")
                   or os.environ.get("TELEGRAM_WEBHOOK_SECRET", ""))
MESSENGER_VERIFY = (_baca_env(".env.messenger", "MESSENGER_VERIFY_TOKEN")
                    or os.environ.get("MESSENGER_VERIFY_TOKEN", ""))
MESSENGER_SECRET = (_baca_env(".env.messenger", "MESSENGER_APP_SECRET")
                    or os.environ.get("MESSENGER_APP_SECRET", ""))


def log(baris: str) -> None:
    ts = datetime.now(WIB).strftime("%Y-%m-%d %H:%M:%S")
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(f"[{ts} WIB] {baris}\n")


def _akun_penerima(channel: str) -> str | None:
    """Akun penerima balasan masuk (G3): akun default channel itu.
    Balasan tercatat beserta akun penerimanya di messages.akun_operator_id.
    None bila channel belum punya akun terdaftar (perilaku lama)."""
    try:
        row = db.query_one(
            "SELECT id FROM akun_operator WHERE channel = %s AND default_akun "
            "ORDER BY dibuat LIMIT 1" % db.esc(channel))
    except SystemExit:
        return None  # DB lama tanpa migrasi 006
    return row["id"] if row else None


def _provider_sudah_diproses(provider_msg_id: str | None) -> bool:
    """Idempotensi webhook (Tahap 1): provider message id sudah pernah
    diantrekan? Tanpa id provider, tidak ada dedup (diproses biasa).
    Gagal cek (mis. skema belum 012) -> False + log: pesan tetap dicatat,
    webhook tidak boleh mati karena cek dedup."""
    if not provider_msg_id:
        return False
    try:
        row = db.query_one(
            "SELECT id FROM antrean_balasan WHERE provider_msg_id = %s"
            % db.esc(provider_msg_id))
    except (Exception, SystemExit) as e:  # noqa: BLE001 — dedup best-effort
        log(f"PERINGATAN: cek dedup gagal ({e}) — diproses biasa")
        return False
    return row is not None


def _antrekan_balasan(message_id: str, provider_msg_id: str | None,
                      lead_id: str, channel: str) -> None:
    """Antrekan satu pesan masuk untuk worker balasan real-time + cap
    provider_msg_id di baris pesannya. ON CONFLICT DO NOTHING: webhook
    yang sama yang datang dua kali (retry provider) hanya menghasilkan
    satu baris antrean, jadi worker hanya membalas sekali. Gagal antre
    (mis. skema belum 012) -> log saja: pesan sudah tercatat di messages
    lewat log_reply, webhook tetap menjawab 200."""
    try:
        if provider_msg_id:
            db.exec_sql(
                "UPDATE messages SET provider_msg_id = %s WHERE id = %s"
                % (db.esc(provider_msg_id), db.esc(message_id)))
        db.exec_sql(
            "INSERT INTO antrean_balasan (message_masuk_id, provider_msg_id, "
            "lead_id, channel) VALUES (%s, %s, %s, %s) "
            "ON CONFLICT (provider_msg_id) WHERE provider_msg_id IS NOT NULL "
            "DO NOTHING"
            % (db.esc(message_id),
               db.esc(provider_msg_id) if provider_msg_id else "NULL",
               db.esc(lead_id), db.esc(channel)))
    except (Exception, SystemExit) as e:  # noqa: BLE001 — antrean best-effort
        log(f"PERINGATAN: antrekan balasan gagal ({e}) — pesan tetap tercatat")


def tangani_pesan(payload: dict) -> dict:
    """Proses satu event message WAHA. Return ringkasan (untuk log/respons)."""
    dari = payload.get("from") or ""
    telepon = db.norm_phone(dari.split("@")[0])
    isi = payload.get("body") or ""
    if payload.get("fromMe"):
        return {"aksi": "abaikan", "alasan": "fromMe"}
    if payload.get("isGroup") or "@g.us" in dari:
        return {"aksi": "abaikan", "alasan": "grup"}
    if not isi.strip():
        return {"aksi": "abaikan", "alasan": "isi kosong"}
    if not telepon:
        return {"aksi": "abaikan", "alasan": f"telepon tidak valid: {dari}"}
    lead = db.query_one(
        "SELECT id, nama FROM leads WHERE telepon = %s" % db.esc(telepon))
    if lead is None:
        return {"aksi": "abaikan", "alasan": f"lead tidak dikenal: {telepon}"}
    provider_msg_id = (("whatsapp:" + str(payload["id"]))
                       if payload.get("id") else None)
    if _provider_sudah_diproses(provider_msg_id):
        return {"aksi": "duplikat",
                "alasan": f"provider message id sudah diproses: {provider_msg_id}"}
    hasil = memory.log_reply(lead["id"], isi, channel="whatsapp",
                             akun_operator_id=_akun_penerima("whatsapp"))
    _antrekan_balasan(hasil["message_id"], provider_msg_id, lead["id"],
                      "whatsapp")
    hasil["nama"] = lead["nama"]
    hasil["aksi"] = "diproses"
    return hasil


def tangani_telegram(update: dict) -> dict:
    """Proses satu update Telegram Bot API. Return ringkasan."""
    pesan = update.get("message") or {}
    if not pesan:
        return {"aksi": "abaikan", "alasan": "bukan message"}
    pengirim = pesan.get("from") or {}
    if pengirim.get("is_bot"):
        return {"aksi": "abaikan", "alasan": "pesan dari bot"}
    isi = (pesan.get("text") or "").strip()
    if not isi:
        return {"aksi": "abaikan", "alasan": "tanpa teks"}
    chat_id = str((pesan.get("chat") or {}).get("id") or "")
    if not chat_id:
        return {"aksi": "abaikan", "alasan": "tanpa chat id"}
    lead = db.query_one(
        "SELECT id, nama FROM leads WHERE telegram_chat_id = %s" % db.esc(chat_id))
    if lead is None:
        return {"aksi": "abaikan",
                "alasan": f"lead tidak dikenal (telegram_chat_id {chat_id})"}
    provider_msg_id = (("telegram:" + str(pesan["message_id"]))
                       if pesan.get("message_id") is not None else None)
    if _provider_sudah_diproses(provider_msg_id):
        return {"aksi": "duplikat",
                "alasan": f"provider message id sudah diproses: {provider_msg_id}"}
    hasil = memory.log_reply(lead["id"], isi, channel="telegram",
                             akun_operator_id=_akun_penerima("telegram"))
    _antrekan_balasan(hasil["message_id"], provider_msg_id, lead["id"],
                      "telegram")
    hasil["nama"] = lead["nama"]
    hasil["aksi"] = "diproses"
    return hasil


def tangani_messenger(data: dict) -> dict:
    """Proses satu webhook Messenger (object=page). Return ringkasan."""
    diproses, diabaikan = 0, 0
    for entry in data.get("entry") or []:
        for ev in entry.get("messaging") or []:
            msg = ev.get("message") or {}
            isi = (msg.get("text") or "").strip()
            psid = str((ev.get("sender") or {}).get("id") or "")
            if not isi or not psid or msg.get("is_echo"):
                diabaikan += 1
                continue
            lead = db.query_one(
                "SELECT id, nama FROM leads WHERE messenger_psid = %s"
                % db.esc(psid))
            if lead is None:
                diabaikan += 1
                log(f"messenger: lead tidak dikenal (psid {psid})")
                continue
            provider_msg_id = (("messenger:" + str(msg["mid"]))
                               if msg.get("mid") else None)
            if _provider_sudah_diproses(provider_msg_id):
                diabaikan += 1
                continue
            hasil = memory.log_reply(lead["id"], isi, channel="messenger",
                                     akun_operator_id=_akun_penerima("messenger"))
            _antrekan_balasan(hasil["message_id"], provider_msg_id,
                              lead["id"], "messenger")
            diproses += 1
    return {"aksi": "diproses", "diproses": diproses, "diabaikan": diabaikan}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):  # matikan log default ke stderr
        pass

    def _kirim(self, kode: int, obj: dict | None = None, mentah: bytes | None = None,
               tipe: str = "application/json") -> None:
        data = mentah if mentah is not None else json.dumps(
            obj or {}, ensure_ascii=False).encode()
        self.send_response(kode)
        self.send_header("Content-Type", tipe)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        parsed = urlparse(self.path)
        if self.path == "/health" or parsed.path == "/health":
            self._kirim(200, {"ok": True})
            return
        if parsed.path == "/messenger/webhook":
            q = parse_qs(parsed.query)
            mode = (q.get("hub.mode") or [""])[0]
            token = (q.get("hub.verify_token") or [""])[0]
            challenge = (q.get("hub.challenge") or [""])[0]
            if mode == "subscribe" and token and token == MESSENGER_VERIFY:
                self._kirim(200, mentah=challenge.encode(), tipe="text/plain")
                log("messenger: verifikasi webhook OK")
            else:
                log("messenger: verifikasi webhook GAGAL (token tidak cocok)")
                self._kirim(403, {"error": "verify token tidak cocok"})
            return
        self._kirim(404, {"error": "tidak dikenal"})

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        if path not in ("/waha/webhook", "/telegram/webhook", "/messenger/webhook"):
            self._kirim(404, {"error": "tidak dikenal"})
            return
        try:
            panjang = int(self.headers.get("Content-Length") or 0)
            raw = self.rfile.read(panjang)
        except Exception as e:  # noqa: BLE001
            self._kirim(400, {"error": f"body tidak valid: {e}"})
            return
        # --- verifikasi pengirim per rute ---
        if path == "/waha/webhook" and HMAC_KEY:
            sig = self.headers.get("X-Webhook-Hmac") or ""
            hitung = hmac.new(HMAC_KEY.encode(), raw, hashlib.sha512).hexdigest()
            if not hmac.compare_digest(sig, hitung):
                log("PERINGATAN: HMAC WAHA tidak cocok — request ditolak")
                self._kirim(401, {"error": "hmac tidak cocok"})
                return
        if path == "/telegram/webhook" and TELEGRAM_SECRET:
            token = self.headers.get("X-Telegram-Bot-Api-Secret-Token") or ""
            if not hmac.compare_digest(token, TELEGRAM_SECRET):
                log("PERINGATAN: secret Telegram tidak cocok — request ditolak")
                self._kirim(401, {"error": "secret tidak cocok"})
                return
        if path == "/messenger/webhook" and MESSENGER_SECRET:
            sig = self.headers.get("X-Hub-Signature-256") or ""
            hitung = "sha256=" + hmac.new(
                MESSENGER_SECRET.encode(), raw, hashlib.sha256).hexdigest()
            if not hmac.compare_digest(sig, hitung):
                log("PERINGATAN: signature Messenger tidak cocok — request ditolak")
                self._kirim(401, {"error": "signature tidak cocok"})
                return
        try:
            data = json.loads(raw or b"{}")
        except Exception as e:  # noqa: BLE001
            self._kirim(400, {"error": f"body tidak valid: {e}"})
            return
        try:
            if path == "/waha/webhook":
                event = data.get("event")
                payload = data.get("payload") or {}
                if event == "message":
                    hasil = tangani_pesan(payload)
                    log(f"waha message {hasil.get('aksi')} {payload.get('from')}: {hasil}")
                    self._kirim(200, {"ok": True, **{k: v for k, v in hasil.items()
                                                     if k in ("aksi", "intent", "dari", "ke")}})
                elif event == "session.status":
                    log(f"session.status: {payload}")
                    self._kirim(200, {"ok": True})
                else:
                    log(f"waha event diabaikan: {event}")
                    self._kirim(200, {"ok": True, "aksi": "diabaikan"})
            elif path == "/telegram/webhook":
                hasil = tangani_telegram(data)
                log(f"telegram {hasil.get('aksi')}: {hasil}")
                self._kirim(200, {"ok": True, "aksi": hasil.get("aksi")})
            elif path == "/messenger/webhook":
                if data.get("object") != "page":
                    self._kirim(200, {"ok": True, "aksi": "diabaikan"})
                    return
                hasil = tangani_messenger(data)
                log(f"messenger {hasil}")
                self._kirim(200, {"ok": True, "aksi": hasil.get("aksi")})
        except Exception as e:  # noqa: BLE001
            log(f"ERROR proses {path}: {type(e).__name__}: {e}")
            self._kirim(500, {"error": str(e)})


def main() -> int:
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    log(f"webhook server jalan di 127.0.0.1:{PORT} (DB: {db.db_name()}) "
        f"[waha+telegram+messenger]")
    print(f"webhook server: http://127.0.0.1:{PORT} (DB {db.db_name()}) "
          f"[waha+telegram+messenger]")
    srv.serve_forever()
    return 0


if __name__ == "__main__":
    sys.exit(main())
