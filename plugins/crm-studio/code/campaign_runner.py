#!/usr/bin/env python3
"""Runner campaign multi-channel CRM Studio — Fase 3 + dipakai Studio UI Fase 4.

DEFAULT: --dry-run (draf tercatat, 0 terkirim). --send baru memanggil API
channel (dengan semua guard `channels.kirim`: jam aktif, campaign berjalan,
lead tidak Blokir, anti identik beruntun, anti-duplikat, batas harian).

Kill switch (R9): sebelum tiap kirim, status campaign dibaca ulang dari DB;
bila `berhenti`, runner berhenti dalam <60 detik. Jalur darurat: file
`code/data/stop-<campaign_id>.txt` (dibuat tombol Berhenti Studio UI).

Penggunaan:
  python3 code/campaign_runner.py --campaign "<nama>" [--dry-run | --send] [--max N]
  python3 code/campaign_runner.py --campaign "<nama>" --stop   (hentikan campaign)
"""
import argparse
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))

import channels  # noqa: E402
import crm_db as db  # noqa: E402
import draft_followup as draft_mod  # noqa: E402
import lisensi as lisensi_mod  # noqa: E402

WIB = ZoneInfo("Asia/Jakarta")
BASE = Path(__file__).resolve().parent
JEDA_DETIK = 120  # jeda antar kirim (sama seperti batch WA Fase 1)
_LISENSI_CACHE_DETIK = 300  # status lisensi di-refresh paling cepat tiap 300 detik
_lisensi_cache = {"waktu": 0.0, "status": None}


def _alasan_lisensi(st: dict) -> str:
    """Pesan bahasa biasa untuk satu status lisensi (dipakai hasil jeda)."""
    alasan = st.get("alasan") or "tidak-ada"
    tier = st.get("tier")
    kedaluwarsa = st.get("kedaluwarsa")
    if alasan == "kedaluwarsa":
        teks = (f"lisensi (tier {tier}) kedaluwarsa pada {kedaluwarsa} — "
                "perpanjang untuk memakai tool lagi")
        return teks
    peta = {
        "tidak-ada": "lisensi belum diaktifkan — aktifkan dulu di "
                     "Pengaturan → Lisensi",
        "format": "kode lisensi tidak dikenal — periksa lagi kode yang "
                  "ditempel di Pengaturan → Lisensi",
        "palsu": "kode lisensi tidak valid — periksa lagi kode yang "
                 "ditempel di Pengaturan → Lisensi",
        "dicabut": "kode lisensi sudah dicabut — hubungi Patria untuk "
                   "kode baru",
        "kunci": "pemeriksaan lisensi belum siap — coba lagi nanti atau "
                 "hubungi operator",
    }
    return peta.get(alasan, "lisensi tidak aktif — aktifkan dulu di "
                             "Pengaturan → Lisensi")


def _status_lisensi() -> dict:
    """Status lisensi dengan cache (refresh paling cepat tiap 300 detik).

    Cek awal jalankan() memakai status_lisensi() segar langsung dan TIDAK
    mengisi cache ini, supaya cek ulang pertama sebelum kirim benar-benar
    membaca ulang keadaan lisensi."""
    sekarang = time.monotonic()
    if (_lisensi_cache["status"] is None
            or sekarang - _lisensi_cache["waktu"] >= _LISENSI_CACHE_DETIK):
        _lisensi_cache["status"] = lisensi_mod.status_lisensi()
        _lisensi_cache["waktu"] = time.monotonic()
    return _lisensi_cache["status"]


def _jeda_lisensi(camp: dict, alasan: str) -> dict:
    """Hentikan campaign karena lisensi: status DB 'berhenti' + 1 baris
    log runner + hasil dijeda-lisensi. Tanpa menyentuh lead."""
    db.exec_sql("UPDATE campaigns SET status = 'berhenti' WHERE id = %s"
                % db.esc(camp["id"]))
    with open(log_path(camp["nama"]), "a", encoding="utf-8") as f:
        f.write(json.dumps({"campaign": camp["nama"], "status": "dijeda-lisensi",
                            "alasan": alasan,
                            "waktu": datetime.now(WIB).isoformat()},
                           ensure_ascii=False) + "\n")
    return {"campaign": camp["nama"], "status": "dijeda-lisensi",
            "alasan": alasan}


def log_path(campaign_nama: str) -> Path:
    slug = "".join(c if c.isalnum() else "-" for c in campaign_nama.lower())
    return BASE / "data" / f"kirim-{slug}.log.jsonl"


def stop_path(campaign_id: str) -> Path:
    return BASE / "data" / f"stop-{campaign_id}.txt"


def minta_berhenti(campaign_id: str) -> None:
    """Kill switch: set status + file stop (dipakai Studio UI + CLI --stop)."""
    db.exec_sql("UPDATE campaigns SET status = 'berhenti' WHERE id = %s"
                % db.esc(campaign_id))
    stop_path(campaign_id).write_text(
        datetime.now(WIB).isoformat() + " dihentikan operator\n")


def harus_berhenti(campaign_id: str) -> bool:
    if stop_path(campaign_id).exists():
        return True
    camp = db.query_one("SELECT status FROM campaigns WHERE id = %s"
                        % db.esc(campaign_id))
    return camp is None or camp["status"] != "berjalan"


def _tidur(campaign_id: str, detik: int) -> bool:
    """Tidur dalam potongan 5 detik; return False bila kill switch aktif
    di tengah jeda (deteksi berhenti <60 detik, R9)."""
    sisa = detik
    while sisa > 0:
        time.sleep(min(5, sisa))
        sisa -= 5
        if harus_berhenti(campaign_id):
            return False
    return True


def jalankan(campaign_id: str, dry_run: bool, maks: int | None) -> dict:
    camp = db.query_one("SELECT * FROM campaigns WHERE id = %s"
                        % db.esc(campaign_id))
    if camp is None:
        raise ValueError(f"campaign {campaign_id} tidak ditemukan")
    # R19 L2 — jeda runner: tanpa lisensi aktif, campaign TIDAK jalan
    # (dry-run maupun send): 0 pesan dibuat, status jadi 'berhenti'.
    st_awal = lisensi_mod.status_lisensi()
    if not st_awal["aktif"]:
        return _jeda_lisensi(camp, _alasan_lisensi(st_awal))
    chans = channels.daftar_channel_campaign(campaign_id)
    if not chans:
        raise ValueError("campaign tidak punya channel yang dikenal")
    if not dry_run and camp["status"] != "berjalan":
        return {"campaign": camp["nama"], "status": "ditolak",
                "alasan": f"campaign berstatus {camp['status']} (bukan berjalan)"}
    segmen_id = camp.get("segment_id")
    if segmen_id:
        leads = db.query(
            "SELECT l.* FROM leads l JOIN lead_segments ls "
            "ON ls.lead_id = l.id WHERE ls.segment_id = %s "
            "ORDER BY l.skor DESC" % db.esc(segmen_id))
    else:
        leads = db.query("SELECT * FROM leads ORDER BY skor DESC")
    if maks:
        leads = leads[:maks]
    # Fase 4 B-8: lead Tunda TIDAK dikirimi follow-up (sedang tidak di
    # tempat) — dilewati tanpa draf, dicatat di log. Peta stage dibaca
    # sekali di awal, bukan per lead.
    tahap_lead = {r["lead_id"]: r["kategori"] for r in db.query(
        "SELECT lead_id, kategori FROM lead_stages")}
    # R48-K14 (Tahap 1): runner mengalah pada chat live — lead yang punya
    # balasan masuk <24 jam terakhir ATAU modenya bukan ai_aktif (operator
    # sedang menangani) dilewati tanpa draf. Dibaca sekali di awal.
    live_terakhir = {r["lead_id"]: r["terakhir"] for r in db.query(
        "SELECT lead_id, MAX(waktu) AS terakhir FROM messages "
        "WHERE arah = 'masuk' GROUP BY lead_id")}
    mode_lead = {r["lead_id"]: r["mode"] for r in db.query(
        "SELECT lead_id, mode FROM mode_lead_ai")}
    log = log_path(camp["nama"])
    rotasi = bool(camp.get("rotasi_akun"))
    beban_tambahan: dict[str, int] = {}  # akun_id -> kiriman putaran ini (rotasi)
    hasil = {"campaign": camp["nama"], "channels": chans, "mode":
             "DRY-RUN" if dry_run else "KIRIM",
             "terkirim": 0, "draf": 0, "gagal": 0, "ditolak": 0,
             "dilewati": 0, "per_channel": {}, "per_akun": {}}
    for i, lead in enumerate(leads, 1):
        if not dry_run and harus_berhenti(campaign_id):
            hasil["dihentikan"] = (f"kill switch sesudah {i - 1} lead "
                                   f"(status berhenti / file stop)")
            break
        # R19 L2 — cek ulang lisensi sebelum tiap kirim non-dry-run
        # (cache, refresh paling cepat tiap 300 detik): lisensi yang mati
        # di tengah jalan menghentikan campaign, bukan meneruskannya.
        if not dry_run:
            st_jalan = _status_lisensi()
            if not st_jalan["aktif"]:
                alasan = _alasan_lisensi(st_jalan)
                _jeda_lisensi(camp, alasan)
                hasil["dihentikan"] = f"dihentikan: {alasan}"
                break
        if tahap_lead.get(lead["id"]) == "tunda":
            hasil["dilewati"] += 1
            with open(log, "a", encoding="utf-8") as f:
                f.write(json.dumps({"no": i, "lead": lead["nama"],
                                    "status": "dilewati",
                                    "alasan": "tunda — lead sedang tidak di "
                                    "tempat, tidak dikirimi follow-up",
                                    "waktu": datetime.now(WIB).isoformat()},
                                   ensure_ascii=False) + "\n")
            continue
        # R48-K14 (Tahap 1): runner mengalah pada chat live — lead yang
        # modenya bukan ai_aktif (operator sedang menangani) ATAU punya
        # balasan masuk <24 jam terakhir dilewati tanpa draf.
        if mode_lead.get(lead["id"], "ai_aktif") != "ai_aktif":
            hasil["dilewati"] += 1
            with open(log, "a", encoding="utf-8") as f:
                f.write(json.dumps({"no": i, "lead": lead["nama"],
                                    "status": "dilewati",
                                    "alasan": f"mode {mode_lead[lead['id']]} — "
                                    "operator sedang menangani, runner mengalah",
                                    "waktu": datetime.now(WIB).isoformat()},
                                   ensure_ascii=False) + "\n")
            continue
        terakhir_masuk = live_terakhir.get(lead["id"])
        if terakhir_masuk:
            try:
                terakhir_dt = datetime.fromisoformat(
                    str(terakhir_masuk).replace("Z", "+00:00"))
            except ValueError:
                terakhir_dt = None
            if terakhir_dt is not None:
                if terakhir_dt.tzinfo is None:
                    terakhir_dt = terakhir_dt.replace(tzinfo=timezone.utc)
                if (datetime.now(WIB)
                        - terakhir_dt.astimezone(WIB)).total_seconds() < 24 * 3600:
                    hasil["dilewati"] += 1
                    with open(log, "a", encoding="utf-8") as f:
                        f.write(json.dumps({"no": i, "lead": lead["nama"],
                                            "status": "dilewati",
                                            "alasan": "percakapan live <24 jam — "
                                            "runner mengalah ke chat",
                                            "waktu": datetime.now(WIB).isoformat()},
                                           ensure_ascii=False) + "\n")
                    continue
        ch = channels.channel_untuk_lead(lead, chans)
        if ch is None:
            hasil["dilewati"] += 1
            continue
        # G3 — pilih akun pengirim: rotasi otomatis (round-robin beban
        # paling ringan, lewati akun yang cap/putus) atau akun campaign /
        # default channel itu. Akun dicatat di draf + pesan terkirim.
        akun = None
        if rotasi:
            akun = channels.pilih_akun(ch, beban_tambahan)
            if akun is None:
                hasil["ditolak"] += 1
                with open(log, "a", encoding="utf-8") as f:
                    f.write(json.dumps({"no": i, "lead": lead["nama"],
                                        "channel": ch, "status": "ditolak",
                                        "alasan": "tidak ada akun yang bisa "
                                        "kirim (semua cap/putus)",
                                        "waktu": datetime.now(WIB).isoformat()},
                                       ensure_ascii=False) + "\n")
                continue
        else:
            akun = channels.akun_pengirim_campaign(campaign_id)
        akun_id = akun["id"] if akun else None
        if akun_id:
            beban_tambahan[akun_id] = beban_tambahan.get(akun_id, 0) + 1
        # Draf selalu disimpan (status 'draf', channel = channel yang dipilih,
        # campaign = campaign yang sedang dijalankan).
        draf = draft_mod.draft_followup(lead["id"], provider="template",
                                        channel=ch, campaign_id=campaign_id,
                                        akun_operator_id=akun_id)
        isi = draf.get("draf") or ""
        if not isi:
            hasil["ditolak"] += 1
            continue
        hasil["per_channel"][ch] = hasil["per_channel"].get(ch, 0) + 1
        if akun:
            kunci_akun = akun.get("handle") or akun_id
            hasil["per_akun"][kunci_akun] = hasil["per_akun"].get(kunci_akun, 0) + 1
        if dry_run:
            status, alasan = "draf", "dry-run (draf tercatat, tidak memanggil API)"
            hasil["draf"] += 1
        else:
            r = channels.kirim(lead["id"], isi, ch, campaign_id=campaign_id,
                               dry_run=False, akun_operator_id=akun_id)
            status = r["status"]
            alasan = r.get("alasan") or r.get("info")
            if status in hasil:
                hasil[status] += 1
        with open(log, "a", encoding="utf-8") as f:
            f.write(json.dumps({"no": i, "lead": lead["nama"], "channel": ch,
                                "akun": (akun.get("handle") if akun else None),
                                "status": status, "alasan": alasan,
                                "waktu": datetime.now(WIB).isoformat()},
                               ensure_ascii=False) + "\n")
        if not dry_run and i < len(leads):
            if not _tidur(campaign_id, JEDA_DETIK):
                hasil["dihentikan"] = "kill switch saat jeda antar kirim"
                break
    if not dry_run and "dihentikan" not in hasil:
        db.exec_sql("UPDATE campaigns SET status = 'selesai' WHERE id = %s"
                    % db.esc(campaign_id))
        hasil["status_akhir"] = "selesai"
    return hasil


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--campaign", required=True)
    ap.add_argument("--dry-run", action="store_true", default=True)
    ap.add_argument("--send", action="store_true")
    ap.add_argument("--max", type=int, default=None)
    ap.add_argument("--stop", action="store_true")
    args = ap.parse_args()
    dry = not args.send
    camp = db.query_one("SELECT id, nama, status FROM campaigns WHERE nama = %s"
                        % db.esc(args.campaign))
    if camp is None:
        print(f"campaign tidak ditemukan: {args.campaign}")
        return 2
    if args.stop:
        minta_berhenti(camp["id"])
        print(f"campaign {camp['nama']}: dihentikan (status=berhenti + file stop)")
        return 0
    print(f"campaign: {camp['nama']} (status {camp['status']}) | "
          f"mode: {'DRY-RUN' if dry else 'KIRIM'} | max: {args.max or 'semua'}")
    hasil = jalankan(camp["id"], dry_run=dry, maks=args.max)
    print(json.dumps(hasil, ensure_ascii=False, indent=2))
    return 0 if hasil.get("gagal", 0) == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
