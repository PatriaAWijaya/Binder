#!/usr/bin/env python3
"""Lisensi tahunan CRM Studio (R19) — stdlib saja.

Dua jenis kode (docs/lisensi-mcp.md §3):
- Kode universal (master, khusus Patria): tier UNIVERSAL, setara Tier A
  (10 akun operator per channel), tanpa kedaluwarsa. Dibuat sekali,
  disimpan mode 600, tidak pernah dibagikan.
- Kode lisensi klien: satu kode per pembelian (tier A/B/C, 1 tahun).
  Token bertanda tangan Ed25519 — validasi OFFLINE dengan kunci publik
  yang tertanam di modul ini; tanpa server lisensi.

Format kode: "CRM-<TIER>-<blok base32 x 4 karakter>".
PENYIMPANGAN JUJUR dari contoh di docs/lisensi-mcp.md §3.2 (4 blok):
token bertanda tangan (payload + tanda tangan 64 byte) tidak muat dalam
16 karakter — kodenya jadi ~40 blok. Awalan tetap "CRM-<TIER>-" dan kode
tetap ditempel dari WA/email (bukan diketik huruf per huruf), jadi
panjangnya tidak menghalangi pemakaian.

Alfabet base32 kustom (tanpa 0/O, 1/I yang membingungkan):
"ABCDEFGHJKLMNPQRSTUVWXYZ23456789" (24 huruf tanpa I/O + digit 2-9).

Ed25519 di sini implementasi murni Python (RFC 8032) — tanpa dependensi
luar, supaya paket tetap stdlib saja. Diuji silang melawan OpenSSL
(test_lisensi.py): kunci OpenSSL diverifikasi modul ini dan sebaliknya.

Penyimpanan kode: berkas mode 600 (default code/.env.licence; override
env CRM_LICENCE_FILE untuk uji/scratch). Kunci publik bisa dioverride
env CRM_LICENCE_PUBKEY (hex) — HANYA untuk uji dengan kunci sementara;
produksi memakai kunci yang tertanam di bawah.
"""
import hashlib
import os
import re
import secrets
import tempfile
import time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

BASE = Path(__file__).resolve().parent
WIB = timezone(timedelta(hours=7))

# ---------------------------------------------------------------- Ed25519
# Implementasi murni Python (RFC 8032). q, d, l, B mengikuti referensi.
_B = 256
_Q = (1 << 255) - 19
_L = (1 << 252) + 27742317777372353535851937790883648493


def _inv(x: int) -> int:
    return pow(x, _Q - 2, _Q)


_D = (-121665 * _inv(121666)) % _Q
_I = pow(2, (_Q - 1) // 4, _Q)


def _h(m: bytes) -> bytes:
    return hashlib.sha512(m).digest()


def _xrecover(y: int) -> int:
    xx = (y * y - 1) * _inv(_D * y * y + 1) % _Q
    x = pow(xx, (_Q + 3) // 8, _Q)
    if (x * x - xx) % _Q != 0:
        x = (x * _I) % _Q
    if x % 2 != 0:
        x = _Q - x
    return x


_BY = (4 * _inv(5)) % _Q
_BX = _xrecover(_BY)
_B = [_BX % _Q, _BY % _Q]


def _edwards(p, q):
    # Kurva a=-1: y3 = (y1*y2 + x1*x2) / (1 - d*x1*x2*y1*y2).
    x1, y1 = p
    x2, y2 = q
    x3 = (x1 * y2 + x2 * y1) * _inv(1 + _D * x1 * x2 * y1 * y2) % _Q
    y3 = (y1 * y2 + x1 * x2) * _inv(1 - _D * x1 * x2 * y1 * y2) % _Q
    return [x3, y3]


def _scalarmult(p, e: int):
    if e == 0:
        return [0, 1]
    q = _scalarmult(p, e // 2)
    q = _edwards(q, q)
    if e & 1:
        q = _edwards(q, p)
    return q


def _encodeint(y: int) -> bytes:
    return y.to_bytes(32, "little")


def _encodepoint(p) -> bytes:
    x, y = p
    bits = (y & ((1 << 255) - 1)) | ((x & 1) << 255)
    return bits.to_bytes(32, "little")


def _bit(h: bytes, i: int) -> int:
    return (h[i // 8] >> (i % 8)) & 1


def _kunci_publik_dari_seed(seed: bytes) -> bytes:
    hh = _h(seed)
    a = 2 ** 254 + sum(2 ** i * _bit(hh, i) for i in range(3, 254))
    return _encodepoint(_scalarmult(_B, a))


def _hint(m: bytes) -> int:
    return int.from_bytes(_h(m), "little")


def tanda_tangani(seed: bytes, pesan: bytes) -> bytes:
    """Tanda tangani pesan dengan seed kunci privat 32 byte."""
    if len(seed) != 32:
        raise ValueError("seed kunci privat harus 32 byte")
    hh = _h(seed)
    a = 2 ** 254 + sum(2 ** i * _bit(hh, i) for i in range(3, 254))
    pk = _encodepoint(_scalarmult(_B, a))
    r = _hint(hh[32:] + pesan)
    r_point = _encodepoint(_scalarmult(_B, r))
    s = (r + _hint(r_point + pk + pesan) * a) % _L
    return r_point + _encodeint(s)


def _decodeint(s: bytes) -> int:
    return int.from_bytes(s, "little")


def _decodepoint(s: bytes):
    y = _decodeint(s) & ((1 << 255) - 1)
    tanda = _bit(s, 255)
    x = _xrecover(y)
    if x & 1 != tanda:
        x = _Q - x
    if (-x * x + y * y - 1 - _D * x * x * y * y) % _Q != 0:
        raise ValueError("titik bukan di kurva Ed25519")
    return [x, y]


def verifikasi_tanda_tangan(pk: bytes, pesan: bytes, sig: bytes) -> bool:
    """Verifikasi tanda tangan Ed25519. False (bukan exception) bila gagal."""
    try:
        if len(sig) != 64 or len(pk) != 32:
            return False
        r_point = _decodepoint(sig[:32])
        a_point = _decodepoint(pk)
        s = _decodeint(sig[32:])
        if s >= _L:
            return False
        hh = _hint(sig[:32] + pk + pesan)
        return _scalarmult(_B, s) == _edwards(r_point,
                                              _scalarmult(a_point, hh))
    except (ValueError, IndexError):
        return False


# ---------------------------------------------------------------- format kode
ALFABET_B32 = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
_PETA_B32 = {c: i for i, c in enumerate(ALFABET_B32)}
TIER_BATAS = {"C": 1, "B": 5, "A": 10, "UNIVERSAL": 10}
HARGA = {"C": 600000, "B": 1000000, "A": 1500000}
# Nama TAMPILAN lisensi (vonis Patria 5 Des 2026): "Tier" tidak lagi
# dipakai di label yang dilihat user — Tier A/B/C tampil sebagai
# Lisensi Premium/Business/Basic; kode universal tampil sebagai
# Lisensi Premium (setara Tier A). Nilai INTERNAL tidak berubah:
# "A"/"B"/"C"/"UNIVERSAL", TIER_BATAS, dan format kode "CRM-<TIER>-..."
# tetap seperti semula.
NAMA_LISENSI = {"C": "Lisensi Basic", "B": "Lisensi Business",
                "A": "Lisensi Premium", "UNIVERSAL": "Lisensi Premium"}


def nama_lisensi(tier: str | None) -> str:
    """Nama tampilan satu tier (lihat NAMA_LISENSI)."""
    return NAMA_LISENSI.get(tier or "", "Lisensi")
# Rekening transfer fase 1 (vonis Patria 6 Des 2026, dari lampiran
# screenshot halaman aktivasi — BUKAN karangan).
REKENING_PEMBAYARAN = ("Bank BNI\na.n. Patria Anggie Wijaya\n"
                       "No. Rek: 2101900219")

# Kunci publik Ed25519 produksi (hex, 32 byte). Kunci PRIVAT tidak pernah
# ada di berkas ini / repo / paket — hanya di berkas mode 600 milik Patria.
KUNCI_PUBLIK_HEX = "fe03649a0434e715984e6ee5e8f509ec292f76a6d62ee53377b34e501003c057"


def _b32_encode(data: bytes) -> str:
    bits = 0
    nbits = 0
    keluar = []
    for byte in data:
        bits = (bits << 8) | byte
        nbits += 8
        while nbits >= 5:
            nbits -= 5
            keluar.append(ALFABET_B32[(bits >> nbits) & 31])
    if nbits:
        keluar.append(ALFABET_B32[(bits << (5 - nbits)) & 31])
    return "".join(keluar)


def _b32_decode(teks: str) -> bytes:
    bits = 0
    nbits = 0
    keluar = bytearray()
    for c in teks:
        if c not in _PETA_B32:
            raise ValueError(f"karakter base32 tidak dikenal: {c}")
        bits = (bits << 5) | _PETA_B32[c]
        nbits += 5
        if nbits >= 8:
            nbits -= 8
            keluar.append((bits >> nbits) & 0xFF)
    return bytes(keluar)


def _kode_dari_token(token: bytes, tier: str) -> str:
    mentah = _b32_encode(token)
    blok = [mentah[i:i + 4] for i in range(0, len(mentah), 4)]
    return "CRM-" + tier + "-" + "-".join(blok)


def _token_dari_kode(kode: str) -> tuple[str, bytes]:
    bersih = re.sub(r"[\s\-]", "", (kode or "").upper())
    m = re.fullmatch(r"CRM([ABCU])([A-Z2-9]+)", bersih)
    if not m:
        raise ValueError("format kode tidak dikenal (harapkan CRM-<TIER>-...)")
    tier = {"U": "UNIVERSAL"}.get(m.group(1), m.group(1))
    return tier, _b32_decode(m.group(2))


def buat_kode(seed_privat: bytes, tier: str, client_id: str,
             diterbitkan: date, kedaluwarsa: date | None) -> str:
    """Terbitkan kode lisensi (dipakai tool penerbit, bukan Studio).

    tier: A/B/C/UNIVERSAL. kedaluwarsa None = tanpa kedaluwarsa (hanya
    UNIVERSAL). client_id maks 64 karakter.
    """
    if tier not in TIER_BATAS:
        raise ValueError(f"tier tidak dikenal: {tier}")
    if tier == "UNIVERSAL" and kedaluwarsa is not None:
        raise ValueError("kode universal tidak memakai kedaluwarsa")
    if tier != "UNIVERSAL" and kedaluwarsa is None:
        raise ValueError("kode klien wajib punya kedaluwarsa")
    client = (client_id or "").strip().encode("utf-8")
    if not client or len(client) > 64:
        raise ValueError("client_id wajib 1-64 karakter")
    jam = lambda d: int(datetime(d.year, d.month, d.day, 23, 59, 59,
                                 tzinfo=WIB).timestamp())
    payload = (b"\x01" + tier.encode("ascii")[:1] +
               bytes([len(client)]) + client +
               int(datetime(diterbitkan.year, diterbitkan.month,
                            diterbitkan.day, tzinfo=WIB).timestamp()
                   ).to_bytes(4, "big") +
               (0 if kedaluwarsa is None else jam(kedaluwarsa)).to_bytes(4, "big") +
               secrets.token_bytes(16))
    pk = _kunci_publik_dari_seed(seed_privat)
    return _kode_dari_token(payload + tanda_tangani(seed_privat, payload),
                            {"UNIVERSAL": "U"}.get(tier, tier))


def urai_kode(kode: str) -> dict:
    """Urai kode tanpa verifikasi tanda tangan (untuk dukungan/debug)."""
    tier, token = _token_dari_kode(kode)
    if len(token) < 1 + 1 + 1 + 4 + 4 + 16 + 64:
        raise ValueError("kode terlalu pendek")
    payload, sig = token[:-64], token[-64:]
    if payload[0] != 1:
        raise ValueError("versi kode tidak dikenal")
    tier_payload = payload[1:2].decode("ascii")
    if {"U": "UNIVERSAL"}.get(tier_payload, tier_payload) != tier:
        raise ValueError("tier di kode tidak konsisten")
    n = payload[2]
    client = payload[3:3 + n].decode("utf-8")
    diterbitkan = datetime.fromtimestamp(
        int.from_bytes(payload[3 + n:7 + n], "big"), WIB).date()
    exp_ts = int.from_bytes(payload[7 + n:11 + n], "big")
    kedaluwarsa = (None if exp_ts == 0 else
                   datetime.fromtimestamp(exp_ts, WIB).date())
    nonce = payload[11 + n:27 + n]
    if len(token) != 27 + n + 64:
        raise ValueError("panjang kode tidak konsisten")
    return {"tier": tier, "client_id": client, "diterbitkan": diterbitkan,
            "kedaluwarsa": kedaluwarsa, "nonce": nonce.hex(),
            "payload": payload, "tanda_tangan": sig}


def kunci_publik() -> bytes:
    """Kunci publik aktif (hex dari env uji, atau yang tertanam)."""
    heks = os.environ.get("CRM_LICENCE_PUBKEY") or KUNCI_PUBLIK_HEX
    if not heks:
        raise ValueError("kunci publik lisensi belum dikonfigurasi")
    return bytes.fromhex(heks)


def verifikasi_kode(kode: str) -> tuple[bool, dict | str]:
    """Verifikasi kode: tanda tangan + blocklist (bukan kedaluwarsa).

    Return (True, payload) atau (False, alasan: 'format'/'palsu'/
    'dicabut'/'kunci'). Kedaluwarsa diperiksa status_lisensi().
    """
    try:
        info = urai_kode(kode)
    except ValueError:
        return False, "format"
    try:
        from lisensi_blocklist import NONCE_DICABUT
    except ImportError:
        NONCE_DICABUT = []
    if info["nonce"] in NONCE_DICABUT:
        return False, "dicabut"
    try:
        pk = kunci_publik()
    except ValueError:
        return False, "kunci"
    if not verifikasi_tanda_tangan(pk, info["payload"],
                                   info["tanda_tangan"]):
        return False, "palsu"
    return True, info


# ---------------------------------------------------------------- penyimpanan
def jalur_kode() -> Path:
    return Path(os.environ.get("CRM_LICENCE_FILE") or BASE / ".env.licence")


def simpan_kode(kode: str) -> dict:
    """Simpan kode sesudah validasi tanda tangan (mode 600).

    Kode kedaluwarsa BOLEH disimpan (dashboard tetap bisa dibaca) —
    yang ditolak hanya kode format salah / palsu / dicabut.
    Return status_lisensi() sesudah simpan.
    """
    ok, info = verifikasi_kode(kode)
    if not ok:
        raise ValueError(f"kode lisensi tidak bisa disimpan: {info}")
    jalur = jalur_kode()
    fd = os.open(jalur, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    try:
        os.write(fd, ("CRM_LICENCE_CODE=%s\n" %
                       "".join((kode or "").split())).encode())
    finally:
        os.close(fd)
    os.chmod(jalur, 0o600)
    return status_lisensi()


def baca_kode() -> str | None:
    """Baca kode dari berkas lisensi. Menerima dua bentuk: baris
    `CRM_LICENCE_CODE=<kode>` (ditulis simpan_kode) atau kode polos
    satu baris (berkas master / tempelan langsung)."""
    try:
        for baris in jalur_kode().read_text().splitlines():
            baris = baris.strip()
            if baris.startswith("CRM_LICENCE_CODE="):
                return baris.split("=", 1)[1].strip() or None
            if baris.startswith("CRM-"):
                return baris
    except (OSError, ValueError):
        return None
    return None


def owner_akun() -> str:
    return os.environ.get("CRM_OWNER_AKUN") or "patria"


def status_lisensi(akun_sesi: str | None = None,
                  hari_ini: date | None = None) -> dict:
    """Status lisensi saat ini.

    akun_sesi: nama akun BINDER yang login di Studio (owner bypass).
    Return: {aktif, tier, client_id, kedaluwarsa (date|None), sisa_hari
    (int|None), alasan, batas_akun, perlu_perpanjang}.
    batas_akun = jumlah akun operator MAKSIMUM PER CHANNEL (vonis 5 Des
    2026: C 1, B 5, A 10, UNIVERSAL setara A = 10 per channel).
    alasan: ok / owner / tidak-ada / format / palsu / dicabut /
    kedaluwarsa / kunci.
    """
    hari_ini = hari_ini or datetime.now(WIB).date()
    if akun_sesi and akun_sesi.strip().lower() == owner_akun().lower():
        return {"aktif": True, "tier": "UNIVERSAL", "client_id": akun_sesi,
                "kedaluwarsa": None, "sisa_hari": None, "alasan": "owner",
                "batas_akun": TIER_BATAS["UNIVERSAL"],
                "perlu_perpanjang": False}
    kode = baca_kode()
    if not kode:
        return {"aktif": False, "tier": None, "client_id": None,
                "kedaluwarsa": None, "sisa_hari": None, "alasan": "tidak-ada",
                "batas_akun": None, "perlu_perpanjang": False}
    ok, info = verifikasi_kode(kode)
    if not ok:
        return {"aktif": False, "tier": None, "client_id": None,
                "kedaluwarsa": None, "sisa_hari": None, "alasan": info,
                "batas_akun": None, "perlu_perpanjang": False}
    exp = info["kedaluwarsa"]
    sisa = None if exp is None else (exp - hari_ini).days
    if exp is not None and sisa < 0:
        return {"aktif": False, "tier": info["tier"],
                "client_id": info["client_id"], "kedaluwarsa": exp,
                "sisa_hari": sisa, "alasan": "kedaluwarsa",
                "batas_akun": TIER_BATAS[info["tier"]],
                "perlu_perpanjang": True}
    return {"aktif": True, "tier": info["tier"],
            "client_id": info["client_id"], "kedaluwarsa": exp,
            "sisa_hari": sisa, "alasan": "ok",
            "batas_akun": TIER_BATAS[info["tier"]],
            "perlu_perpanjang": bool(sisa is not None and sisa <= 30)}


def halaman_aktivasi_perlu(status: dict | None = None) -> bool:
    """True bila Studio harus menampilkan layar aktivasi (bukan dashboard).

    Tanpa kode / palsu / dicabut -> aktivasi. Kedaluwarsa -> dashboard
    tetap bisa dibaca (hanya tool yang diblokir).
    """
    st = status if status is not None else status_lisensi()
    return (not st["aktif"]) and st["alasan"] in ("tidak-ada", "format",
                                                 "palsu", "dicabut", "kunci")


def dashboard_boleh_dibaca(status: dict | None = None) -> bool:
    """Dashboard tetap bisa dibaca bila ada kode (termasuk kedaluwarsa)
    atau owner — hanya tanpa kode/palsu/dicabut yang wajib aktivasi."""
    return not halaman_aktivasi_perlu(status)


def pasang_lisensi_uji(tier: str = "B", hari: int = 365) -> dict:
    """Pasang lisensi SEMENTARA untuk uji (kunci throwaway).

    Mengeset env CRM_LICENCE_FILE + CRM_LICENCE_PUBKEY proses ini.
    HANYA untuk uji — jangan dipakai di instalasi nyata.
    Tier UNIVERSAL tidak memakai kedaluwarsa (seperti kode universal
    produksi) — parameter `hari` diabaikan untuk tier itu.
    Return {"kode", "tier", "client_id", "berkas"}.
    """
    seed = secrets.token_bytes(32)
    pk = _kunci_publik_dari_seed(seed)
    hari_ini = datetime.now(WIB).date()
    kedaluwarsa = (None if tier == "UNIVERSAL" else
                   (hari_ini + timedelta(days=hari) if hari >= 0 else
                    hari_ini - timedelta(days=1)))
    kode = buat_kode(seed, tier, "uji-lisensi", hari_ini, kedaluwarsa)
    fd, jalur = tempfile.mkstemp(prefix="lisensi-uji-", suffix=".env")
    try:
        os.write(fd, ("CRM_LICENCE_CODE=%s\n" % kode).encode())
    finally:
        os.close(fd)
    os.chmod(jalur, 0o600)
    os.environ["CRM_LICENCE_FILE"] = jalur
    os.environ["CRM_LICENCE_PUBKEY"] = pk.hex()
    return {"kode": kode, "tier": tier, "client_id": "uji-lisensi",
            "berkas": jalur}
