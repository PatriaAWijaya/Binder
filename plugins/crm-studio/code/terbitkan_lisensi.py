#!/usr/bin/env python3
"""Terbitkan kode lisensi CRM Studio (R19) — JALANKAN DI MESIN PATRIA.

Kunci privat TIDAK PERNAH masuk VM / repo / paket / chat. Tool ini
membaca kunci privat dari berkas mode 600 di mesin Patria (--kunci)
dan mencetak HANYA kode lisensinya — kode itu yang dikirim ke klien
(via WA/email) untuk ditempel di layar Aktivasi Lisensi Studio.

Perpanjangan (keputusan §9): bila diperpanjang SEBELUM habis, masa
baru dihitung dari tanggal habis lama; bila SUDAH habis, dari tanggal
aktivasi (hari ini). Tanpa prorata saat naik tier.

Contoh:
  python3 code/terbitkan_lisensi.py --tier B --client klien-xyz \\
      --kunci ~/.lisensi_kunci_privat
  python3 code/terbitkan_lisensi.py --universal --client patria-owner \\
      --kunci ~/.lisensi_kunci_privat
  python3 code/terbitkan_lisensi.py --tier A --client klien-abc --hari 365 \\
      --dari 2026-12-04 --kunci ~/.lisensi_kunci_privat
  python3 code/terbitkan_lisensi.py --perpanjang-dari CRM-B-... \\
      --kunci ~/.lisensi_kunci_privat
  python3 code/terbitkan_lisensi.py --kunci-baru ~/.lisensi_kunci_privat-baru

ROTASI (--kunci-baru): kunci publik yang tertanam di lisensi.py WAJIB
diganti dengan kunci publik baru + paket dibangun ulang dan di-push
lagi, kalau tidak semua kode lama berhenti terverifikasi.
"""
import argparse
import os
import sys
from datetime import date, timedelta
from pathlib import Path

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE))

import lisensi  # noqa: E402


def _baca_seed(jalur: str) -> bytes:
    p = Path(jalur).expanduser()
    if not p.exists():
        raise SystemExit(f"berkas kunci tidak ada: {jalur}")
    if oct(p.stat().st_mode & 0o777) != "0o600":
        print(f"PERINGATAN: mode berkas kunci {jalur} bukan 600 — "
              "perbaiki dengan chmod 600", file=sys.stderr)
    try:
        return bytes.fromhex(p.read_text().strip())
    except ValueError:
        raise SystemExit("isi berkas kunci bukan hex 32 byte")


def _tulis_seed(jalur: str, seed: bytes) -> None:
    p = Path(jalur).expanduser()
    fd = os.open(p, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    try:
        os.write(fd, seed.hex().encode())
    finally:
        os.close(fd)
    os.chmod(p, 0o600)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--kunci", help="berkas kunci privat mode 600")
    ap.add_argument("--kunci-baru", metavar="JALUR",
                    help="buat pasangan kunci baru di JALUR (mode 600) "
                    "dan cetak kunci PUBLIK-nya (untuk ditanam di lisensi.py)")
    ap.add_argument("--tier", choices=["A", "B", "C"],
                    help="tier lisensi klien")
    ap.add_argument("--universal", action="store_true",
                    help="kode universal khusus Patria (tanpa batas, "
                    "tanpa kedaluwarsa)")
    ap.add_argument("--client", help="client_id (nama klien / id akun BINDER)")
    ap.add_argument("--hari", type=int, default=365,
                    help="masa berlaku dalam hari (default 365)")
    ap.add_argument("--dari", help="tanggal terbit YYYY-MM-DD (default hari ini)")
    ap.add_argument("--perpanjang-dari", metavar="KODE",
                    help="terbitkan perpanjangan dari kode lama (tier + "
                    "client sama; masa baru mengikuti aturan §9)")
    args = ap.parse_args()

    if args.kunci_baru:
        import secrets
        seed = secrets.token_bytes(32)
        _tulis_seed(args.kunci_baru, seed)
        print("kunci privat baru tersimpan:", args.kunci_baru, "(mode 600)")
        print("KUNCI PUBLIK (tanam ke lisensi.py KUNCI_PUBLIK_HEX):",
              lisensi._kunci_publik_dari_seed(seed).hex())
        print("PERINGATAN: sesudah rotasi, bangun ulang + push paket — "
              "kode lama tidak lagi terverifikasi.")
        return 0

    if not args.kunci:
        ap.error("--kunci wajib diisi (berkas kunci privat mode 600)")
    seed = _baca_seed(args.kunci)

    hari_ini = date.today()
    if args.perpanjang_dari:
        ok, info = lisensi.verifikasi_kode(args.perpanjang_dari)
        if not ok:
            raise SystemExit(f"kode lama tidak bisa diverifikasi: {info}")
        tier, client = info["tier"], info["client_id"]
        if tier == "UNIVERSAL":
            raise SystemExit("kode universal tidak perlu diperpanjang")
        lama = info["kedaluwarsa"]
        dasar = lama if (lama is not None and lama >= hari_ini) else hari_ini
        kode = lisensi.buat_kode(seed, tier, client, hari_ini,
                                 dasar + timedelta(days=args.hari))
        print(kode)
        print(f"# perpanjangan {tier} untuk {client} — "
              f"berlaku sampai {(dasar + timedelta(days=args.hari)).isoformat()}")
        return 0

    if args.universal:
        if not args.client:
            ap.error("--client wajib diisi untuk kode universal")
        kode = lisensi.buat_kode(seed, "UNIVERSAL", args.client, hari_ini, None)
        print(kode)
        print("# kode universal — tanpa batas operator, tanpa kedaluwarsa. "
              "SIMPAN SENDIRI, jangan dibagikan.")
        return 0

    if not args.tier or not args.client:
        ap.error("--tier dan --client wajib diisi (atau --universal / "
                 "--perpanjang-dari)")
    dari = (date.fromisoformat(args.dari) if args.dari else hari_ini)
    kode = lisensi.buat_kode(seed, args.tier, args.client, dari,
                            dari + timedelta(days=args.hari))
    print(kode)
    print(f"# tier {args.tier} untuk {args.client} — "
          f"Rp{lisensi.HARGA[args.tier]:,} / tahun, maks "
          f"{lisensi.TIER_BATAS[args.tier]} akun operator per channel, "
          f"berlaku sampai "
          f"{(dari + timedelta(days=args.hari)).isoformat()}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
