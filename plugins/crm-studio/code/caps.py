#!/usr/bin/env python3
"""Caps per pengirim + warm-up nomor CRM Studio — Fase 5.

Jadwal warm-up (sejak kolom `pengirim.mulai`):
  hari 1-3  -> 5/hari
  hari 4-7  -> 10/hari
  hari 8-14 -> 20/hari
  hari 15-30 -> 50/hari
  hari 31+  -> cap_maks (default 100/hari)

Cap dihitung per channel (satu pengirim per channel) dari tabel `messages`
(arah keluar + status terkirim + channel itu + hari ini, batas hari WIB).
Tanpa baris `pengirim` untuk channel itu -> cap default 100 (nomor belum
terdaftar warm-up — dicatat di hasil, bukan diblokir; pendaftaran adalah
tugas operator, lihat docs/OPERATOR.md).

Dipakai `channels._cek_guard` (sesudah cek batas harian campaign).
Dry-run TIDAK melewati guard (preseden Fase 3).
Stdlib saja. Semua waktu WIB (R6).

Fase 3 (G3): caps berlaku PER AKUN (`akun_operator`), bukan per channel.
Fungsi lama per channel tetap ada (kompatibel-mundur): bila channel punya
akun terdaftar, cap channel = cap akun default-nya; bila belum, cap default
100 seperti dulu. Pesan lama (sebelum Fase 3, akun_operator_id NULL)
dihitung ke akun default channel itu, supaya cap tidak "lupa" kiriman lama.
"""
import argparse
import sys
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent))

import crm_db as db  # noqa: E402

WIB = ZoneInfo("Asia/Jakarta")
CAP_DEFAULT = 100
# (hari_ke_maks, cap) — urutan menaik; hari_ke > 30 -> cap_maks
JADWAL_WARMUP = [(3, 5), (7, 10), (14, 20), (30, 50)]


def _hari_ini_wib() -> date:
    return datetime.now(WIB).date()


def cap_warmup(hari_ke: int, cap_maks: int) -> int:
    """Cap warm-up untuk hari ke-N sejak nomor mulai dipakai (N>=1)."""
    if hari_ke < 1:
        hari_ke = 1
    for batas, cap in JADWAL_WARMUP:
        if hari_ke <= batas:
            return min(cap, cap_maks)
    return cap_maks


def baca_pengirim(channel: str) -> dict | None:
    return db.query_one(
        "SELECT * FROM pengirim WHERE channel = %s" % db.esc(channel))


def cap_hari_ini(channel: str, hari_ini: date | None = None) -> dict:
    """Return {cap, hari_ke, terdaftar, mulai} untuk channel hari ini."""
    hari_ini = hari_ini or _hari_ini_wib()
    row = baca_pengirim(channel)
    if row is None:
        return {"cap": CAP_DEFAULT, "hari_ke": None, "terdaftar": False,
                "mulai": None,
                "catatan": "pengirim belum terdaftar warm-up — cap default"}
    mulai = row["mulai"]
    if isinstance(mulai, str):
        mulai = date.fromisoformat(mulai[:10])
    hari_ke = (hari_ini - mulai).days + 1
    return {"cap": cap_warmup(hari_ke, int(row["cap_maks"])),
            "hari_ke": hari_ke, "terdaftar": True, "mulai": str(mulai),
            "catatan": ""}


def terkirim_hari_ini(channel: str, hari_ini: date | None = None) -> int:
    """Pesan terkirim hari ini (WIB) untuk satu channel."""
    hari_ini = hari_ini or _hari_ini_wib()
    return int(db.query_scalar(
        "SELECT count(*) FROM messages WHERE arah = 'keluar' "
        "AND status = 'terkirim' AND channel = %s "
        "AND waktu >= (date %s::timestamp AT TIME ZONE 'Asia/Jakarta')"
        % (db.esc(channel), db.esc(hari_ini.isoformat()))))


def boleh_kirim(channel: str, hari_ini: date | None = None) -> dict:
    """Guard cap pengirim (per channel, tabel `pengirim` — Fase 5).
    Return {boleh, alasan, terpakai, cap, hari_ke}.

    Fase 3: cap PER AKUN dihitung `boleh_kirim_akun` (dipakai
    `channels._cek_guard` bila akun pengirim diketahui). Guard channel ini
    SENGAJA tetap memakai tabel `pengirim` (bukan akun default) supaya
    perilaku Fase 5 — termasuk uji test_fase5 test_02/test_03 — tidak
    berubah: satu nomor yang didaftarkan hari ini tetap ber-cap 5.
    """
    info = cap_hari_ini(channel, hari_ini)
    terpakai = terkirim_hari_ini(channel, hari_ini)
    if terpakai >= info["cap"]:
        return {"boleh": False,
                "alasan": (f"cap pengirim {channel} tercapai "
                           f"({terpakai}/{info['cap']} hari ini)"),
                "terpakai": terpakai, "cap": info["cap"],
                "hari_ke": info["hari_ke"]}
    return {"boleh": True, "alasan": "", "terpakai": terpakai,
            "cap": info["cap"], "hari_ke": info["hari_ke"]}


def daftarkan_pengirim(channel: str, nomor: str, mulai: str | None = None,
                       cap_maks: int = 100) -> dict:
    """Daftarkan / perbarui pengirim (dipakai operator saat nomor baru dipasang)."""
    if channel not in ("whatsapp", "telegram", "messenger"):
        raise ValueError(f"channel tidak dikenal: {channel}")
    mulai_sql = ("CURRENT_DATE" if mulai is None
                 else "date %s" % db.esc(mulai))
    db.exec_sql(
        "INSERT INTO pengirim (channel, nomor, mulai, cap_maks, aktif) "
        "VALUES (%s, %s, %s, %d, TRUE) "
        "ON CONFLICT (channel) DO UPDATE SET nomor = EXCLUDED.nomor, "
        "mulai = EXCLUDED.mulai, cap_maks = EXCLUDED.cap_maks, aktif = TRUE"
        % (db.esc(channel), db.esc(nomor), mulai_sql, cap_maks))
    return baca_pengirim(channel)


def baca_akun(akun_id: str) -> dict | None:
    try:
        return db.query_one(
            "SELECT * FROM akun_operator WHERE id = %s" % db.esc(akun_id))
    except SystemExit:
        return None  # DB lama tanpa migrasi 006


def cap_akun(akun_id: str, hari_ini: date | None = None) -> dict:
    """Return {cap, hari_ke, terdaftar, mulai} untuk satu AKUN hari ini."""
    hari_ini = hari_ini or _hari_ini_wib()
    row = baca_akun(akun_id)
    if row is None:
        return {"cap": CAP_DEFAULT, "hari_ke": None, "terdaftar": False,
                "mulai": None,
                "catatan": "akun tidak dikenal — cap default"}
    mulai = row["mulai"]
    if isinstance(mulai, str):
        mulai = date.fromisoformat(mulai[:10])
    hari_ke = (hari_ini - mulai).days + 1
    return {"cap": cap_warmup(hari_ke, int(row["cap_maks"])),
            "hari_ke": hari_ke, "terdaftar": True, "mulai": str(mulai),
            "catatan": ""}


def terkirim_hari_ini_akun(akun_id: str, hari_ini: date | None = None) -> int:
    """Pesan terkirim hari ini (WIB) untuk satu AKUN.

    Pesan lama tanpa akun_operator_id dihitung ke akun default channel itu
    (bila akun ini default), supaya cap tetap menghormati kiriman lama.
    """
    hari_ini = hari_ini or _hari_ini_wib()
    row = baca_akun(akun_id)
    if row is None:
        return 0
    q_akun = (
        "SELECT count(*) FROM messages WHERE arah = 'keluar' "
        "AND status = 'terkirim' AND akun_operator_id = %s "
        "AND waktu >= (date %s::timestamp AT TIME ZONE 'Asia/Jakarta')"
        % (db.esc(akun_id), db.esc(hari_ini.isoformat())))
    total = int(db.query_scalar(q_akun))
    if row.get("default_akun"):
        q_lama = (
            "SELECT count(*) FROM messages WHERE arah = 'keluar' "
            "AND status = 'terkirim' AND akun_operator_id IS NULL "
            "AND channel = %s "
            "AND waktu >= (date %s::timestamp AT TIME ZONE 'Asia/Jakarta')"
            % (db.esc(row["channel"]), db.esc(hari_ini.isoformat())))
        total += int(db.query_scalar(q_lama))
    return total


def boleh_kirim_akun(akun_id: str, hari_ini: date | None = None) -> dict:
    """Guard cap per AKUN. Return {boleh, alasan, terpakai, cap, hari_ke}."""
    row = baca_akun(akun_id)
    if row is None:
        return {"boleh": False, "alasan": f"akun {akun_id} tidak dikenal",
                "terpakai": 0, "cap": 0, "hari_ke": None}
    if row.get("status") in ("putus", "terbatas"):
        return {"boleh": False,
                "alasan": (f"akun {row.get('handle')} berstatus "
                           f"{row.get('status')} — tidak bisa kirim"),
                "terpakai": terkirim_hari_ini_akun(akun_id, hari_ini),
                "cap": cap_akun(akun_id, hari_ini)["cap"], "hari_ke": None}
    info = cap_akun(akun_id, hari_ini)
    terpakai = terkirim_hari_ini_akun(akun_id, hari_ini)
    if terpakai >= info["cap"]:
        return {"boleh": False,
                "alasan": (f"cap akun {row.get('handle')} tercapai "
                           f"({terpakai}/{info['cap']} hari ini)"),
                "terpakai": terpakai, "cap": info["cap"],
                "hari_ke": info["hari_ke"]}
    return {"boleh": True, "alasan": "", "terpakai": terpakai,
            "cap": info["cap"], "hari_ke": info["hari_ke"]}


def caps_per_akun(channel: str | None = None,
                  hari_ini: date | None = None) -> list[dict]:
    """Daftar akun + pemakaian hari ini per akun (untuk kartu Channel)."""
    where = "" if channel is None else "WHERE channel = %s" % db.esc(channel)
    try:
        rows = db.query(
            "SELECT * FROM akun_operator %s ORDER BY channel, default_akun DESC, handle"
            % where)
    except SystemExit:
        return []  # DB lama tanpa migrasi 006
    out = []
    for r in rows:
        info = boleh_kirim_akun(r["id"], hari_ini)
        out.append({**r, "terpakai": info["terpakai"], "cap": info["cap"],
                    "hari_ke": info["hari_ke"], "boleh": info["boleh"],
                    "alasan": info["alasan"]})
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description="Caps + warm-up pengirim CRM Studio")
    ap.add_argument("--channel", default="whatsapp")
    ap.add_argument("--daftarkan", nargs="?", const="", metavar="NOMOR",
                    help="daftarkan pengirim (nomor WA / id bot / id page)")
    ap.add_argument("--mulai", default=None, help="tanggal mulai YYYY-MM-DD")
    ap.add_argument("--cap-maks", type=int, default=100)
    args = ap.parse_args()
    if args.daftarkan is not None:
        if not args.daftarkan:
            print("nomor pengirim wajib diisi (--daftarkan <nomor>)")
            return 2
        row = daftarkan_pengirim(args.channel, args.daftarkan,
                                 mulai=args.mulai, cap_maks=args.cap_maks)
        print(f"pengirim terdaftar: {row}")
        return 0
    info = boleh_kirim(args.channel)
    print(f"channel: {args.channel} | hari ini WIB: {_hari_ini_wib()} | "
          f"hari_ke: {info['hari_ke']} | terpakai: {info['terpakai']}/"
          f"{info['cap']} | boleh_kirim: {info['boleh']}"
          + (f" | alasan: {info['alasan']}" if not info["boleh"] else ""))
    return 0 if info["boleh"] else 1


if __name__ == "__main__":
    sys.exit(main())
