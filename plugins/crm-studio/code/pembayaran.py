#!/usr/bin/env python3
"""Pengajuan pembayaran lisensi + penerbitan kode (R42) — stdlib saja.

Alur fase 1 (manual, vonis Patria 6 Des 2026):
1. Pembeli memilih paket di /lisensi, transfer ke rekening Patria,
   lalu mengisi form Konfirmasi Pembayaran (paket + kontak + pesan +
   bukti transfer). Pengajuan tersimpan dengan nomor referensi
   (PB-YYYYMMDD-XXXX) dan status "menunggu".
2. Patria membuka Dashboard Pembayaran (/pembayaran, khusus sesi owner)
   dan menekan Verifikasi — sistem membangkitkan kode lisensi acak
   memakai skema Ed25519 yang sudah ada (lisensi.buat_kode, format
   CRM-<TIER>-...) dengan client_id = nomor referensi pengajuan.
3. Pembeli memasukkan nomor referensi + kontaknya di /lisensi untuk
   melihat kodenya bila sudah terverifikasi.

Penyimpanan: daftar pengajuan di data/pengajuan_pembayaran.json
(mode 600, atomik) + berkas bukti di data/bukti-pembayaran/ (mode 600,
nama acak dari referensi — di luar root web, hanya dilayani lewat rute
owner /pembayaran/bukti/<ref>). TIDAK ikut paket (build_package.py
mengecualikan code/data/).

Keputusan desain (R42):
- Field kontak pembeli (nomor WhatsApp atau email) WAJIB — tanpa itu
  kode hasil verifikasi tidak bisa sampai ke pembeli; lampiran tidak
  punya field ini.
- Cek kode butuh referensi + kontak yang cocok (dua faktor sederhana)
  supaya kode tidak bisa ditebak dari referensi saja.
- client_id di dalam kode = nomor referensi (unik per pembelian, tanpa
  data pribadi di dalam kode).
- Kunci privat dibaca dari code/.lisensi_kunci_privat (mode 600) saat
  Verifikasi ditekan — berkas yang sama dipakai terbitkan_lisensi.py.
  Bila berkas tidak ada, Verifikasi gagal dengan pesan biasa (terbitkan
  manual di MacBook).
"""
import json
import os
import re
import secrets
from datetime import datetime, timedelta
from pathlib import Path

BASE = Path(__file__).resolve().parent

import lisensi as lisensi_mod  # noqa: E402

WIB = lisensi_mod.WIB

# Override env dipakai uji supaya data live tidak tersentuh.
PENGAJUAN_PATH = Path(os.environ.get(
    "PEMBAYARAN_PENGAJUAN_PATH",
    str(BASE / "data" / "pengajuan_pembayaran.json")))
BUKTI_DIR = Path(os.environ.get(
    "PEMBAYARAN_BUKTI_DIR",
    str(BASE / "data" / "bukti-pembayaran")))
KUNCI_PRIVAT_PATH = Path(os.environ.get(
    "PEMBAYARAN_KUNCI_PRIVAT",
    str(BASE / ".lisensi_kunci_privat")))

MAKS_BUKTI_BYTE = 5 * 1024 * 1024
EKSTENSI_BUKTI = {".png": "image/png", ".jpg": "image/jpeg",
                  ".jpeg": "image/jpeg", ".webp": "image/webp",
                  ".pdf": "application/pdf"}
# Sihir berkas (cek ringan, bukan validasi penuh): PNG / JPEG / PDF /
# WebP (RIFF....WEBP).
_SIHIR = [(b"\x89PNG", None), (b"\xff\xd8\xff", None), (b"%PDF", None),
          (b"RIFF", b"WEBP")]
MASA_BERLAKU_HARI = 365

# Nomor WhatsApp Patria (tujuan notifikasi konfirmasi bayar, R42b):
# pesan dikirim DARI akun operator CRM (sesi WAHA crm-pilot), bukan dari
# WhatsApp pembeli — halaman web tidak bisa mengirim dari WA pembeli
# tanpa sesinya. Kontak pembeli dicantumkan di isi pesan supaya Patria
# bisa membalas langsung ke pembeli.
NOMOR_WA_NOTIFIKASI = "6285743232808"


def _hari_ini():
    return datetime.now(WIB).date()


def buat_referensi() -> str:
    """Nomor referensi pengajuan: PB-YYYYMMDD-XXXX (alfabet aman)."""
    acak = "".join(secrets.choice(lisensi_mod.ALFABET_B32) for _ in range(4))
    return f"PB-{_hari_ini().strftime('%Y%m%d')}-{acak}"


def normalisasi_kontak(kontak: str | None) -> str | None:
    """Nomor WhatsApp -> 62... (digit, 10-15) atau email huruf kecil.

    Return None bila bukan keduanya.
    """
    if not kontak:
        return None
    teks = (kontak or "").strip()
    if "@" in teks:
        email = teks.lower()
        if re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
            return email
        return None
    digit = re.sub(r"[\s\-\.]", "", teks).lstrip("+")
    if digit.startswith("62") and 10 <= len(digit) <= 15 and digit.isdigit():
        return digit
    if digit.startswith("0") and 10 <= len(digit) <= 15 and digit.isdigit():
        return "62" + digit[1:]
    if digit.startswith("8") and 9 <= len(digit) <= 13 and digit.isdigit():
        return "62" + digit
    return None


def _baca_semua() -> list:
    try:
        data = json.loads(PENGAJUAN_PATH.read_text())
        if isinstance(data, list):
            return data
    except Exception:
        pass
    return []


def _tulis_semua(data: list) -> None:
    PENGAJUAN_PATH.parent.mkdir(parents=True, exist_ok=True)
    sementara = PENGAJUAN_PATH.with_suffix(".json.tmp")
    sementara.write_text(json.dumps(data, ensure_ascii=False, indent=2))
    try:
        sementara.chmod(0o600)
    except OSError:
        pass
    os.replace(sementara, PENGAJUAN_PATH)
    try:
        PENGAJUAN_PATH.chmod(0o600)
    except OSError:
        pass


def _sihir_bukti_ok(isi: bytes, ekstensi: str) -> bool:
    if ekstensi == ".webp":
        return isi[:4] == b"RIFF" and isi[8:12] == b"WEBP"
    for sihir, _ in _SIHIR[:3]:
        if ekstensi in (".png", ".jpg", ".jpeg", ".pdf") and isi.startswith(sihir):
            if (ekstensi == ".png" and sihir == b"\x89PNG") or \
               (ekstensi in (".jpg", ".jpeg") and sihir == b"\xff\xd8\xff") or \
               (ekstensi == ".pdf" and sihir == b"%PDF"):
                return True
    return False


def simpan_pengajuan(tier: str, kontak: str, pesan: str,
                    nama_bukti: str | None,
                    isi_bukti: bytes | None) -> dict:
    """Simpan pengajuan baru (status 'menunggu'). Raise ValueError
    dengan pesan bahasa biasa bila ada yang tidak sah."""
    tier = (tier or "").strip().upper()
    if tier not in lisensi_mod.HARGA:
        raise ValueError("Pilih paket lisensi dulu.")
    kontak_bersih = normalisasi_kontak(kontak)
    if not kontak_bersih:
        raise ValueError
    pesan = (pesan or "").strip()
    if len(pesan) > 500:
        raise ValueError("Pesan konfirmasi maksimal 500 karakter.")
    if not nama_bukti or isi_bukti is None:
        raise ValueError("Lampirkan dulu bukti pembayaran (gambar/PDF).")
    ekstensi = Path(nama_bukti).suffix.lower()
    if ekstensi not in EKSTENSI_BUKTI:
        raise ValueError(
            "Bukti harus gambar (PNG/JPG/WebP) atau PDF.")
    if len(isi_bukti) > MAKS_BUKTI_BYTE:
        raise ValueError("Bukti pembayaran maksimal 5 MB.")
    if not _sihir_bukti_ok(isi_bukti, ekstensi):
        raise ValueError(
            "Berkas bukti tidak dikenali sebagai gambar/PDF yang sah.")
    data = _baca_semua()
    ref = buat_referensi()
    while any(d.get("ref") == ref for d in data):
        ref = buat_referensi()
    BUKTI_DIR.mkdir(parents=True, exist_ok=True)
    nama_simpan = ref + ekstensi
    jalur = BUKTI_DIR / nama_simpan
    fd = os.open(jalur, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    try:
        os.write(fd, isi_bukti)
    finally:
        os.close(fd)
    try:
        jalur.chmod(0o600)
    except OSError:
        pass
    rec = {"ref": ref, "waktu": datetime.now(WIB).isoformat(),
           "tier": tier, "kontak": kontak_bersih, "pesan": pesan,
           "bukti": nama_simpan, "bukti_asli": Path(nama_bukti).name,
           "status": "menunggu", "kode": None, "diterbitkan": None,
           "kedaluwarsa": None, "diverifikasi_pada": None,
           "diverifikasi_oleh": None, "alasan_tolak": None,
           # R42b: hasil notifikasi WA otomatis ke Patria ("terkirim" /
           # "gagal" / None = belum dicoba — baris lama tidak punya kunci).
           "notif_wa": None}
    data.append(rec)
    _tulis_semua(data)
    return rec


def daftar_pengajuan() -> list:
    """Semua pengajuan, terbaru dulu."""
    return sorted(_baca_semua(), key=lambda d: d.get("waktu", ""),
                  reverse=True)


def ambil_pengajuan(ref: str) -> dict | None:
    ref = (ref or "").strip().upper()
    if not re.fullmatch(r"PB-\d{8}-[A-Z2-9]{4}", ref):
        return None
    for d in _baca_semua():
        if d.get("ref") == ref:
            return d
    return None


def tolak_pengajuan(ref: str, alasan: str = "") -> dict:
    """Tolak pengajuan yang masih menunggu. Raise ValueError bila tidak
    ditemukan atau sudah diputuskan."""
    data = _baca_semua()
    for d in data:
        if d.get("ref") == (ref or "").strip().upper():
            if d.get("status") != "menunggu":
                raise ValueError("Pengajuan ini sudah diputuskan.")
            d["status"] = "ditolak"
            d["alasan_tolak"] = (alasan or "").strip()[:200] or None
            _tulis_semua(data)
            return d
    raise ValueError("Pengajuan tidak ditemukan.")


def _baca_seed() -> bytes:
    try:
        return bytes.fromhex(KUNCI_PRIVAT_PATH.read_text().strip())
    except Exception:
        raise ValueError(
            "kunci privat tidak tersedia di server ini — terbitkan kode "
            "manual lewat terbitkan_lisensi.py di MacBook.")


def terbitkan_kode(ref: str, seed: bytes | None = None) -> str:
    """Verifikasi pengajuan -> terbitkan kode lisensi (Ed25519 yang
    sudah ada). Idempotent: pengajuan yang sudah terverifikasi
    mengembalikan kode yang sama, bukan kode baru."""
    rec = ambil_pengajuan(ref)
    if rec is None:
        raise ValueError("Pengajuan tidak ditemukan.")
    if rec.get("status") == "terverifikasi" and rec.get("kode"):
        return rec["kode"]
    if rec.get("status") != "menunggu":
        raise ValueError("Pengajuan ini sudah diputuskan.")
    seed = seed if seed is not None else _baca_seed()
    hari_ini = _hari_ini()
    kedaluwarsa = hari_ini + timedelta(days=MASA_BERLAKU_HARI)
    kode = lisensi_mod.buat_kode(seed, rec["tier"], rec["ref"],
                                 hari_ini, kedaluwarsa)
    ok, _info = lisensi_mod.verifikasi_kode(kode)
    if not ok:
        raise ValueError(
            "kode yang diterbitkan tidak lolos verifikasi — batalkan.")
    data = _baca_semua()
    for d in data:
        if d.get("ref") == rec["ref"]:
            d["status"] = "terverifikasi"
            d["kode"] = kode
            d["diterbitkan"] = hari_ini.isoformat()
            d["kedaluwarsa"] = kedaluwarsa.isoformat()
            d["diverifikasi_pada"] = datetime.now(WIB).isoformat()
            d["diverifikasi_oleh"] = lisensi_mod.owner_akun()
            break
    _tulis_semua(data)
    return kode


def tandai_notif_wa(ref: str, status: str) -> dict | None:
    """Catat hasil notifikasi WA otomatis (R42b): "terkirim"/"gagal".
    Return rec yang diperbarui, atau None bila ref tidak ditemukan."""
    if status not in ("terkirim", "gagal"):
        raise ValueError("status notif_wa harus 'terkirim'/'gagal'.")
    data = _baca_semua()
    for d in data:
        if d.get("ref") == (ref or "").strip().upper():
            d["notif_wa"] = status
            _tulis_semua(data)
            return d
    return None


def teks_notifikasi(rec: dict) -> str:
    """Teks notifikasi WA ke Patria (R42b): paket + harga + referensi +
    kontak pembeli. Pesan pembeli ditambahkan bila ia mengubah teks
    bawaan form."""
    tier = (rec.get("tier") or "").strip().upper()
    nama_paket = lisensi_mod.nama_lisensi(tier).replace("Lisensi ", "")
    harga_teks = "Rp" + f"{lisensi_mod.HARGA.get(tier, 0):,}".replace(",", ".")
    teks = (f"Saya memesan paket CRM Studio {nama_paket} "
            f"({harga_teks}/tahun). "
            f"Nomor referensi: {rec.get('ref')}. "
            f"Kontak saya: {rec.get('kontak')}. "
            "Berikut bukti pembayarannya.")
    pesan_default = (f"Saya Memesan CRM Studio paket {nama_paket} "
                     "berikut bukti pembayarannya.")
    pesan = (rec.get("pesan") or "").strip()
    if pesan and pesan != pesan_default:
        teks += f"\nPesan pembeli: {pesan}"
    return teks


def tautan_wa_cadangan(teks: str) -> str:
    """Tautan wa.me cadangan — HANYA ditampilkan bila notifikasi WA
    otomatis gagal, supaya pembeli tetap bisa memberi tahu Patria."""
    from urllib.parse import quote
    return (f"https://wa.me/{NOMOR_WA_NOTIFIKASI}?text={quote(teks)}")


def cek_kode(ref: str, kontak: str) -> dict | None:
    """Pembeli melihat kodenya: referensi + kontak harus cocok, dan
    pengajuan sudah terverifikasi. Return None (tanpa bocoran) bila
    apa pun tidak cocok."""
    rec = ambil_pengajuan(ref)
    if rec is None or rec.get("status") != "terverifikasi":
        return None
    if normalisasi_kontak(kontak) != rec.get("kontak"):
        return None
    return {"ref": rec["ref"], "tier": rec["tier"], "kode": rec["kode"],
            "kedaluwarsa": rec.get("kedaluwarsa")}
