#!/usr/bin/env python3
"""Tunggu balasan Patria (chat 193077965) untuk gate Telegram Fase 3.

Poll getUpdates (surrogate custom.telegram) sampai balasan tiba atau
batas waktu habis. TIDAK PERNAH menyimpan/mencetak isi pesan: yang
dicatat hanya message_id, tanggal, intent, dan hasil webhook.
Jalur produksi diuji apa adanya: update asli di-POST ke webhook lokal
(127.0.0.1:3200/telegram/webhook) dan hasilnya dicatat.
"""
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
sys.path.insert(0, str(Path(__file__).resolve().parent))
from dynamic_credentials import dynamic_credential_entry, read_json_response  # noqa: E402

BASE = Path(__file__).resolve().parent
WIB = ZoneInfo("Asia/Jakarta")
CHAT_ID = 193077965
OFFSET_AWAL = 87423127
BATAS_MENIT = 30
WEBHOOK_URL = "http://127.0.0.1:3200/telegram/webhook"


def _surr() -> str:
    return str(dynamic_credential_entry("custom.telegram")["surrogate"]).strip()


def _api(method: str, params: dict | None = None) -> dict:
    url = "https://api.telegram.org/bot" + _surr() + "/" + method
    if params:
        url += "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url)
    with urllib.request.urlopen(req, timeout=35) as r:
        return read_json_response(r)


def _log(rec: dict) -> None:
    rec["gate"] = "telegram-fase3"
    rec["waktu_wib"] = datetime.now(WIB).strftime("%Y-%m-%d %H:%M:%S WIB")
    with open(BASE / "data" / "telegram-gate.jsonl", "a") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")


def main() -> int:
    import intent as intent_mod

    mulai = time.time()
    batas = mulai + BATAS_MENIT * 60
    offset = OFFSET_AWAL
    while time.time() < batas:
        try:
            data = _api("getUpdates", {"offset": offset, "timeout": 30})
        except Exception as e:
            print(f"[{datetime.now(WIB):%H:%M:%S}] getUpdates gagal: {type(e).__name__} — coba lagi")
            time.sleep(5)
            continue
        for u in data.get("result") or []:
            offset = max(offset, int(u.get("update_id", 0)) + 1)
            m = u.get("message") or {}
            chat = m.get("chat") or {}
            frm = m.get("from") or {}
            if chat.get("id") != CHAT_ID or frm.get("is_bot"):
                continue
            isi = (m.get("text") or "").strip()
            if not isi:
                continue
            intent, conf, cocok = intent_mod.classify(isi)
            rec = {"langkah": "balasan_tiba",
                   "message_id": m.get("message_id"),
                   "date_epoch": m.get("date"),
                   "chat_id": CHAT_ID, "username": "patriawijaya",
                   "intent": intent, "confidence": round(conf, 3),
                   "kata_kunci": cocok}
            # Jalur produksi: POST update asli ke webhook lokal.
            try:
                body = json.dumps(u).encode()
                req = urllib.request.Request(
                    WEBHOOK_URL, data=body, method="POST",
                    headers={"Content-Type": "application/json"})
                with urllib.request.urlopen(req, timeout=15) as r:
                    rec["webhook"] = json.loads(r.read() or b"{}")
            except urllib.error.HTTPError as e:
                rec["webhook"] = {"http_error": e.code}
            except Exception as e:
                rec["webhook"] = {"error": type(e).__name__}
            with open(BASE / "data" / "telegram-gate-reply.json", "w") as f:
                json.dump(rec, f, ensure_ascii=False, indent=2)
            _log(rec)
            print("BALASAN TIBA: message_id", rec["message_id"],
                  "| intent", intent, "| webhook", rec.get("webhook"))
            return 0
        sisa = int(batas - time.time())
        if sisa > 0:
            print(f"[{datetime.now(WIB):%H:%M:%S}] menunggu balasan... (sisa ~{sisa // 60} mnt)")
    _log({"langkah": "balasan_belum_tiba",
          "catatan": f"tidak ada balasan dari chat {CHAT_ID} dalam {BATAS_MENIT} menit"})
    print("BATAS WAKTU HABIS: balasan belum tiba")
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
