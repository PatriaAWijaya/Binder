#!/usr/bin/env python3
"""Worker balasan real-time (R48, Tahap 1) — Fase 1 CRM Studio.

Alur: webhook (port 3200) hanya mencatat balasan masuk + mengantrekan
ke `antrean_balasan`, lalu menjawab 200. Worker ini yang memproses antrean:
debounce 15 detik (pesan beruntun satu lead dijawab sekali), dedup by
provider message id (sudah di webhook), klasifikasi RULE-based
(`intent.py`) DULU, model HANYA sebagai penafsir ikatan untuk
`tidak_jelas` + penyusun draf untuk operator — dicatat di
`balasan_ai.tafsiran_model`.

JALUR CADANGAN 1.0 (logs/fase1-00-model-gate.md — TIDAK BOLEH dilanggar):
- Model default `qwen2.5:3b` via http://127.0.0.1:11434 (terowongan -L 11434).
- Model TIDAK PERNAH membalik keputusan rule-based untuk niat aman
  (stop/tolak) dan TIDAK PERNAH mengubah `tidak_jelas` menjadi `tertarik`.
- `tidak_jelas` -> balasan klarifikasi template (1x) / eskalasi ke manusia
  (2x beruntun). Model mati/tidak menjawab -> fallback template, BUKAN galat.
- Confidence model TIDAK PERNAH jadi gerbang kirim (gema contoh skema).
- Harga / nomor rekening / janji waktu / slot janji HANYA dari template
  atau draf manusia — Lampiran A playbook v1.0-draf MASIH KOSONG, jadi
  worker TIDAK PERNAH mengarangnya. Kirim otomatis HANYA template T1/T2/
  T3/T4/T6 di bawah (tidak menyatakan apa pun yang butuh data playbook).
- Guard `channels.py` berlaku: jam aktif 09:00-20:00 WIB, cap harian,
  anti-duplikat, kill switch (berkas stop), opt-out -> Daftar Blokir.

Template aman (SATU-SATUNYA yang dikirim otomatis):
  T1 klarifikasi/tertarik, T2 serahkan ke tim, T3 penenang komplain,
  T4 terima bukti transaksi, T6 pengakuan AI (bila lead bertanya).

Jalankan: `python3 balasan_realtime.py` (daemon, poll tiap 5 dtk).
  --sekali   : satu siklus lalu keluar (untuk uji).
  --berhenti : tulis berkas stop (kill switch) lalu keluar.
  --poll N   : jeda antar siklus (detik, default 5).
Berkas: data/balasan-realtime.pid, data/balasan-realtime.log (JSONL),
data/stop-balasan-realtime.txt (kill switch).
"""

import argparse
import json
import os
import re
import signal
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE))
DATA = BASE / "data"

# Lisensi R19: komponen server memakai pola R38 — bila env belum disetel
# dan kode universal ada di code/, arahkan ke sana SEBELUM import lisensi
# (tanpa ini status_lisensi() selalu 'tidak-ada' untuk proses server).
if "CRM_LICENCE_FILE" not in os.environ:
    _uni = BASE / ".lisensi_universal"
    if _uni.exists():
        os.environ["CRM_LICENCE_FILE"] = str(_uni)

import caps
import channels
import crm_db as db
import intent as intent_mod
import lisensi
import memory
from draft_followup import OLLAMA_BASE, OLLAMA_MODEL

WIB = ZoneInfo("Asia/Jakarta")
PID_FILE = DATA / "balasan-realtime.pid"
STOP_FILE = DATA / "stop-balasan-realtime.txt"
LOG_FILE = DATA / "balasan-realtime.log"

DEBOUNCE_DETIK = 15          # spike 0.8: pesan beruntun 1 lead -> 1 balasan
JEDA_MIN_DETIK = 30          # jeda minimum antar balasan AI ke satu lead
MAKS_BALASAN_BERUNTUN = 3    # 3 balasan AI tanpa balasan lead -> berhenti
JAM_MULAI, JAM_SELESAI = 9, 20
MODEL_TIMEOUT = 30           # detik per panggilan model (gerbang 1.0)
POLL_DETIK = 5
AUTO_RETURN_JAM = 24         # R48-K10: jeda_manusia kembali ke AI sesudah 24 jam
PLAYBOOK_VERSI = "v1.0-draf"

# --- template aman (satu-satunya teks yang dikirim otomatis) ---
T1 = ("Terima kasih sudah membalas. Saya asisten BINDER. Boleh saya tahu, "
      "apa yang paling Bapak/Ibu butuhkan saat ini?")
T2 = "Baik, saya sambungkan ke tim kami ya — mohon tunggu sebentar."
T3 = "Mohon maaf atas ketidaknyamanannya, tim kami akan menghubungi Bapak/Ibu."
T4 = "Terima kasih, saya teruskan bukti ini ke tim kami untuk dicek ya."
T6 = ("Saya asisten otomatis BINDER. Bila Bapak/Ibu ingin bicara dengan "
      "tim kami, saya sambungkan ya.")

# Frasa eskalasi (diperiksa worker sesudah klasifikasi rule-based; TIDAK
# mengubah intent.py — klasifikasi funnel tetap apa adanya).
FRASA_MINTA_MANUSIA = (
    "bicara sama orang", "mau ngobrol langsung", "customer service",
    "minta orang", "sama manusia", "bicara dengan manusia",
    "ada orangnya", "bisa bicara dengan", "sambungkan ke",
    "yang asli", "mau sama orang", "operator",
)
FRASA_KOMPLAIN = (
    "penipu", "bohong", "lapor polisi", "ancam", "sangat kecewa",
    "kecewa berat", "parah banget", "jelek banget",
)
FRASA_P1_TELEPON = (
    "telepon saya", "call saya", "boleh ditelepon", "teleponin",
    "minta ditelepon", "hubungi saya lewat telepon", "telpon saya",
    "teleponin saya", "bisa ditelepon",
)
FRASA_TANYA_ROBOT = (
    "kamu robot", "ini robot", "kamu ai", "ini ai", "kamu bot", "ini bot",
    "manusia atau robot", "asisten otomatis", "kamu mesin",
)

INTENT_AMAN = ("stop", "tolak")  # model tidak pernah membalik keduanya


def log(level: str, pesan: str, **fields) -> None:
    """Log JSONL (satu baris per kejadian) + stdout."""
    baris = {"waktu": datetime.now(WIB).isoformat(), "level": level,
             "pesan": pesan, **fields}
    try:
        DATA.mkdir(exist_ok=True)
        with open(LOG_FILE, "a", encoding="utf-8") as f:
            f.write(json.dumps(baris, ensure_ascii=False) + "\n")
    except OSError:
        pass
    print(json.dumps(baris, ensure_ascii=False), flush=True)


# ---------------- lisensi ----------------

_LISENSI_CACHE: dict = {"waktu": 0.0, "status": None}


def _lisensi_aktif() -> tuple[bool, str]:
    """Gate R19 (cache 300 dtk, pola campaign_runner)."""
    sekarang = time.time()
    if _LISENSI_CACHE["status"] is not None and sekarang - _LISENSI_CACHE["waktu"] < 300:
        st = _LISENSI_CACHE["status"]
    else:
        try:
            st = lisensi.status_lisensi()
        except Exception as e:  # noqa: BLE001 — lisensi mati = tolak kirim
            return False, f"cek lisensi gagal: {e}"
        _LISENSI_CACHE.update({"waktu": sekarang, "status": st})
    if st.get("aktif"):
        return True, ""
    alasan = st.get("alasan") or "lisensi tidak aktif"
    return False, f"lisensi tidak aktif: {alasan}"


# ---------------- model (qwen2.5:3b, tie-breaker + penyusun draf) ----------------

_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def _panggil_model(prompt: str, suhu: float, timeout: int = MODEL_TIMEOUT) -> str | None:
    """Satu panggilan /api/chat. Gagal apa pun (mati/timeout/JSON rusak)
    -> None, BUKAN exception: jalur balasan tidak boleh diblokir model."""
    body = json.dumps({
        "model": OLLAMA_MODEL, "stream": False,
        "messages": [{"role": "user", "content": prompt}],
        "options": {"temperature": suhu},
    }).encode()
    req = urllib.request.Request(
        OLLAMA_BASE + "/api/chat", data=body,
        headers={"Content-Type": "application/json"}, method="POST")
    try:
        with _OPENER.open(req, timeout=timeout) as resp:
            data = json.loads(resp.read().decode())
        isi = (data.get("message") or {}).get("content") or ""
        isi = re.sub(r"<think>.*?</think>", "", isi, flags=re.S).strip()
        return isi or None
    except Exception as e:  # noqa: BLE001 — model mati = fallback, bukan galat
        log("peringatan", "model tidak menjawab (fallback template)",
            model=OLLAMA_MODEL, galat=str(e)[:200])
        return None


def _tafsir_model(isi: str, balasan_terakhir: str) -> dict | None:
    """Penafsir ikatan untuk `tidak_jelas` — prompt sama dengan uji gerbang
    1.0 (fase1-00 §3) supaya hasilnya sebanding. Return dict tafsiran atau
    None bila model mati / JSON tidak valid. TIDAK PERNAH dipakai untuk
    membalik niat aman atau mengubah tidak_jelas -> tertarik."""
    prompt = (
        "Kamu menafsirkan balasan singkat lead WhatsApp berbahasa Indonesia. "
        "Jawab HANYA dengan JSON: {\"niat\": \"...\", \"confidence\": 0.8, "
        "\"butuh_manusia\": false, \"alasan\": \"...\"}. Niat yang mungkin: "
        "stop, tolak, tanya_join, tanya_rekening, transaksi, tanya_harga, "
        "out_of_office, tertarik, negatif, tidak_jelas. Aturan: pengakuan "
        "saja (mis. 'oh', 'iya', 'ok') = tidak_jelas; 'nanti' atau "
        "penundaan = tidak_jelas; penolakan halus ('gak dulu', 'belum "
        "butuh') = tolak; permintaan berhenti = stop. Jangan menebak harga, "
        "rekening, atau janji — bila tidak ada di pesan, jawab tidak_jelas. "
        f"Balasan terakhir kami: \"{balasan_terakhir}\". "
        f"Pesan lead: \"{isi}\"."
    )
    mentah = _panggil_model(prompt, suhu=0.0)
    if not mentah:
        return None
    cocok = re.search(r"\{.*\}", mentah, flags=re.S)
    if not cocok:
        return None
    try:
        tafsir = json.loads(cocok.group(0))
    except json.JSONDecodeError:
        return None
    niat = str(tafsir.get("niat") or "").strip()
    if niat not in ("stop", "tolak", "tanya_join", "tanya_rekening",
                    "transaksi", "tanya_harga", "out_of_office", "tertarik",
                    "negatif", "tidak_jelas"):
        return None
    return {"niat": niat, "confidence": tafsir.get("confidence"),
            "butuh_manusia": bool(tafsir.get("butuh_manusia")),
            "alasan": str(tafsir.get("alasan") or "")[:200]}


def _susun_draf(nama: str, intent: str, thread: list[dict]) -> str | None:
    """Penyusun draf untuk operator (bukan kirim otomatis). Aturan keras di
    prompt: tanpa harga/rekening/waktu/slot, tanpa 'saya Patria', tanpa
    tautan. Model mati -> None (operator menulis manual)."""
    ringkas = "\n".join(
        f"- {p['arah']}: {p['isi'][:200]}" for p in thread[-4:])
    prompt = (
        "Kamu asisten BINDER yang menyusun DRAF balasan WhatsApp untuk "
        "operator manusia. Lead: " + nama + ". Niat lead: " + intent + ". "
        "Thread terakhir:\n" + ringkas + "\nAturan keras: tulis Bahasa "
        "Indonesia, maks 300 karakter; JANGAN menyebut harga, nomor "
        "rekening, waktu/janji, atau slot apa pun (data itu tidak ada — "
        "jangan dikarang); bila lead bertanya soal harga/rekening/jadwal, "
        "tulis kalimat serahan ke tim ('Baik, saya sambungkan ke tim kami "
        "ya — mohon tunggu sebentar.'); jangan pernah menulis 'saya "
        "Patria'; jangan menambahkan tautan. Keluarkan HANYA isi draf, "
        "tanpa penjelasan."
    )
    mentah = _panggil_model(prompt, suhu=0.2)
    if not mentah:
        return None
    draf = re.sub(r"^\"|\"$", "", mentah.strip())
    return draf[:500] if draf else None


# ---------------- mode lead + antrean ----------------

def _mode_lead(lead_id: str) -> str:
    """Mode otonomi AI satu lead (buat baris bila belum ada)."""
    row = db.query_one(
        "SELECT mode FROM mode_lead_ai WHERE lead_id = %s" % db.esc(lead_id))
    if row is None:
        db.exec_sql(
            "INSERT INTO mode_lead_ai (lead_id, mode, diubah_oleh, alasan) "
            "VALUES (%s, 'ai_aktif', 'worker', 'baris dibuat saat balasan pertama masuk') "
            "ON CONFLICT (lead_id) DO NOTHING" % db.esc(lead_id))
        return "ai_aktif"
    return row["mode"]


def _set_mode(lead_id: str, mode: str, oleh: str, alasan: str) -> None:
    db.exec_sql(
        "UPDATE mode_lead_ai SET mode = %s, diubah_oleh = %s, "
        "diubah_waktu = now(), alasan = %s WHERE lead_id = %s"
        % (db.esc(mode), db.esc(oleh), db.esc(alasan), db.esc(lead_id)))
    db.exec_sql(
        "INSERT INTO memories (lead_id, ringkasan) VALUES (%s, %s)"
        % (db.esc(lead_id),
           db.esc(f"Mode AI -> {mode} ({oleh}): {alasan}")))


def _sapu_jeda_kedaluwarsa() -> int:
    """R48-K10: jeda_manusia kembali ke ai_aktif sesudah 24 jam tanpa
    aktivitas operator. Return jumlah baris yang dikembalikan."""
    rows = db.query(
        "SELECT lead_id FROM mode_lead_ai WHERE mode = 'jeda_manusia' "
        "AND diubah_waktu < now() - interval '%s hours'" % AUTO_RETURN_JAM)
    if not rows:
        return 0
    ids = ", ".join(db.esc(r["lead_id"]) for r in rows)
    db.exec_sql(
        "UPDATE mode_lead_ai SET mode = 'ai_aktif', diubah_waktu = now(), "
        "alasan = 'kembali otomatis sesudah 24 jam tanpa aktivitas operator' "
        f"WHERE lead_id IN ({ids})")
    for r in rows:
        db.exec_sql(
            "INSERT INTO memories (lead_id, ringkasan) VALUES (%s, %s)"
            % (db.esc(r["lead_id"]),
               db.esc("Mode AI -> ai_aktif (sistem): kembali otomatis "
                      "sesudah 24 jam tanpa aktivitas operator")))
    log("info", "jeda_manusia kedaluwarsa dikembalikan ke ai_aktif",
        jumlah=len(rows))
    return len(rows)


def _antrean_siap() -> list[str]:
    """Lead yang antreannya siap diproses: baris 'menunggu' yang termuda
    sudah >= 15 detik (debounce tertutup) dan tidak ada proses_sesudah
    di masa depan (antrekan gerbang)."""
    rows = db.query(
        "SELECT lead_id, MAX(dibuat) AS termuda FROM antrean_balasan "
        "WHERE status = 'menunggu' GROUP BY lead_id "
        "HAVING MAX(dibuat) <= now() - interval '%s seconds'" % DEBOUNCE_DETIK)
    siap = []
    for r in rows:
        tertunda = db.query_one(
            "SELECT 1 AS ada FROM antrean_balasan WHERE lead_id = %s "
            "AND status = 'menunggu' AND proses_sesudah > now() LIMIT 1"
            % db.esc(r["lead_id"]))
        if not tertunda:
            siap.append(r["lead_id"])
    return siap


def _ambil_batch(lead_id: str) -> list[dict]:
    """Ambil semua baris 'menunggu' satu lead, tandai 'diproses'."""
    rows = db.query(
        "SELECT id, message_masuk_id, provider_msg_id, channel, dibuat "
        "FROM antrean_balasan WHERE lead_id = %s AND status = 'menunggu' "
        "ORDER BY dibuat" % db.esc(lead_id))
    if rows:
        ids = ", ".join(db.esc(r["id"]) for r in rows)
        db.exec_sql(
            "UPDATE antrean_balasan SET status = 'diproses', "
            f"diproses_waktu = now() WHERE id IN ({ids})")
    return rows


def _tandai_baris(rows: list[dict], status: str, alasan: str | None = None,
                  proses_sesudah: datetime | None = None) -> None:
    if not rows:
        return
    ids = ", ".join(db.esc(r["id"]) for r in rows)
    tambahan = ""
    if alasan is not None:
        tambahan += f", alasan = {db.esc(alasan)}"
    if proses_sesudah is not None:
        tambahan += f", proses_sesudah = {db.esc(proses_sesudah.isoformat())}"
    db.exec_sql(
        f"UPDATE antrean_balasan SET status = {db.esc(status)}{tambahan} "
        f"WHERE id IN ({ids})")


def _pesan_masuk_batch(message_ids: list[str]) -> list[dict]:
    if not message_ids:
        return []
    ids = ", ".join(db.esc(m) for m in message_ids)
    return db.query(
        "SELECT id, isi, intent, channel, waktu FROM messages "
        f"WHERE id IN ({ids}) ORDER BY waktu")


# ---------------- gerbang + kirim ----------------

def _jam_0900_berikutnya() -> datetime:
    """09:00 WIB berikutnya (untuk antrekan di luar jam aktif / cap)."""
    sekarang = datetime.now(WIB)
    target = sekarang.replace(hour=JAM_MULAI, minute=0, second=0, microsecond=0)
    if sekarang >= target:
        target += timedelta(days=1)
    return target


def _cek_gerbang(lead_id: str, channel: str) -> tuple[bool, str, datetime | None]:
    """Gerbang kirim (desain §2.4 + guard channels R4). Return
    (boleh, alasan, tunda_sampai). tunda_sampai terisi bila keputusan
    'antrekan' (coba lagi nanti), kosong bila 'ditolak' (final)."""
    stage = db.query_one(
        "SELECT kategori, terakhir_dibalas_ai FROM lead_stages "
        "WHERE lead_id = %s" % db.esc(lead_id))
    kategori = (stage or {}).get("kategori") or ""
    if kategori == "blokir":
        return False, "lead di Daftar Blokir", None
    if kategori == "tunda":
        return False, "lead sedang Tunda", None
    if STOP_FILE.exists():
        return False, "kill switch worker aktif", None
    aktif, alasan_lisensi = _lisensi_aktif()
    if not aktif:
        return False, alasan_lisensi, None
    sekarang = datetime.now(WIB)
    if not (JAM_MULAI <= sekarang.hour < JAM_SELESAI):
        return False, "di luar jam aktif (09:00-20:00 WIB)", _jam_0900_berikutnya()
    akun = channels.akun_default(channel)
    if akun:
        cek = caps.boleh_kirim_akun(akun["id"])
    else:
        cek = caps.boleh_kirim(channel)
    if not cek.get("boleh"):
        return False, f"cap harian: {cek.get('alasan')}", _jam_0900_berikutnya()
    terakhir = (stage or {}).get("terakhir_dibalas_ai")
    if terakhir:
        try:
            terakhir_dt = datetime.fromisoformat(str(terakhir).replace("Z", "+00:00"))
        except ValueError:
            terakhir_dt = None
        if terakhir_dt is not None:
            if terakhir_dt.tzinfo is None:
                terakhir_dt = terakhir_dt.replace(tzinfo=timezone.utc)
            selisih = (sekarang - terakhir_dt.astimezone(WIB)).total_seconds()
            if selisih < JEDA_MIN_DETIK:
                return False, "jeda 30 detik antar balasan AI", \
                    terakhir_dt.astimezone(WIB) + timedelta(seconds=JEDA_MIN_DETIK)
    akhir = db.query(
        "SELECT arah, asal FROM messages WHERE lead_id = %s "
        "ORDER BY waktu DESC LIMIT %s" % (db.esc(lead_id), MAKS_BALASAN_BERUNTUN))
    if len(akhir) == MAKS_BALASAN_BERUNTUN and all(
            p.get("arah") == "keluar" and p.get("asal") == "balasan_ai"
            for p in akhir):
        return False, ("maks 3 balasan AI beruntun tanpa balasan lead — "
                       "eskalasi ke operator"), None
    return True, "", None


def _kirim_template(lead_id: str, channel: str, teks: str) -> tuple[str, str | None, str]:
    """Kirim satu template lewat channels.kirim (dry_run=False) + cap
    asal='balasan_ai' + playbook_versi di baris pesannya. Return
    (status, message_id, info). Anti-duplikat DIKUNCI KE PESAN MASUK,
    bukan teks keluar: dedup provider_msg_id (UNIQUE di messages +
    antrean_balasan; webhook menjawab 'duplikat') menjamin satu inbound
    tidak pernah dijawab dua kali — tapi inbound BARU boleh menerima
    teks template yang sama (perbaikan guard R4, 8 Des 2026: penolakan
    teks keluar identik beruntun di sini membungkam balasan sah, mis.
    pilot 1.4 langkah 3b)."""
    try:
        r = channels.kirim(lead_id, teks, channel, campaign_id=None,
                           dry_run=False, akun_operator_id=None)
    except (Exception, SystemExit) as e:  # noqa: BLE001 — kirim gagal = gagal, bukan crash
        return "gagal", None, f"kirim gagal: {e}"
    mid = r.get("message_id")
    if mid:
        try:
            db.exec_sql(
                "UPDATE messages SET asal = 'balasan_ai', "
                f"playbook_versi = {db.esc(PLAYBOOK_VERSI)} WHERE id = %s"
                % db.esc(mid))
        except (Exception, SystemExit) as e:  # noqa: BLE001 — kirim sudah jalan; catat saja
            log("peringatan", "gagal mencap asal balasan_ai", message_id=mid,
                galat=str(e)[:200])
    return r.get("status", "gagal"), mid, r.get("alasan") or r.get("info") or ""


def _catat_balasan(lead_id: str, channel: str, intent_masuk: str,
                   keputusan: str, alasan: str,
                   message_masuk_id: str | None = None,
                   message_keluar_id: str | None = None,
                   tafsiran_model: dict | None = None,
                   model: str | None = None, confidence: float | None = None,
                   draf_teks: str | None = None) -> None:
    db.exec_sql(
        "INSERT INTO balasan_ai (message_masuk_id, message_keluar_id, lead_id, "
        "channel, intent_masuk, tafsiran_model, keputusan, alasan, "
        "playbook_versi, model, confidence, draf_teks) VALUES (%s, %s, %s, %s, "
        "%s, %s, %s, %s, %s, %s, %s, %s)"
        % (db.esc(message_masuk_id) if message_masuk_id else "NULL",
           db.esc(message_keluar_id) if message_keluar_id else "NULL",
           db.esc(lead_id), db.esc(channel), db.esc(intent_masuk),
           db.esc(json.dumps(tafsiran_model, ensure_ascii=False))
           if tafsiran_model is not None else "NULL",
           db.esc(keputusan), db.esc(alasan), db.esc(PLAYBOOK_VERSI),
           db.esc(model) if model else "NULL",
           str(confidence) if confidence is not None else "NULL",
           db.esc(draf_teks) if draf_teks else "NULL"))


def _catat_closing(lead_id: str, jenis: str, bukti: str, channel: str) -> None:
    """Closing dari chat. Nominal TIDAK diisi otomatis (R5: hanya bila lead
    menyebutnya; ekstraksi otomatis dari teks bebas berisiko karangan —
    operator yang mengisi bila lead menyebut nominal)."""
    db.exec_sql(
        "INSERT INTO closing (lead_id, jenis, bukti, channel, dicatat_oleh) "
        "VALUES (%s, %s, %s, %s, 'ai')"
        % (db.esc(lead_id), db.esc(jenis), db.esc(bukti), db.esc(channel)))


def _catat_pemicu(lead_id: str, pemicu: str, pesan_id: str | None,
                  ringkasan: str) -> None:
    db.exec_sql(
        "INSERT INTO pemicu_panggilan (lead_id, pemicu, pesan_pemicu_id, "
        "ringkasan_thread) VALUES (%s, %s, %s, %s)"
        % (db.esc(lead_id), db.esc(pemicu),
           db.esc(pesan_id) if pesan_id else "NULL", db.esc(ringkasan)))


def _mengandung(teks: str, frasa: tuple[str, ...]) -> bool:
    rendah = teks.lower()
    return any(f in rendah for f in frasa)


def _tidak_jelas_sebelumnya(lead_id: str, sebelum: str) -> bool:
    """Apakah balasan masuk sebelum batch ini juga tidak_jelas?
    (tidak_jelas 2x beruntun -> eskalasi T2 + jeda_manusia.)"""
    row = db.query_one(
        "SELECT intent FROM messages WHERE lead_id = %s AND arah = 'masuk' "
        "AND waktu < %s ORDER BY waktu DESC LIMIT 1"
        % (db.esc(lead_id), db.esc(sebelum)))
    return bool(row) and row.get("intent") == "tidak_jelas"


# ---------------- proses satu lead ----------------

def _proses_lead(lead_id: str) -> dict:
    """Proses satu batch antrean satu lead. Return ringkasan."""
    rows = _ambil_batch(lead_id)
    if not rows:
        return {"lead_id": lead_id, "keputusan": "kosong"}
    channel = rows[-1].get("channel") or "whatsapp"
    pesan = _pesan_masuk_batch([r["message_masuk_id"] for r in rows
                                if r.get("message_masuk_id")])
    if not pesan:
        _tandai_baris(rows, "gagal", "pesan masuk tidak ditemukan")
        return {"lead_id": lead_id, "keputusan": "gagal",
                "alasan": "pesan masuk tidak ditemukan"}
    terakhir = pesan[-1]
    masuk_id = terakhir["id"]
    isi_terakhir = (terakhir.get("isi") or "").strip()
    gabung = " | ".join((p.get("isi") or "").strip() for p in pesan)
    intent_batch, conf, _cocok = intent_mod.classify(isi_terakhir)

    # 1. Mode: worker mengalah pada operator (takeover).
    mode = _mode_lead(lead_id)
    if mode != "ai_aktif":
        alasan = f"mode {mode} — operator sedang menangani"
        _catat_balasan(lead_id, channel, intent_batch, "ditolak", alasan,
                       message_masuk_id=masuk_id, confidence=conf)
        _tandai_baris(rows, "selesai", alasan)
        return {"lead_id": lead_id, "keputusan": "ditolak", "alasan": alasan}

    # 2. Gerbang (Blokir/Tunda/lisensi/jam/cap/jeda/3-beruntun).
    boleh, alasan_gerbang, tunda = _cek_gerbang(lead_id, channel)
    if not boleh:
        keputusan = "antrekan" if tunda else "ditolak"
        _catat_balasan(lead_id, channel, intent_batch, keputusan,
                       alasan_gerbang, message_masuk_id=masuk_id,
                       confidence=conf)
        if tunda:
            _tandai_baris(rows, "menunggu", alasan_gerbang,
                          proses_sesudah=tunda)
        else:
            _tandai_baris(rows, "ditolak", alasan_gerbang)
        return {"lead_id": lead_id, "keputusan": keputusan,
                "alasan": alasan_gerbang}

    # 3. Routing. Niat aman (stop/tolak) SELALU rule-based — model tidak
    # pernah membalik keduanya; out_of_office juga tanpa balasan.
    if intent_batch in INTENT_AMAN:
        alasan = "penolakan — akhir percakapan, tanpa balasan"
        _catat_balasan(lead_id, channel, intent_batch, "ditolak", alasan,
                       message_masuk_id=masuk_id, confidence=conf)
        _tandai_baris(rows, "selesai", alasan)
        return {"lead_id": lead_id, "keputusan": "ditolak", "alasan": alasan}
    if intent_batch == "out_of_office":
        alasan = "di luar kantor — tanpa balasan (Tunda)"
        _catat_balasan(lead_id, channel, intent_batch, "ditolak", alasan,
                       message_masuk_id=masuk_id, confidence=conf)
        _tandai_baris(rows, "selesai", alasan)
        return {"lead_id": lead_id, "keputusan": "ditolak", "alasan": alasan}

    teks, alasan, draf, tafsiran, ubah_mode = None, "", None, None, None
    if _mengandung(gabung, FRASA_TANYA_ROBOT):
        teks, alasan = T6, "lead bertanya apakah ini robot — pengakuan jujur"
    elif _mengandung(gabung, FRASA_MINTA_MANUSIA):
        teks, alasan = T2, "lead meminta manusia — serahkan ke tim"
        ubah_mode = ("jeda_manusia", "worker",
                     "lead meminta manusia — AI jeda 24 jam")
    elif _mengandung(gabung, FRASA_KOMPLAIN):
        teks, alasan = T3, "komplain — tenangkan + serahkan ke tim"
        ubah_mode = ("jeda_manusia", "worker",
                     "komplain — AI jeda 24 jam")
    elif _mengandung(gabung, FRASA_P1_TELEPON):
        _catat_pemicu(lead_id, "P1", masuk_id,
                      f"lead meminta ditelepon: {isi_terakhir[:200]}")
        teks, alasan = T2, ("pemicu P1 — dicatat untuk worker suara, "
                            "diserahkan ke tim")
    elif intent_batch == "tidak_jelas":
        # Penafsir ikatan: model hanya membaca — hasilnya dicatat, TIDAK
        # PERNAH mengubah tidak_jelas -> tertarik; bila model membaca
        # penolakan, eskalasi ke manusia (bukan auto-Blokir).
        keluar_terakhir = db.query_one(
            "SELECT isi FROM messages WHERE lead_id = %s AND arah = 'keluar' "
            "ORDER BY waktu DESC LIMIT 1" % db.esc(lead_id))
        tafsiran = _tafsir_model(
            isi_terakhir, (keluar_terakhir or {}).get("isi") or "-")
        if tafsiran and tafsiran.get("niat") in INTENT_AMAN:
            alasan = "model membaca penolakan — eskalasi ke manusia"
            _catat_balasan(lead_id, channel, intent_batch,
                           "serahkan_manusia", alasan,
                           message_masuk_id=masuk_id, tafsiran_model=tafsiran,
                           model=OLLAMA_MODEL, confidence=conf)
            _tandai_baris(rows, "selesai", alasan)
            return {"lead_id": lead_id, "keputusan": "serahkan_manusia",
                    "alasan": alasan}
        if _tidak_jelas_sebelumnya(lead_id, str(pesan[0]["waktu"])):
            teks = T2
            alasan = "tidak jelas 2x beruntun — eskalasi ke tim"
            ubah_mode = ("jeda_manusia", "worker",
                         "tidak jelas 2x beruntun — AI jeda 24 jam")
        else:
            teks = T1
            alasan = "tidak jelas — balasan klarifikasi template"
    elif intent_batch == "tertarik":
        teks, alasan = T1, "tertarik — balasan klarifikasi template"
    elif intent_batch in ("tanya_harga", "tanya_join", "tanya_rekening",
                          "negatif"):
        # HANYA handoff otomatis (T2); jawaban substansi = draf model
        # untuk operator (playbook kosong — jangan karang harga/rekening).
        hist = memory.get_lead_history(lead_id)
        draf = _susun_draf(hist["lead"].get("nama") or "lead",
                           intent_batch, hist["pesan"])
        teks = T2
        alasan = ("serahkan ke tim — draf disusun untuk operator"
                  if draf else
                  "serahkan ke tim — draf gagal disusun (model tidak "
                  "menjawab), operator menulis manual")
    elif intent_batch == "transaksi":
        _catat_closing(lead_id, "transaksi", masuk_id, channel)
        teks, alasan = T4, "transaksi — terima bukti + catat closing"
    else:  # tidak seharusnya terjadi (daftar intent tertutup)
        alasan = f"intent tidak dikenal: {intent_batch} — eskalasi"
        _catat_balasan(lead_id, channel, intent_batch, "serahkan_manusia",
                       alasan, message_masuk_id=masuk_id, confidence=conf)
        _tandai_baris(rows, "selesai", alasan)
        return {"lead_id": lead_id, "keputusan": "serahkan_manusia",
                "alasan": alasan}

    status, mid, info = _kirim_template(lead_id, channel, teks)
    if status == "terkirim":
        db.exec_sql(
            "UPDATE lead_stages SET terakhir_dibalas_ai = now() "
            "WHERE lead_id = %s" % db.esc(lead_id))
        if ubah_mode:
            _set_mode(lead_id, *ubah_mode)
        model_dipakai = OLLAMA_MODEL if (tafsiran is not None
                                         or draf is not None) else "template"
        _catat_balasan(lead_id, channel, intent_batch, "kirim", alasan,
                       message_masuk_id=masuk_id, message_keluar_id=mid,
                       tafsiran_model=tafsiran, model=model_dipakai,
                       confidence=conf, draf_teks=draf)
        _tandai_baris(rows, "selesai", alasan)
        log("info", "balasan AI terkirim", lead_id=lead_id, channel=channel,
            intent=intent_batch, template=teks[:30])
        return {"lead_id": lead_id, "keputusan": "kirim", "alasan": alasan}
    # Kirim ditolak/gagal (guard dalam channels / WAHA mati).
    model_dipakai = OLLAMA_MODEL if (tafsiran is not None
                                     or draf is not None) else "template"
    _catat_balasan(lead_id, channel, intent_batch,
                   "ditolak" if status == "ditolak" else "gagal",
                   f"kirim {status}: {info}", message_masuk_id=masuk_id,
                   tafsiran_model=tafsiran, model=model_dipakai,
                   confidence=conf, draf_teks=draf)
    _tandai_baris(rows, "gagal" if status == "gagal" else "ditolak",
                  f"kirim {status}: {info}")
    log("peringatan", "balasan AI tidak terkirim", lead_id=lead_id,
        channel=channel, status=status, info=info[:200])
    return {"lead_id": lead_id, "keputusan": status,
            "alasan": f"kirim {status}: {info}"}


# ---------------- siklus + main ----------------

def _siklus() -> dict:
    """Satu siklus poll. Return ringkasan (atau {'berhenti': True})."""
    if STOP_FILE.exists():
        log("info", "berkas stop ditemukan — worker berhenti")
        return {"berhenti": True}
    disapu = _sapu_jeda_kedaluwarsa()
    hasil = {"diproses": 0, "kirim": 0, "ditolak": 0, "antrekan": 0,
             "serahkan_manusia": 0, "gagal": 0, "disapu_jeda": disapu}
    for lead_id in _antrean_siap():
        try:
            r = _proses_lead(lead_id)
        except (Exception, SystemExit) as e:  # noqa: BLE001 — satu lead gagal != worker mati
            log("galat", "proses lead gagal", lead_id=lead_id,
                galat=str(e)[:300])
            hasil["gagal"] += 1
            continue
        hasil["diproses"] += 1
        k = r.get("keputusan")
        if k in hasil:
            hasil[k] += 1
    return hasil


def main() -> int:
    ap = argparse.ArgumentParser(description="Worker balasan real-time R48 Tahap 1")
    ap.add_argument("--sekali", action="store_true",
                    help="satu siklus lalu keluar")
    ap.add_argument("--berhenti", action="store_true",
                    help="tulis berkas stop (kill switch) lalu keluar")
    ap.add_argument("--poll", type=int, default=POLL_DETIK,
                    help="jeda antar siklus, detik (default 5)")
    args = ap.parse_args()
    if args.berhenti:
        DATA.mkdir(exist_ok=True)
        STOP_FILE.write_text(
            "dihentikan manual " + datetime.now(WIB).isoformat() + "\n",
            encoding="utf-8")
        print("berkas stop ditulis: " + str(STOP_FILE))
        return 0
    DATA.mkdir(exist_ok=True)
    PID_FILE.write_text(str(os.getpid()), encoding="utf-8")
    aktif, alasan = _lisensi_aktif()
    log("info", "worker balasan real-time mulai",
        model=OLLAMA_MODEL, base=OLLAMA_BASE, lisensi_aktif=aktif,
        lisensi_alasan=alasan, pid=os.getpid())

    def _tutup(*_a):
        raise KeyboardInterrupt

    signal.signal(signal.SIGTERM, _tutup)
    signal.signal(signal.SIGINT, _tutup)
    try:
        while True:
            hasil = _siklus()
            if hasil.get("berhenti"):
                return 0
            if args.sekali:
                print(json.dumps(hasil, ensure_ascii=False))
                return 0
            if hasil.get("diproses"):
                log("info", "siklus selesai", **hasil)
            time.sleep(args.poll)
    except KeyboardInterrupt:
        log("info", "worker dihentikan (sinyal)")
        return 0
    finally:
        try:
            PID_FILE.unlink(missing_ok=True)
        except OSError:
            pass


if __name__ == "__main__":
    raise SystemExit(main())
