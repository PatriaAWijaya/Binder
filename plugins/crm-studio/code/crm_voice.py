#!/usr/bin/env python3
"""Worker panggilan suara (R48, Tahap 2) — CRM Studio.

Membaca baris `pemicu_panggilan` berstatus 'menunggu' (ditulis worker
balasan Tahap 1: P1 lead minta ditelepon, P2 Hot macet di teks, P3 lead
minta manusia, P4 pengingat janji), memeriksa kelayakan, lalu menelepon
lewat server agen suara (`agen_suara.py`, 127.0.0.1:3407) dan memetakan
hasilnya ke funnel + thread + memori + closing.

Keputusan yang dikunci di sini (rencana Tahap 2 + desain R48):
- Persetujuan suara (PDP): kolom `lead_stages.persetujuan_suara` TIDAK
  PERNAH disetel kode lain (grep 0, 8 Des 2026). Worker ini yang
  memverifikasinya: P1 -> pesan pemicu HARUS mengandung frasa telepon
  (salinan `balasan_realtime.FRASA_P1_TELEPON`); bila ada, catat
  persetujuan_suara=TRUE + waktu + sumber 'pemicu:<id>'. P2/P3/P4 ->
  persetujuan HARUS sudah TRUE (tidak diverifikasi dari pesan baru).
- Aturan 48 jam tanpa balasan HANYA untuk P2/P3/P4 (P1 baru saja minta
  ditelepon, jadi tidak berlaku). Bila lead membalas < 48 jam lalu,
  pemicu dijadwalkan ulang ke (balasan terakhir + 48 jam).
- Cap 20 panggilan/hari dihitung LANGSUNG dari tabel `panggilan_suara`
  (bukan `caps.py` — itu menghitung pesan). 1 pemicu/lead/hari;
  maks 2 percobaan per pemicu (jeda ulang 600 detik).
- Jam aktif 09:00-20:00 WIB (sama seperti `channels._jam_aktif`).
  Di luar jam / cap penuh, pemicu dijadwalkan ke 09:00 WIB berikutnya
  (status 'dijadwalkan'), bukan dibuang.
- Loopback HANYA untuk lead uji: mode `--uji-panggilan <target>` hanya
  menelepon lead bernomor uji `628000000xxx`; lead lain dilewati dan
  dicatat. Daemon (tanpa flag itu) TIDAK PERNAH menelepon loopback.
- Jalur live (WA/PSTN) BELUM ADA (butuh onboarding Cloud API + izin
  panggil Meta / akun Telnyx — vonis Patria). Pemicu layak yang tidak
  bisa didial karena itu dicatat 'gagal' (hasil 'gagal_teknis',
  galat 'jalur_panggilan_belum_tersedia') + pesan thread ke operator,
  supaya permintaannya terlihat dan bisa ditelepon manual — bukan
  dibiarkan 'menunggu' tanpa jejak.
- Pemetaan hasil -> funnel memakai UPDATE langsung `lead_stages`
  (alasan 'panggilan_suara:<hasil>'): `funnel.advance_stage` hanya
  mengenal trigger reply/timeout/kembali. janji_temu -> hot + baris
  `closing`; menolak -> blokir; minat -> cold naik warm; transfer /
  minta_telepon_balik -> tetap (callback menulis pemicu P1 baru di
  waktu yang diminta); tidak_dijawab / gagal_teknis -> tetap, ulang
  sekali sesudah 600 detik.

Jalankan: python3 code/crm_voice.py [--sekali] [--berhenti]
         [--poll N] [--uji-panggilan Local/2001@spike-caller]
Server suara: env CRM_VOICE_SERVER_URL (default http://127.0.0.1:3407).
Berkas: data/crm-voice.pid, data/stop-crm-voice.txt, data/crm-voice.log
"""
import argparse
import json
import os
import signal
import sys
import time
import urllib.request
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE))
DATA = BASE / "data"

# Lisensi R19: pola R38 — bila env belum disetel dan kode universal ada di
# code/, arahkan ke sana SEBELUM import lisensi (tanpa ini status_lisensi()
# selalu 'tidak-ada' untuk proses server).
if "CRM_LICENCE_FILE" not in os.environ:
    _uni = BASE / ".lisensi_universal"
    if _uni.exists():
        os.environ["CRM_LICENCE_FILE"] = str(_uni)

import channels  # noqa: E402
import crm_db as db  # noqa: E402
import lisensi  # noqa: E402
from suara_naskah import FRASA_PERSETUJUAN  # noqa: E402

WIB = ZoneInfo("Asia/Jakarta")
PID_FILE = DATA / "crm-voice.pid"
STOP_FILE = DATA / "stop-crm-voice.txt"
LOG_FILE = DATA / "crm-voice.log"
POLL_DETIK = 10
CAP_HARIAN = 20            # panggilan/hari (Suara-K13)
PERCOBAAN_MAKS = 2         # percobaan per pemicu
JEDA_ULANG_DETIK = 600     # jeda antar percobaan (produksi)
JEDA_48_JAM = timedelta(hours=48)
NOMOR_UJI_AWALAN = "628000000"   # konvensi nomor uji (AGENTS.md proyek)
VOICE_SERVER_URL_DEFAULT = "http://127.0.0.1:3407"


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


def _url_server() -> str:
    return os.environ.get("CRM_VOICE_SERVER_URL",
                          VOICE_SERVER_URL_DEFAULT).rstrip("/")


# ---------------- lisensi + jam + cap ----------------

def _lisensi_aktif() -> tuple[bool, str]:
    try:
        st = lisensi.status_lisensi()
    except Exception as e:  # noqa: BLE001 — lisensi mati = tolak telepon
        return False, f"cek lisensi gagal: {e}"
    if st.get("aktif"):
        return True, st.get("alasan") or "ok"
    alasan = st.get("alasan") or "lisensi tidak aktif"
    return False, f"lisensi tidak aktif: {alasan}"


def _jam_aktif(now=None) -> bool:
    return channels._jam_aktif(now)


def _awal_hari_wib() -> str:
    """Awal hari ini WIB sebagai literal TIMESTAMPTZ (untuk hitung cap)."""
    return ("(date_trunc('day', now() AT TIME ZONE 'Asia/Jakarta')"
            " AT TIME ZONE 'Asia/Jakarta')")


def _cap_hari_ini() -> int:
    n = db.query_scalar(
        "SELECT count(*) FROM panggilan_suara WHERE dibuat >= %s"
        % _awal_hari_wib())
    return int(n or 0)


def _panggilan_hari_ini_lead(lead_id: str, kecuali_pemicu_id: str | None = None) -> int:
    """Jumlah pemicu BERBEDA yang sudah menelepon lead ini hari ini.
    Percobaan ulang pemicu yang sama TIDAK dihitung (1 pemicu/lead/hari,
    tapi satu pemicu boleh 2 percobaan)."""
    syarat = ""
    if kecuali_pemicu_id:
        syarat = " AND pemicu_id <> %s" % db.esc(kecuali_pemicu_id)
    n = db.query_scalar(
        "SELECT count(DISTINCT pemicu_id) FROM panggilan_suara "
        "WHERE lead_id = %s AND dibuat >= %s%s"
        % (db.esc(lead_id), _awal_hari_wib(), syarat))
    return int(n or 0)


def _percobaan_pemicu(pemicu_id: str) -> int:
    n = db.query_scalar(
        "SELECT count(*) FROM panggilan_suara WHERE pemicu_id = %s"
        % db.esc(pemicu_id))
    return int(n or 0)


def _terakhir_masuk(lead_id: str) -> dict | None:
    return db.query_one(
        "SELECT max(waktu) AS terakhir, "
        "max(waktu) + interval '48 hours' AS boleh_lagi "
        "FROM messages WHERE lead_id = %s AND arah = 'masuk'"
        % db.esc(lead_id))


def _jam_09_berikutnya(now=None) -> datetime:
    now = now or datetime.now(WIB)
    besok = (now + timedelta(days=1)).replace(hour=9, minute=0,
                                              second=0, microsecond=0)
    if now.hour < 9:
        return now.replace(hour=9, minute=0, second=0, microsecond=0)
    return besok


# ---------------- pemicu ----------------

def _sapu_dijadwalkan() -> int:
    """Promosikan pemicu 'dijadwalkan' yang waktunya sudah tiba."""
    n = db.query_scalar(
        "WITH u AS (UPDATE pemicu_panggilan SET status = 'menunggu' "
        "WHERE status = 'dijadwalkan' AND waktu_diminta <= now() "
        "RETURNING 1) SELECT count(*) FROM u")
    return int(n or 0)


def _pemicu_menunggu() -> list[dict]:
    return db.query(
        "SELECT p.*, l.nama, l.telepon, l.kategori AS kategori_lead, "
        "l.kota, s.kategori AS kategori_stage, "
        "s.persetujuan_suara, s.persetujuan_suara_waktu "
        "FROM pemicu_panggilan p JOIN leads l ON l.id = p.lead_id "
        "LEFT JOIN lead_stages s ON s.lead_id = p.lead_id "
        "WHERE p.status = 'menunggu' ORDER BY p.waktu_diminta NULLS LAST, p.id")


def _set_pemicu(pemicu_id: str, status: str, hasil: dict | None = None,
                waktu_diminta=None) -> None:
    bagian = ["status = %s" % db.esc(status)]
    if hasil is not None:
        bagian.append("hasil = %s"
                      % db.esc(json.dumps(hasil, ensure_ascii=False)))
    if waktu_diminta is not None:
        bagian.append("waktu_diminta = %s" % db.esc(waktu_diminta))
    db.exec_sql("UPDATE pemicu_panggilan SET %s WHERE id = %s"
                % (", ".join(bagian), db.esc(pemicu_id)))


def _jadwalkan(pemicu_id: str, waktu, alasan: str) -> dict:
    _set_pemicu(pemicu_id, "dijadwalkan",
                {"alasan": alasan}, waktu.isoformat()
                if isinstance(waktu, datetime) else waktu)
    return {"keputusan": "dijadwalkan", "alasan": alasan}


def _batalkan(pemicu_id: str, alasan: str) -> dict:
    _set_pemicu(pemicu_id, "dibatalkan", {"alasan": alasan})
    return {"keputusan": "ditolak", "alasan": alasan}


# ---------------- persetujuan suara (PDP) ----------------

def _verifikasi_persetujuan(pemicu: dict) -> tuple[bool, str]:
    """P1: pesan pemicu harus mengandung frasa telepon; bila ada, catat
    persetujuan_suara=TRUE. P2/P3/P4: persetujuan harus sudah TRUE.
    Return (boleh, alasan)."""
    if pemicu["pemicu"] == "P1":
        pesan_id = pemicu.get("pesan_pemicu_id")
        if not pesan_id:
            return False, "P1 tanpa pesan pemicu — persetujuan tidak bisa diverifikasi"
        pesan = db.query_one("SELECT isi FROM messages WHERE id = %s"
                             % db.esc(pesan_id))
        if not pesan or not pesan.get("isi"):
            return False, "P1 pesan pemicu tidak ditemukan — persetujuan tidak bisa diverifikasi"
        rendah = pesan["isi"].lower()
        if not any(f in rendah for f in FRASA_PERSETUJUAN):
            return False, "P1 pesan pemicu tidak mengandung frasa persetujuan telepon"
        db.exec_sql(
            "UPDATE lead_stages SET persetujuan_suara = TRUE, "
            "persetujuan_suara_waktu = now(), "
            "persetujuan_suara_sumber = %s WHERE lead_id = %s"
            % (db.esc("pemicu:%s" % pemicu["id"]), db.esc(pemicu["lead_id"])))
        return True, "P1 persetujuan terverifikasi dari pesan pemicu"
    if pemicu.get("persetujuan_suara"):
        return True, "%s persetujuan sudah tercatat" % pemicu["pemicu"]
    return False, "%s butuh persetujuan_suara=TRUE (belum ada)" % pemicu["pemicu"]


def _cek_kelayakan(pemicu: dict, now=None) -> tuple[bool, str, str | None]:
    """Return (boleh, alasan, aksi). aksi: None = boleh jalan;
    'jadwalkan:<iso>' = tunda ke waktu itu; 'batal' = tolak permanen."""
    now = now or datetime.now(WIB)
    stage = pemicu.get("kategori_stage")
    if stage in ("blokir", "tunda"):
        return False, "lead %s — jangan telepon" % stage, "batal"
    if not _jam_aktif(now):
        return False, "di luar jam aktif", \
            "jadwalkan:%s" % _jam_09_berikutnya(now).isoformat()
    if _cap_hari_ini() >= CAP_HARIAN:
        return False, "cap harian %d panggilan tercapai" % CAP_HARIAN, \
            "jadwalkan:%s" % _jam_09_berikutnya(now).isoformat()
    if pemicu["pemicu"] in ("P2", "P3", "P4"):
        terakhir = _terakhir_masuk(pemicu["lead_id"])
        if terakhir and terakhir.get("terakhir"):
            boleh_lagi = datetime.fromisoformat(
                str(terakhir["boleh_lagi"]).replace("Z", "+00:00"))
            if boleh_lagi.tzinfo is None:
                boleh_lagi = boleh_lagi.replace(tzinfo=WIB)
            if now < boleh_lagi.astimezone(WIB):
                return False, "balasan terakhir < 48 jam lalu", \
                    "jadwalkan:%s" % boleh_lagi.astimezone(WIB).isoformat()
    if _panggilan_hari_ini_lead(pemicu["lead_id"], pemicu["id"]) >= 1:
        return False, "lead sudah ditelepon hari ini (1 pemicu/lead/hari)", "batal"
    if _percobaan_pemicu(pemicu["id"]) >= PERCOBAAN_MAKS:
        return False, "pemicu sudah %d percobaan" % PERCOBAAN_MAKS, "batal"
    return True, "layak", None


# ---------------- server agen suara ----------------

def _server_sehat(timeout: int = 5) -> bool:
    try:
        req = urllib.request.Request(_url_server() + "/health")
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read() or b"{}").get("ok") is True
    except Exception:  # noqa: BLE001 — server mati = lewati siklus
        return False


def _panggil_server(konteks: dict, timeout: int = 400) -> dict:
    data = json.dumps(konteks, ensure_ascii=False).encode()
    req = urllib.request.Request(_url_server() + "/panggil", data=data,
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        body = json.loads(resp.read() or b"{}")
    if not body.get("ok"):
        raise RuntimeError("server suara menolak: %s"
                           % json.dumps(body, ensure_ascii=False)[:300])
    return body["hasil"]


# ---------------- pencatatan hasil ----------------

def _catat_panggilan(pemicu: dict, nomor: str, jalur: str,
                     percobaan_ke: int) -> str:
    return db.insert_returning_id(
        "INSERT INTO panggilan_suara (pemicu_id, lead_id, nomor, jalur, "
        "status, percobaan_ke) VALUES (%s, %s, %s, %s, 'menunggu', %s) "
        "RETURNING id"
        % (db.esc(pemicu["id"]), db.esc(pemicu["lead_id"]), db.esc(nomor),
           db.esc(jalur), percobaan_ke))


def _perbarui_panggilan(panggilan_id: str, hasil: dict) -> None:
    db.exec_sql(
        "UPDATE panggilan_suara SET status = %s, hasil = %s, "
        "durasi_detik = %s, ringkasan = %s, transkrip = %s, "
        "rekaman_path = %s, waktu_janji = %s, waktu_callback = %s, "
        "galat = %s, selesai_waktu = now() WHERE id = %s"
        % (db.esc(hasil.get("status") or "selesai"),
           db.esc(hasil.get("hasil")) if hasil.get("hasil") else "NULL",
           hasil.get("durasi_detik") if hasil.get("durasi_detik") is not None else "NULL",
           db.esc(hasil.get("ringkasan")) if hasil.get("ringkasan") else "NULL",
           db.esc(json.dumps(hasil.get("transkrip") or [],
                             ensure_ascii=False)),
           db.esc(hasil.get("rekaman_path")) if hasil.get("rekaman_path") else "NULL",
           db.esc(hasil.get("waktu_janji")) if hasil.get("waktu_janji") else "NULL",
           db.esc(hasil.get("waktu_callback")) if hasil.get("waktu_callback") else "NULL",
           db.esc(hasil.get("galat")) if hasil.get("galat") else "NULL",
           db.esc(panggilan_id)))


def _tulis_thread_dan_memori(lead_id: str, hasil: dict) -> None:
    teks = "[Panggilan suara] %s Hasil: %s. Durasi %s detik." % (
        hasil.get("ringkasan") or "-", hasil.get("hasil") or "-",
        hasil.get("durasi_detik") if hasil.get("durasi_detik") is not None else 0)
    if hasil.get("waktu_janji"):
        teks += " Janji temu: %s." % hasil["waktu_janji"]
    if hasil.get("waktu_callback"):
        teks += " Minta ditelepon balik: %s." % hasil["waktu_callback"]
    if hasil.get("galat"):
        teks += " Galat: %s." % hasil["galat"]
    db.exec_sql(
        "INSERT INTO messages (lead_id, arah, isi, channel, status, asal) "
        "VALUES (%s, 'keluar', %s, 'suara', 'terkirim', 'panggilan_suara')"
        % (db.esc(lead_id), db.esc(teks)))
    db.exec_sql(
        "INSERT INTO memories (lead_id, ringkasan) VALUES (%s, %s)"
        % (db.esc(lead_id), db.esc(teks)))


def _pindah_stage(lead_id: str, kategori_baru: str, hasil: str) -> None:
    db.exec_sql(
        "UPDATE lead_stages SET kategori = %s, alasan = %s, jam = now(), "
        "updated_at = now() WHERE lead_id = %s"
        % (db.esc(kategori_baru), db.esc("panggilan_suara:%s" % hasil),
           db.esc(lead_id)))


def _petakan_hasil(pemicu: dict, hasil: dict) -> dict:
    """Terapkan hasil panggilan ke pemicu + funnel + closing. Return
    ringkasan keputusan untuk siklus."""
    hasil_panggilan = hasil.get("hasil")
    stage = pemicu.get("kategori_stage") or "cold"
    if hasil_panggilan == "janji_temu":
        _pindah_stage(pemicu["lead_id"], "hot", "janji_temu")
        db.exec_sql(
            "INSERT INTO closing (lead_id, jenis, waktu_janji, channel, "
            "dicatat_oleh) VALUES (%s, 'janji_temu', %s, 'suara', 'suara')"
            % (db.esc(pemicu["lead_id"]),
               db.esc(hasil.get("waktu_janji"))
               if hasil.get("waktu_janji") else "NULL"))
        _set_pemicu(pemicu["id"], "selesai", hasil)
        return {"keputusan": "ditelepon", "hasil": "janji_temu"}
    if hasil_panggilan == "menolak":
        _pindah_stage(pemicu["lead_id"], "blokir", "menolak")
        _set_pemicu(pemicu["id"], "selesai", hasil)
        return {"keputusan": "ditelepon", "hasil": "menolak"}
    if hasil_panggilan == "minat":
        if stage == "cold":
            _pindah_stage(pemicu["lead_id"], "warm", "minat")
        _set_pemicu(pemicu["id"], "selesai", hasil)
        return {"keputusan": "ditelepon", "hasil": "minat"}
    if hasil_panggilan == "transfer":
        if stage == "cold":
            _pindah_stage(pemicu["lead_id"], "warm", "transfer")
        _set_pemicu(pemicu["id"], "selesai", hasil)
        return {"keputusan": "ditelepon", "hasil": "transfer"}
    if hasil_panggilan == "minta_telepon_balik":
        if stage == "cold":
            _pindah_stage(pemicu["lead_id"], "warm", "minta_telepon_balik")
        _set_pemicu(pemicu["id"], "selesai", hasil)
        if hasil.get("waktu_callback"):
            db.exec_sql(
                "INSERT INTO pemicu_panggilan (lead_id, pemicu, "
                "ringkasan_thread, status, waktu_diminta) VALUES "
                "(%s, 'P1', %s, 'dijadwalkan', %s)"
                % (db.esc(pemicu["lead_id"]),
                   db.esc("callback diminta lead (%s)"
                          % hasil.get("waktu_callback")),
                   db.esc(hasil.get("waktu_callback"))))
        return {"keputusan": "ditelepon", "hasil": "minta_telepon_balik"}
    # tidak_dijawab / gagal_teknis: ulang sekali sesudah jeda.
    if _percobaan_pemicu(pemicu["id"]) < PERCOBAAN_MAKS:
        _set_pemicu(pemicu["id"], "dijadwalkan", hasil,
                    (datetime.now(WIB) + timedelta(seconds=JEDA_ULANG_DETIK)).isoformat())
        return {"keputusan": "dijadwalkan",
                "hasil": hasil_panggilan or "gagal_teknis"}
    _set_pemicu(pemicu["id"], "gagal", hasil)
    return {"keputusan": "gagal", "hasil": hasil_panggilan or "gagal_teknis"}


# ---------------- proses satu pemicu ----------------

def _proses_pemicu(pemicu: dict, target_uji: str | None = None) -> dict:
    """Satu pemicu -> telepon (atau catat gagal) -> petakan hasil."""
    pemicu_id = pemicu["id"]
    lead_id = pemicu["lead_id"]
    nomor = pemicu.get("telepon") or ""
    log("info", "pemicu diproses", pemicu=pemicu["pemicu"],
        pemicu_id=str(pemicu_id), lead_id=str(lead_id))
    boleh, alasan, aksi = _cek_kelayakan(pemicu)
    if not boleh:
        if aksi and aksi.startswith("jadwalkan:"):
            waktu = datetime.fromisoformat(aksi.split(":", 1)[1])
            log("info", "pemicu dijadwalkan", pemicu_id=str(pemicu_id),
                alasan=alasan)
            return _jadwalkan(pemicu_id, waktu, alasan)
        log("info", "pemicu ditolak", pemicu_id=str(pemicu_id), alasan=alasan)
        return _batalkan(pemicu_id, alasan)
    boleh_setuju, alasan_setuju = _verifikasi_persetujuan(pemicu)
    if not boleh_setuju:
        log("info", "pemicu ditolak (persetujuan)", pemicu_id=str(pemicu_id),
            alasan=alasan_setuju)
        return _batalkan(pemicu_id, alasan_setuju)
    log("info", "pemicu layak", pemicu_id=str(pemicu_id), alasan=alasan_setuju)
    percobaan_ke = _percobaan_pemicu(pemicu_id) + 1
    if target_uji is not None:
        # Mode uji: HANYA lead bernomor uji yang boleh didial loopback.
        if not nomor.startswith(NOMOR_UJI_AWALAN):
            log("info", "pemicu dilewati (bukan lead uji)",
                pemicu_id=str(pemicu_id), nomor=nomor)
            return {"keputusan": "dilewati",
                    "alasan": "mode uji hanya untuk lead bernomor uji"}
        if not _server_sehat():
            log("galat", "server suara tidak menjawab — pemicu dilewati",
                pemicu_id=str(pemicu_id))
            return {"keputusan": "dilewati",
                    "alasan": "server suara tidak menjawab"}
        panggilan_id = _catat_panggilan(pemicu, nomor, "loopback",
                                        percobaan_ke)
        db.exec_sql("UPDATE panggilan_suara SET status = 'menelepon' "
                    "WHERE id = %s" % db.esc(panggilan_id))
        _set_pemicu(pemicu_id, "menelepon")
        konteks = {
            "id_panggilan": panggilan_id,
            "lead_id": lead_id,
            "nomor": nomor,
            "nama": pemicu.get("nama") or "Lead",
            "kategori": pemicu.get("kategori_lead") or "",
            "kota": pemicu.get("kota") or "",
            "ringkasan_thread": pemicu.get("ringkasan_thread") or "",
            "alasan_pemicu": "%s %s" % (pemicu["pemicu"], alasan_setuju),
            "target": target_uji,
        }
        try:
            hasil = _panggil_server(konteks)
        except Exception as e:  # noqa: BLE001 — galat dial = hasil gagal
            hasil = {"id_panggilan": panggilan_id, "lead_id": lead_id,
                     "status": "gagal", "hasil": "gagal_teknis",
                     "durasi_detik": 0, "ringkasan": "dial gagal",
                     "transkrip": [], "galat": str(e)[:300]}
        _perbarui_panggilan(panggilan_id, hasil)
        _tulis_thread_dan_memori(lead_id, hasil)
        r = _petakan_hasil(pemicu, hasil)
        log("info", "panggilan selesai", pemicu_id=str(pemicu_id),
            panggilan_id=str(panggilan_id), **r)
        return r
    # Daemon tanpa jalur live: catat gagal yang jujur (tanpa dial) +
    # pesan thread supaya operator melihat permintaan dan bisa
    # menelepon manual.
    panggilan_id = _catat_panggilan(pemicu, nomor, "wa", percobaan_ke)
    hasil = {"id_panggilan": panggilan_id, "lead_id": lead_id,
             "status": "gagal", "hasil": "gagal_teknis", "durasi_detik": 0,
             "ringkasan": "Jalur panggilan live (WA/PSTN) belum tersedia — "
                          "butuh onboarding Cloud API + izin panggil Meta "
                          "atau akun Telnyx (vonis Patria).",
             "transkrip": [], "galat": "jalur_panggilan_belum_tersedia"}
    _perbarui_panggilan(panggilan_id, hasil)
    _tulis_thread_dan_memori(lead_id, hasil)
    _set_pemicu(pemicu_id, "gagal", hasil)
    log("info", "pemicu gagal (jalur live belum ada)",
        pemicu_id=str(pemicu_id), panggilan_id=str(panggilan_id))
    return {"keputusan": "gagal",
            "alasan": "jalur_panggilan_belum_tersedia"}


# ---------------- siklus + main ----------------

def _siklus(target_uji: str | None = None) -> dict:
    """Satu siklus poll. Return ringkasan (atau {'berhenti': True})."""
    if STOP_FILE.exists():
        log("info", "berkas stop ditemukan — worker berhenti")
        return {"berhenti": True}
    hasil = {"diproses": 0, "ditelepon": 0, "gagal": 0, "ditolak": 0,
             "dijadwalkan": 0, "dilewati": 0, "disapu_dijadwalkan": 0}
    aktif, alasan_lisensi = _lisensi_aktif()
    if not aktif:
        log("galat", "lisensi tidak aktif — siklus dilewati",
            alasan=alasan_lisensi)
        return {**hasil, "lisensi": alasan_lisensi}
    disapu = _sapu_dijadwalkan()
    hasil["disapu_dijadwalkan"] = disapu
    for pemicu in _pemicu_menunggu():
        try:
            r = _proses_pemicu(pemicu, target_uji)
        except (Exception, SystemExit) as e:  # noqa: BLE001 — satu pemicu gagal != worker mati
            log("galat", "proses pemicu gagal", pemicu_id=str(pemicu.get("id")),
                galat=str(e)[:300])
            hasil["gagal"] += 1
            continue
        hasil["diproses"] += 1
        k = r.get("keputusan")
        if k in hasil:
            hasil[k] += 1
    return hasil


def main() -> int:
    ap = argparse.ArgumentParser(description="Worker panggilan suara R48 Tahap 2")
    ap.add_argument("--sekali", action="store_true",
                    help="satu siklus lalu keluar")
    ap.add_argument("--berhenti", action="store_true",
                    help="tulis berkas stop (kill switch) lalu keluar")
    ap.add_argument("--poll", type=int, default=POLL_DETIK,
                    help="jeda antar siklus, detik (default 10)")
    ap.add_argument("--uji-panggilan", metavar="TARGET", default=None,
                    help="mode uji: dial pemicu lead uji ke TARGET loopback "
                         "(mis. Local/2001@spike-caller). Tanpa flag ini "
                         "daemon tidak pernah menelepon loopback.")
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
    log("info", "worker panggilan suara mulai",
        lisensi_aktif=aktif, lisensi_alasan=alasan, pid=os.getpid(),
        uji_panggilan=bool(args.uji_panggilan))

    def _tutup(*_a):
        raise KeyboardInterrupt

    signal.signal(signal.SIGTERM, _tutup)
    signal.signal(signal.SIGINT, _tutup)
    try:
        while True:
            hasil = _siklus(args.uji_panggilan)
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
