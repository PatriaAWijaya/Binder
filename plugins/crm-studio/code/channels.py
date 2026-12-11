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

Fase 3 (G3, 4 Des 2026) — multi-akun: tiap channel bisa menautkan
BEBERAPA akun (`akun_operator`, sql/006_multiakun.sql). Satu akun jadi
default per channel; campaign bisa memilih akun pengirim atau rotasi
otomatis antar akun; caps + jam tenang berlaku PER AKUN (caps.py).
Channel kirim yang berjalan: whatsapp / telegram / messenger. DM Instagram
(R43: V9 "lewati IG dulu" dicabut KHUSUS penautan — penautan lewat OAuth
Meta 1 klik; jalur kirim DM IG menyusul), Threads, LinkedIn, TikTok:
penautan OAuth identitas (R43); kirim DM otomatis di Threads/LinkedIn/
TikTok TIDAK dibangun (kebijakan platform — lihat rule.md R43).
"""
import base64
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
import lisensi as lisensi_mod

WIB = ZoneInfo("Asia/Jakarta")
BASE = Path(__file__).resolve().parent
WAHA_URL = os.environ.get("WAHA_URL", "http://127.0.0.1:3000")
SESSION = "crm-pilot"
TELEGRAM_API = "https://api.telegram.org"
MESSENGER_API = "https://graph.facebook.com/v21.0"
SEND_TIMEOUT = 120
JAM_MULAI, JAM_SELESAI = 9, 20  # jam aktif WIB (R4)

# channel -> kolom identitas di tabel leads
IDENTITAS = {"whatsapp": "telepon", "telegram": "telegram_chat_id",
             "messenger": "messenger_psid"}
CHANNELS = ["whatsapp", "telegram", "messenger"]
# Semua channel kartu Pengaturan (G3): 3 kirim-otomatis + 4 penautan/manual.
CHANNELS_ALL = ["whatsapp", "telegram", "messenger", "instagram",
                "threads", "linkedin", "tiktok"]
CHANNEL_LABELS = {"whatsapp": "WhatsApp", "telegram": "Telegram",
                  "messenger": "Messenger", "instagram": "DM Instagram",
                  "threads": "Threads", "linkedin": "LinkedIn",
                  "tiktok": "TikTok"}
# Channel yang kirimnya masih manual dulu (otomasi penuh menunggu spike).
CHANNEL_MANUAL = ("instagram", "threads", "linkedin", "tiktok")


# ---------------- registri akun bersama (G3, sql/006) ----------------

def daftar_akun(channel: str | None = None) -> list[dict]:
    """Semua akun tertaut (atau satu channel), default dulu.
    DB lama tanpa migrasi 006 -> [] (bukan galat), supaya kirim tetap jalan."""
    where = "" if channel is None else "WHERE channel = %s" % db.esc(channel)
    try:
        return db.query(
            "SELECT * FROM akun_operator %s "
            "ORDER BY channel, default_akun DESC, dibuat" % where)
    except SystemExit:
        return []


def akun_default(channel: str) -> dict | None:
    try:
        return db.query_one(
            "SELECT * FROM akun_operator WHERE channel = %s AND default_akun "
            "ORDER BY dibuat LIMIT 1" % db.esc(channel))
    except SystemExit:
        return None


def akun_by_id(akun_id: str) -> dict | None:
    return db.query_one(
        "SELECT * FROM akun_operator WHERE id = %s" % db.esc(akun_id))


def jumlah_akun_tertaut() -> int:
    """Jumlah akun operator tertaut TOTAL (semua channel, status != 'putus').

    DB lama tanpa migrasi 006 -> 0 (bukan galat), supaya penautan tetap
    jalan sampai migrasi diterapkan."""
    try:
        return int(db.query_scalar(
            "SELECT count(*) FROM akun_operator WHERE status <> 'putus'"))
    except SystemExit:
        return 0


def jumlah_akun_channel(channel: str) -> int:
    """Jumlah akun operator tertaut pada SATU channel (status != 'putus').

    Inilah yang dipakai cap tier lisensi (R19 L2, vonis 5 Des 2026):
    batas tier berlaku PER CHANNEL, bukan total semua channel.
    DB lama tanpa migrasi 006 -> 0 (bukan galat)."""
    try:
        return int(db.query_scalar(
            "SELECT count(*) FROM akun_operator WHERE channel = %s "
            "AND status <> 'putus'" % db.esc(channel)))
    except SystemExit:
        return 0


def tautkan_akun(channel: str, handle: str, nama_tampilan: str | None = None,
                 status: str = "warm-up", cap_maks: int = 100,
                 mulai: str | None = None,
                 akun_sesi: str | None = None) -> dict:
    """Tautkan satu akun ke channel. Akun pertama channel jadi default.
    Handle dibersihkan (tanpa spasi); tanpa vonis V5, ini akun klien sendiri.

    Cap tier lisensi (R19 L2, vonis 5 Des 2026): menautkan akun BARU butuh
    lisensi aktif, dan jumlah akun tertaut PADA CHANNEL INI tidak boleh
    melewati batas tier PER CHANNEL (C: 1, B: 5, A: 10, UNIVERSAL setara
    A: 10 per channel). Menautkan ulang (channel, handle) yang SUDAH ada
    adalah update (nama/status/cap) — cek cap dilewati, tapi lisensi
    aktif tetap wajib.
    """
    if channel not in CHANNELS_ALL:
        raise ValueError(f"channel tidak dikenal: {channel}")
    handle = (handle or "").strip()
    if not handle:
        raise ValueError("nama/nomor akun wajib diisi")
    if status not in ("aktif", "warm-up", "terbatas", "putus"):
        raise ValueError(f"status tidak dikenal: {status}")
    try:
        sudah_ada = db.query_one(
            "SELECT id FROM akun_operator WHERE channel = %s AND handle = %s"
            % (db.esc(channel), db.esc(handle)))
    except SystemExit:
        sudah_ada = None
    st = lisensi_mod.status_lisensi(akun_sesi=akun_sesi)
    if not st["aktif"]:
        raise ValueError("tautkan akun butuh lisensi aktif — aktifkan dulu "
                         "di Pengaturan → Lisensi")
    if sudah_ada is None:
        batas = st["batas_akun"]
        if batas is not None:
            jumlah = jumlah_akun_channel(channel)
            if jumlah >= batas:
                raise ValueError(
                    f"{lisensi_mod.nama_lisensi(st['tier'])} mengizinkan "
                    f"{batas} akun operator per channel — channel "
                    f"{CHANNEL_LABELS.get(channel, channel)} sudah ada "
                    f"{jumlah} akun tertaut, naikkan lisensi untuk "
                    "menambah akun")
    ada_default = akun_default(channel) is not None
    mulai_sql = ("CURRENT_DATE" if mulai is None
                 else "date %s" % db.esc(mulai))
    db.exec_sql(
        "INSERT INTO akun_operator (channel, handle, nama_tampilan, status, "
        "default_akun, mulai, cap_maks) VALUES (%s, %s, %s, %s, %s, %s, %d) "
        "ON CONFLICT (channel, handle) DO UPDATE SET nama_tampilan = "
        "EXCLUDED.nama_tampilan, status = EXCLUDED.status, "
        "cap_maks = EXCLUDED.cap_maks"
        % (db.esc(channel), db.esc(handle),
           db.esc(nama_tampilan or handle), db.esc(status),
           "TRUE" if not ada_default else "FALSE", mulai_sql, cap_maks))
    row = akun_by_id(db.query_scalar(
        "SELECT id FROM akun_operator WHERE channel = %s AND handle = %s"
        % (db.esc(channel), db.esc(handle))))
    assert row is not None
    return row


def putuskan_akun(akun_id: str) -> dict:
    """Putuskan akun (hapus dari registri). Akun default tidak bisa diputus
    sebelum ada default lain — pindahkan default dulu."""
    row = akun_by_id(akun_id)
    if row is None:
        raise ValueError(f"akun {akun_id} tidak ditemukan")
    if row.get("default_akun"):
        lain = db.query_one(
            "SELECT id FROM akun_operator WHERE channel = %s AND id <> %s "
            "AND status <> 'putus' ORDER BY dibuat LIMIT 1"
            % (db.esc(row["channel"]), db.esc(akun_id)))
        if lain is None:
            raise ValueError(
                "akun default tidak bisa diputus — ini satu-satunya akun "
                "channel ini (tautkan akun lain dulu)")
        jadikan_default(lain["id"])
    db.exec_sql("DELETE FROM akun_operator WHERE id = %s" % db.esc(akun_id))
    return row


def jadikan_default(akun_id: str) -> dict:
    """Jadikan satu akun sebagai default channel-nya (tunggal per channel)."""
    row = akun_by_id(akun_id)
    if row is None:
        raise ValueError(f"akun {akun_id} tidak ditemukan")
    db.exec_sql("UPDATE akun_operator SET default_akun = FALSE "
                "WHERE channel = %s" % db.esc(row["channel"]))
    db.exec_sql("UPDATE akun_operator SET default_akun = TRUE WHERE id = %s"
                % db.esc(akun_id))
    return akun_by_id(akun_id) or row


def pilih_akun(channel: str, beban_tambahan: dict | None = None) -> dict | None:
    """Pilih SATU akun pengirim untuk channel ini (rotasi otomatis).

    Aturan: hanya status aktif/warm-up; lewati akun yang cap hariannya
    tercapai atau berstatus putus/terbatas; pilih yang pemakaiannya hari
    ini paling sedikit (round-robin lewat beban paling ringan); seri
    dimenangkan akun default. `beban_tambahan` = {akun_id: n} kiriman
    dalam putaran ini yang belum tercatat di DB (dipakai runner).
    Return None bila tidak ada akun yang bisa kirim.
    """
    import caps as caps_mod
    beban_tambahan = beban_tambahan or {}
    kandidat = []
    for akun in daftar_akun(channel):
        if akun.get("status") not in ("aktif", "warm-up"):
            continue
        info = caps_mod.boleh_kirim_akun(akun["id"])
        if not info["boleh"]:
            continue
        terpakai = info["terpakai"] + int(beban_tambahan.get(akun["id"], 0))
        kandidat.append((terpakai, 0 if akun.get("default_akun") else 1,
                         akun))
    if not kandidat:
        return None
    kandidat.sort(key=lambda t: (t[0], t[1]))
    return kandidat[0][2]


def akun_pengirim_campaign(campaign_id: str) -> dict | None:
    """Akun pengirim yang dipilih campaign (NULL = default channel)."""
    camp = db.query_one(
        "SELECT akun_operator_id, channel FROM campaigns WHERE id = %s"
        % db.esc(campaign_id))
    if camp is None:
        return None
    if camp.get("akun_operator_id"):
        row = akun_by_id(camp["akun_operator_id"])
        if row is not None:
            return row
    return akun_default(camp["channel"])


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
               channel: str, now=None, akun_operator_id: str | None = None) -> str | None:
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
        # Fase 5 — cap per pengirim + warm-up nomor (caps.py);
        # Fase 3 (G3): cap berlaku PER AKUN, bukan per channel.
        import caps as caps_mod
        if akun_operator_id:
            cek_cap = caps_mod.boleh_kirim_akun(akun_operator_id)
        else:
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
           campaign_id: str | None, akun_operator_id: str | None = None) -> str:
    """Catat satu pesan keluar; kembalikan id barisnya (Tahap 1: worker
    butuh id untuk balasan_ai.message_keluar_id)."""
    return db.insert_returning_id(
        "INSERT INTO messages (lead_id, campaign_id, arah, isi, channel, status, "
        "akun_operator_id, waktu) VALUES (%s, %s, 'keluar', %s, %s, %s, %s, now()) RETURNING id"
        % (db.esc(lead_id), db.esc(campaign_id) if campaign_id else "NULL",
           db.esc(isi), db.esc(channel), db.esc(status),
           db.esc(akun_operator_id) if akun_operator_id else "NULL"))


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


def kirim_teks_waha(telepon: str, isi: str) -> tuple[bool, str]:
    """Kirim teks WA lewat sesi WAHA crm-pilot — pembungkus publik
    _waha_kirim untuk pemakaian di luar campaign (mis. notifikasi
    konfirmasi bayar R42b). Tanpa guard campaign (R4): pemanggil yang
    memutuskan kapan layak kirim."""
    return _waha_kirim(telepon, isi)


_MIMETYPE_BUKTI = {".png": "image/png", ".jpg": "image/jpeg",
                   ".jpeg": "image/jpeg", ".webp": "image/webp",
                   ".pdf": "application/pdf"}


def kirim_media_waha(telepon: str, isi_bukti: bytes, nama_file: str,
                     caption: str) -> tuple[bool, str]:
    """Kirim bukti sebagai media WA lewat sesi WAHA crm-pilot:
    gambar (PNG/JPG/WebP) lewat /api/sendImage, PDF lewat /api/sendFile.
    Return (ok, info) seperti _waha_kirim."""
    api_key = read_secret(BASE / ".env.waha", "WAHA_API_KEY")
    if not api_key:
        return False, "WAHA_API_KEY tidak ditemukan di code/.env.waha"
    ekstensi = Path(nama_file).suffix.lower()
    mimetype = _MIMETYPE_BUKTI.get(ekstensi)
    if not mimetype:
        return False, f"tipe bukti tidak didukung: {ekstensi or '?'}"
    endpoint = "/api/sendImage" if mimetype.startswith("image/") \
        else "/api/sendFile"
    code, resp = _post_json(
        f"{WAHA_URL}{endpoint}",
        {"chatId": f"{telepon}@c.us", "session": SESSION,
         "file": {"mimetype": mimetype, "filename": Path(nama_file).name,
                  "data": base64.b64encode(isi_bukti).decode()},
         "caption": caption},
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
          dry_run: bool = True, now=None,
          akun_operator_id: str | None = None) -> dict:
    """Kirim satu pesan lewat satu channel (dengan semua guard R4).
    dry_run=True (default): hanya catat sebagai draf, tanpa panggil API.
    Akun pengirim: eksplisit > akun campaign > default channel itu.
    Pesan tercatat beserta akun pengirimnya (G3)."""
    if channel in CHANNEL_MANUAL:
        return {"lead_id": lead_id, "channel": channel, "status": "ditolak",
                "alasan": (f"{CHANNEL_LABELS[channel]}: penautan + pengiriman "
                           "manual dulu — otomasi penuh menunggu spike per "
                           "channel (batas jujur Fase 3)")}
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
    akun = None
    if akun_operator_id:
        akun = akun_by_id(akun_operator_id)
    if akun is None and campaign_id:
        akun = akun_pengirim_campaign(campaign_id)
    if akun is None:
        akun = akun_default(channel)
    akun_id = akun["id"] if akun else None
    if dry_run:
        mid = _catat(lead_id, isi, channel, "draf", campaign_id, akun_id)
        return {"lead_id": lead_id, "channel": channel, "status": "draf",
                "message_id": mid, "akun_operator_id": akun_id,
                "alasan": "dry-run (tidak memanggil API channel)"}
    alasan = _cek_guard(lead_id, isi, campaign_id, channel, now=now,
                        akun_operator_id=akun_id)
    if alasan:
        return {"lead_id": lead_id, "channel": channel, "status": "ditolak",
                "akun_operator_id": akun_id, "alasan": alasan}
    ok, info = _PENGIRIM[channel](str(identitas), isi)
    status = "terkirim" if ok else "gagal"
    mid = _catat(lead_id, isi, channel, status, campaign_id, akun_id)
    return {"lead_id": lead_id, "channel": channel, "status": status,
            "message_id": mid, "akun_operator_id": akun_id, "info": info}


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


# ---------------- status live per channel (kartu Pengaturan, G3) ----------------

def _http_get_json(url: str, headers: dict | None = None,
                   timeout: int = 8) -> dict | None:
    """GET JSON; None bila apa pun gagal (pemanggil menampilkan keadaan
    jujur, bukan galat mentah). Token tidak pernah dicatat."""
    try:
        req = urllib.request.Request(url, headers=headers or {})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read() or b"{}")
    except Exception:
        return None


def _waha_sesi() -> dict | None:
    """Status sesi WAHA crm-pilot (atau None bila WAHA tidak menjawab)."""
    api_key = read_secret(BASE / ".env.waha", "WAHA_API_KEY")
    if not api_key:
        return None
    data = _http_get_json(f"{WAHA_URL}/api/sessions",
                          headers={"x-api-key": api_key})
    if isinstance(data, list):
        for sesi in data:
            if sesi.get("name") == SESSION:
                return sesi
    return None


def status_channel(channel: str) -> dict:
    """Keadaan NYATA satu channel untuk kartu Pengaturan (G3).

    Tidak pernah menampilkan token/secret. Bila pemeriksaan live gagal,
    status memakai catatan jujur + tanggal verifikasi terakhir, bukan
    "Terhubung" palsu.
    """
    label = CHANNEL_LABELS.get(channel, channel)
    akun = daftar_akun(channel)
    if channel == "instagram":
        # R43 (vonis 7 Des 2026 ~10:01 WIB): V9 "lewati IG dulu" DICABUT
        # KHUSUS untuk penautan DM Instagram — akun IG Business yang
        # tertaut ke Page Facebook ikut terhubung lewat OAuth Meta.
        # Kirim DM IG lewat campaign BELUM dibangun (jalur kirim menyusul).
        aktif = [a for a in akun
                 if a.get("status") in ("aktif", "warm-up")]
        if aktif:
            nama = aktif[0].get("nama_tampilan") or aktif[0].get("handle")
            return {"channel": channel, "label": label, "terhubung": True,
                    "segera_hadir": False, "tampil": "Terhubung",
                    "detail": (f"Terhubung sebagai {nama} (lewat Page "
                               "Facebook). Kirim DM lewat campaign belum "
                               "dibangun — penautan sudah 1 klik."),
                    "akun": akun}
        return {"channel": channel, "label": label, "terhubung": False,
                "segera_hadir": False, "tampil": "Belum terhubung",
                "detail": ("Belum ada akun Instagram tertaut — hubungkan "
                           "lewat tombol Hubungkan Page Facebook di bawah "
                           "(akun Instagram Business yang tertaut ke Page "
                           "itu ikut terhubung)."),
                "akun": akun}
    if channel == "whatsapp":
        sesi = _waha_sesi()
        if sesi is None:
            return {"channel": channel, "label": label, "terhubung": False,
                    "segera_hadir": False, "tampil": "Belum terhubung",
                    "detail": ("WhatsApp belum bisa diperiksa — server WAHA "
                               "tidak menjawab. Coba lagi nanti."),
                    "akun": akun}
        status = (sesi.get("status") or "").upper()
        me = sesi.get("me") or {}
        nomor = (me.get("id") or "").split("@")[0]
        if status == "WORKING":
            return {"channel": channel, "label": label, "terhubung": True,
                    "segera_hadir": False, "tampil": "Terhubung",
                    "detail": ("Terhubung sebagai "
                               f"{me.get('pushName') or nomor} ({nomor})."),
                    "akun": akun}
        if status == "SCAN_QR_CODE":
            return {"channel": channel, "label": label, "terhubung": False,
                    "segera_hadir": False, "tampil": "Menunggu scan",
                    "detail": ("Buka WhatsApp di HP, pindai kode QR di bawah "
                               "ini untuk menyambungkan nomor ini."),
                    "akun": akun}
        return {"channel": channel, "label": label, "terhubung": False,
                "segera_hadir": False, "tampil": "Belum terhubung",
                "detail": f"Sesi WhatsApp berstatus {status or 'tidak dikenal'}.",
                "akun": akun}
    if channel == "telegram":
        token = telegram_token()
        if not token:
            return {"channel": channel, "label": label, "terhubung": False,
                    "segera_hadir": False, "tampil": "Belum terhubung",
                    "detail": "Bot Telegram belum tertaut.",
                    "akun": akun}
        base = os.environ.get("TELEGRAM_API_BASE", TELEGRAM_API)
        resp = _http_get_json(f"{base}/bot{token}/getMe")
        if resp and resp.get("ok"):
            nama = (resp.get("result") or {}).get("username") or "bot"
            return {"channel": channel, "label": label, "terhubung": True,
                    "segera_hadir": False, "tampil": "Terhubung",
                    "detail": f"Terhubung sebagai @{nama}.",
                    "akun": akun}
        # Token ada tapi getMe gagal (mis. token dirotasi) — jujur, bukan palsu.
        return {"channel": channel, "label": label, "terhubung": False,
                "segera_hadir": False, "tampil": "Perlu diperiksa",
                "detail": ("Bot Telegram tertaut, tapi pemeriksaan live gagal "
                           "— periksa token bot di @BotFather bila ini "
                           "berlanjut."),
                "akun": akun}
    if channel == "messenger":
        # Page PatriaBicara terhubung lewat konektor Meta Graph (gate lolos
        # 1 Des 2026) — token Page TIDAK disimpan di VM (.env.messenger hanya
        # berisi verify token + app secret). Bila token Page ada, verifikasi
        # live dipakai; bila tidak, status memakai akun terdaftar + tanggal
        # gate (jujur, bukan "Belum terhubung" palsu).
        token = messenger_token()
        if token:
            base = os.environ.get("MESSENGER_API_BASE", MESSENGER_API)
            resp = _http_get_json(
                f"{base}/me?fields=id,name&access_token={token}")
            if resp and resp.get("id"):
                return {"channel": channel, "label": label, "terhubung": True,
                        "segera_hadir": False, "tampil": "Terhubung",
                        "detail": f"Terhubung sebagai Page {resp.get('name')}.",
                        "akun": akun}
        aktif = [a for a in akun if a.get("status") in ("aktif", "warm-up")]
        if aktif:
            nama = aktif[0].get("nama_tampilan") or aktif[0].get("handle")
            return {"channel": channel, "label": label, "terhubung": True,
                    "segera_hadir": False, "tampil": "Terhubung",
                    "detail": (f"Terhubung sebagai Page {nama} — gate lolos "
                               "1 Des 2026 (kirim lewat konektor Meta Graph; "
                               "token Page tidak disimpan di VM)."),
                    "akun": akun}
        return {"channel": channel, "label": label, "terhubung": False,
                "segera_hadir": False, "tampil": "Belum terhubung",
                "detail": "Page Facebook belum dipilih.",
                "akun": akun}
    # Threads / LinkedIn / TikTok: penautan OAuth identitas (R43);
    # kirim tetap manual (kebijakan platform — lihat rule.md R43).
    aktif = [a for a in akun if a.get("status") in ("aktif", "warm-up")]
    catatan = {"threads": ("Penautan OAuth untuk identitas + posting / "
                           "balasan — DM tidak tersedia di API Threads "
                           "resmi, jadi tidak ada kirim DM otomatis."),
               "linkedin": ("Penautan OAuth untuk identitas saja — kirim "
                            "DM tetap manual (LinkedIn tidak membuka API "
                            "DM untuk umum)."),
               "tiktok": ("Penautan OAuth untuk identitas saja — kirim "
                          "DM tetap manual (Login Kit tidak punya "
                          "endpoint DM).")}
    return {"channel": channel, "label": label,
            "terhubung": bool(aktif), "segera_hadir": False,
            "tampil": "Terhubung" if aktif else "Belum terhubung",
            "detail": (f"{len(aktif)} akun tertaut. " + catatan.get(channel, "")
                       if aktif else
                       ("Belum ada akun tertaut. " + catatan.get(channel, ""))),
            "akun": akun}


def status_semua_channel() -> list[dict]:
    """Status semua kartu channel (urutan tampil Pengaturan)."""
    return [status_channel(ch) for ch in CHANNELS_ALL]


# ---------------- Fase 4 B-10: sinyal kesiapan kirim ----------------

def kesiapan_kirim(channel: str = "whatsapp") -> dict:
    """Sinyal kesiapan kirim untuk satu channel (B-10, §12.1.10).

    Dipakai di hasil job scrape + sebelum campaign mode send jalan.
    Return {siap, channel, label, tampil, detail, akun, cap, alasan,
    langkah_selanjutnya}. `alasan` memakai kalimat biasa, bukan galat
    ("Sambungkan WhatsApp dulu") — itulah yang tampil ke klien.
    Provisioning bertahap: sambung -> warm-up bertahap -> siap.
    """
    import caps as caps_mod  # noqa: PLC0415 — impor lokal seperti modul ini
    label = CHANNEL_LABELS.get(channel, channel)
    st = status_channel(channel)
    akun = akun_default(channel)
    if akun is None:
        aktif = [a for a in daftar_akun(channel)
                 if a.get("status") in ("aktif", "warm-up")]
        akun = aktif[0] if aktif else None
    info_cap: dict = {"terpakai": 0, "cap": 0, "hari_ke": None}
    if akun is not None:
        try:
            info_cap = caps_mod.boleh_kirim_akun(akun["id"])
        except SystemExit:
            info_cap = {"boleh": False, "alasan": "cap tidak bisa diperiksa",
                        "terpakai": 0, "cap": 0, "hari_ke": None}
    if not st.get("terhubung"):
        return {"siap": False, "channel": channel, "label": label,
                "tampil": st.get("tampil") or "Belum terhubung",
                "detail": st.get("detail") or "",
                "akun": akun, "cap": info_cap,
                "alasan": f"Sambungkan {label} dulu",
                "langkah_selanjutnya": ("Buka Pengaturan -> Channel -> "
                                        f"Hubungkan {label}.")}
    if akun is None:
        return {"siap": False, "channel": channel, "label": label,
                "tampil": "Belum ada akun", "detail": st.get("detail") or "",
                "akun": None, "cap": info_cap,
                "alasan": f"Tautkan satu akun {label} dulu",
                "langkah_selanjutnya": ("Buka Pengaturan -> Channel -> "
                                        "Tautkan akun.")}
    if not info_cap.get("boleh", True):
        return {"siap": False, "channel": channel, "label": label,
                "tampil": "Cap tercapai",
                "detail": info_cap.get("alasan") or "",
                "akun": akun, "cap": info_cap,
                "alasan": info_cap.get("alasan")
                          or f"Akun {label} sedang mencapai batas harian",
                "langkah_selanjutnya": ("Tunggu besok, atau pakai akun "
                                        f"{label} lain dari Pengaturan.")}
    hari_ke = info_cap.get("hari_ke")
    warmup = ""
    if hari_ke is not None and hari_ke <= 30:
        warmup = (f" Akun masih warm-up (hari ke-{hari_ke} — batas naik "
                  "bertahap sampai hari ke-31).")
    # R43 (vonis 7 Des 2026 ~10:01 WIB): penautan DM Instagram sudah
    # 1 klik (V9 dicabut khusus penautan) TAPI jalur kirim DM IG lewat
    # campaign BELUM dibangun — tertaut != siap kirim. Campaign IG
    # ditolak di sini + di pengirim_siap_untuk_campaign sampai jalur
    # kirimnya ada.
    if channel == "instagram":
        return {"siap": False, "channel": channel, "label": label,
                "tampil": "Terhubung — kirim belum dibangun",
                "detail": st.get("detail") or "",
                "akun": akun, "cap": info_cap,
                "alasan": ("Kirim DM Instagram lewat campaign belum "
                           "dibangun — akun sudah tertaut, jalur kirim "
                           "menyusul."),
                "langkah_selanjutnya": "Tunggu jalur kirim DM Instagram."}
    return {"siap": True, "channel": channel, "label": label,
            "tampil": "Siap kirim",
            "detail": (f"{st.get('detail') or ''} "
                       f"Cap hari ini {info_cap.get('terpakai')}/"
                       f"{info_cap.get('cap')}.{warmup}").strip(),
            "akun": akun, "cap": info_cap, "alasan": "",
            "langkah_selanjutnya": ""}


def pengirim_siap_untuk_campaign(campaign_id: str) -> tuple[bool, str]:
    """(siap, alasan_kalimat_biasa) untuk campaign ini (B-10).

    Channel = channel utama campaign; akun = akun yang dipilih campaign
    (atau default channel itu). Bila akun yang dipilih tidak bisa kirim,
    alasan menyebut akun itu; bila tidak ada pengirim sama sekali, alasan
    memakai kalimat "Sambungkan WhatsApp dulu"."""
    import caps as caps_mod  # noqa: PLC0415
    camp = db.query_one(
        "SELECT * FROM campaigns WHERE id = %s" % db.esc(campaign_id))
    if camp is None:
        return False, "Campaign tidak ditemukan"
    channel = camp.get("channel") or "whatsapp"
    label = CHANNEL_LABELS.get(channel, channel)
    akun = akun_pengirim_campaign(campaign_id)
    if akun is None:
        siap = kesiapan_kirim(channel)
        return siap["siap"], siap["alasan"] or f"Sambungkan {label} dulu"
    info = caps_mod.boleh_kirim_akun(akun["id"])
    if not info.get("boleh"):
        return False, info.get("alasan") or f"Akun {label} tidak bisa kirim"
    st = status_channel(channel)
    if not st.get("terhubung"):
        return False, f"Sambungkan {label} dulu"
    if channel == "instagram":
        # R43: penautan IG sudah 1 klik, jalur kirim DM IG belum dibangun.
        return False, ("Kirim DM Instagram lewat campaign belum dibangun — "
                       "akun sudah tertaut, jalur kirim menyusul.")
    return True, ""
