#!/usr/bin/env python3
"""Wizard penyiapan Telegram (R40, vonis Patria 6 Des 2026 ~00:56 WIB):
sambungkan akun Telegram operator lewat sesi Telethon (MTProto) supaya
grup Telegram bisa di-scrape — tanpa user awam berpindah-pindah aplikasi.

Alur 5 langkah (halaman /telegram-wizard di Studio):
  1. Kredensial aplikasi — R43: bila api_id + api_hash SUDAH diisi
     sekali oleh operator (code/.env.telegram), pengguna langsung
     memindai KODE QR dengan aplikasi Telegram (login QR Telethon) —
     tanpa membuka my.telegram.org dan tanpa mengetik apa pun. Bila
     belum tersimpan, langkah 1 tetap meminta tempelan dari
     my.telegram.org/apps (sekali saja, oleh operator).
  2. Nomor telepon akun Telegram operator — sistem lalu meminta kode
     login via Telethon (send_code_request). Kode dikirim Telegram ke
     aplikasi Telegram (bukan SMS). [Cara manual — fallback bila QR
     tidak dipakai.]
  3. Kode login — dibaca Patria dari aplikasi Telegram, dimasukkan ke
     field wizard. Kode sekali pakai, TIDAK disimpan di mana pun.
     Kirim ulang maks 1x per langkah; FloodWait menampilkan waktu tunggu
     dan berhenti (tidak menghantam).
  4. Password verifikasi 2 langkah — hanya bila akun mengaktifkannya;
     bila tidak aktif, langkah ini dilewati otomatis. TIDAK disimpan.
  5. Selesai — sesi Telethon tersimpan (StringSession di
     code/.telegram.session-string mode 600), terverifikasi getMe.

Login QR (R43, vonis Patria 7 Des 2026 ~10:01 WIB): `mulai_login_qr`
membuat QR di utas latar (qr.wait() HARUS jalan sebelum QR dipindai —
dok Telethon) dan menyimpannya di state wizard; gambar QR disajikan
`/api/telegram-wizard/qr.png`. Bila scan berhasil, sesi tersimpan sama
seperti jalur kode. Jalur kode manual tetap dipertahankan sebagai
fallback (langkah 2–4).

Dua perpindahan aplikasi TIDAK BISA dihilangkan untuk jalur kode
(dicatat jujur di wizard + status.md): (a) login my.telegram.org
memakai akun Patria sendiri — kini hanya SEKALI oleh operator untuk
mengisi kredensial aplikasi; (b) membaca kode login di aplikasi
Telegram. Jalur QR menghilangkan keduanya untuk pengguna akhir:
cukup pindai QR. Yang diotomasi: semua sesudahnya (kirim kode,
verifikasi, simpan sesi, daftar grup, scrape).

Keamanan: password Telegram / password 2FA / kode login TIDAK PERNAH
diminta lewat chat — hanya lewat field wizard; nilainya tidak dicatat
di log dan tidak dikirim ke mana pun kecuali ke Telegram sendiri lewat
Telethon. phone_code_hash (bukan rahasia login — hanya berlaku bersama
kode yang dimasukkan user) disimpan di state wizard mode 600 supaya
langkah 2 -> 3 bisa jalan lintas request HTTP.

State wizard: code/data/telegram-wizard.json mode 600
  {langkah, nomor, phone_code_hash, kirim_ulang, butuh_2fa, terhubung,
   akun {id, nama, username, telepon}, galat, tunggu_sampai, diperbarui}
Jalur ketiganya bisa dialihkan env (dipakai uji):
  CRM_TELEGRAM_ENV, CRM_TELEGRAM_SESSION, CRM_TELEGRAM_WIZARD_STATE.

Telethon diimpor malas di _client_cls() supaya modul ini tetap bisa
diimpor bila Telethon belum terpasang (wizard menampilkan galat yang
jelas, bukan crash). CLIENT_CLS bisa diganti uji dengan klien palsu.
"""
import json
import os
import re
import threading
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

WIB = ZoneInfo("Asia/Jakarta")
BASE = Path(__file__).resolve().parent

MY_TELEGRAM_APPS_URL = "https://my.telegram.org/apps"

# Klien Telethon (sync) — diganti uji dengan kelas palsu.
CLIENT_CLS = None


def _jalur_env(nama_env: str, default: Path) -> Path:
    return Path(os.environ.get(nama_env) or default)


def _env_path() -> Path:
    return _jalur_env("CRM_TELEGRAM_ENV", BASE / ".env.telegram")


def _sesi_path() -> Path:
    return _jalur_env("CRM_TELEGRAM_SESSION",
                      BASE / ".telegram.session-string")


def _state_path() -> Path:
    return _jalur_env("CRM_TELEGRAM_WIZARD_STATE",
                      BASE / "data" / "telegram-wizard.json")


def _baca_state() -> dict:
    baku = {"langkah": 1, "nomor": "", "phone_code_hash": "",
            "kirim_ulang": 0, "butuh_2fa": False, "terhubung": False,
            "akun": None, "galat": "", "tunggu_sampai": None,
            "diperbarui": None,
            # R43: login QR — cara "qr" (pindai) atau "kode" (manual).
            "cara": "kode", "qr_url": "", "qr_mulai": None,
            "qr_kedaluwarsa": None, "qr_aktif": False, "qr_galat": ""}
    try:
        data = json.loads(_state_path().read_text(encoding="utf-8"))
        if isinstance(data, dict):
            baku.update(data)
    except Exception:
        pass
    return baku


def _simpan_state(data: dict) -> None:
    data = dict(data)
    data["diperbarui"] = datetime.now(WIB).isoformat()
    jalan = _state_path()
    jalan.parent.mkdir(parents=True, exist_ok=True)
    tmp = jalan.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2),
                   encoding="utf-8")
    os.replace(tmp, jalan)
    try:
        jalan.chmod(0o600)
    except OSError:
        pass


def _tulis_rahasia(jalan: Path, isi: str) -> None:
    """Tulis berkas rahasia mode 600 (tulis atomik)."""
    jalan.parent.mkdir(parents=True, exist_ok=True)
    tmp = jalan.with_suffix(".tmp")
    tmp.write_text(isi, encoding="utf-8")
    os.replace(tmp, jalan)
    try:
        jalan.chmod(0o600)
    except OSError:
        pass


def _baca_kunci_env(kunci: str) -> str | None:
    try:
        for baris in _env_path().read_text().splitlines():
            if baris.startswith(kunci + "="):
                nilai = baris.split("=", 1)[1].strip()
                return nilai or None
    except OSError:
        pass
    return None


def baca_kredensial() -> tuple[int | None, str | None]:
    """(api_id, api_hash) dari code/.env.telegram; (None, None) bila kosong."""
    api_id = _baca_kunci_env("API_ID")
    api_hash = _baca_kunci_env("API_HASH")
    try:
        api_id_n = int(api_id) if api_id else None
    except ValueError:
        api_id_n = None
    return api_id_n, api_hash


def kredensial_tersimpan() -> bool:
    api_id, api_hash = baca_kredensial()
    return bool(api_id and api_hash)


def simpan_kredensial(api_id: str, api_hash: str) -> tuple[bool, str]:
    """Simpan api_id + api_hash (validasi format; TIDAK PERNAH
    menampilkan nilainya kembali). Return (ok, pesan manusia)."""
    api_id = (api_id or "").strip()
    api_hash = (api_hash or "").strip()
    if not api_id.isdigit() or not 4 <= len(api_id) <= 10:
        return False, ("api_id tidak valid — api_id adalah angka dari "
                       "my.telegram.org (langkah 1).")
    if not re.fullmatch(r"[0-9a-fA-F]{32}", api_hash or ""):
        return False, ("api_hash tidak valid — api_hash adalah 32 karakter "
                       "hex dari my.telegram.org (langkah 1).")
    _tulis_rahasia(_env_path(), f"API_ID={api_id}\nAPI_HASH={api_hash}\n")
    st = _baca_state()
    st["langkah"] = 2
    st["galat"] = ""
    st["butuh_2fa"] = False
    _simpan_state(st)
    return True, "api_id + api_hash tersimpan. Lanjut ke nomor telepon."


def _normalisasi_nomor(nomor: str) -> str | None:
    """Nomor -> format internasional +62... ; None bila tidak valid."""
    digit = re.sub(r"\D", "", nomor or "")
    if digit.startswith("0"):
        digit = "62" + digit[1:]
    if not re.fullmatch(r"62\d{8,13}", digit or ""):
        return None
    return "+" + digit


def _client_cls():
    """Kelas klien Telethon sync (lazy import; bisa diganti uji)."""
    if CLIENT_CLS is not None:
        return CLIENT_CLS
    try:
        from telethon.sync import TelegramClient
    except Exception as e:  # noqa: BLE001
        raise SystemExit(f"Telethon belum terpasang: {e}")
    return TelegramClient


def _buat_client():
    """Klien Telethon dari kredensial + string sesi tersimpan (boleh kosong
    untuk login pertama)."""
    api_id, api_hash = baca_kredensial()
    if not api_id or not api_hash:
        raise SystemExit("api_id + api_hash belum disimpan — isi langkah 1 "
                         "wizard Telegram dulu.")
    from telethon.sessions import StringSession
    try:
        sesi_str = _sesi_path().read_text(encoding="utf-8").strip()
    except OSError:
        sesi_str = ""
    cls = _client_cls()
    return cls(StringSession(sesi_str), api_id, api_hash, timeout=30)


def _simpan_string_sesi(klien) -> None:
    """Simpan StringSession sesudah sign-in berhasil (mode 600)."""
    try:
        sesi_str = klien.session.save()
    except Exception:
        return
    if sesi_str:
        _tulis_rahasia(_sesi_path(), sesi_str)


def _galat_manusia(e: Exception) -> tuple[str, int | None]:
    """Galat Telethon -> (pesan bahasa biasa, detik FloodWait|None)."""
    nama = type(e).__name__
    try:
        from telethon.errors import FloodWaitError
        if isinstance(e, FloodWaitError):
            detik = int(getattr(e, "seconds", 0) or 0)
            menit = max(1, (detik + 59) // 60)
            return (f"Telegram meminta jeda — coba lagi dalam sekitar "
                    f"{menit} menit. Jangan kirim ulang dulu.", detik)
    except Exception:
        pass
    pesan = {
        "ApiIdInvalidError":
            "api_id atau api_hash salah — periksa lagi tempelan dari "
            "my.telegram.org (langkah 1).",
        "PhoneNumberInvalidError":
            "Nomor tidak dikenal Telegram — periksa format internasionalnya "
            "(+62...).",
        "PhoneNumberUnoccupiedError":
            "Nomor ini belum terdaftar di Telegram.",
        "PhoneNumberBannedError":
            "Nomor ini diblokir Telegram.",
        "PhoneCodeInvalidError":
            "Kode salah — periksa lagi kode dari aplikasi Telegram.",
        "PhoneCodeExpiredError":
            "Kode kedaluwarsa — minta kode baru dari langkah 2.",
        "PasswordHashInvalidError":
            "Password verifikasi 2 langkah salah — coba lagi.",
        "AuthRestartError":
            "Sesi login perlu diulang dari langkah 2 — kirim kode baru.",
        "SessionRevokedError":
            "Sesi Telegram dicabut — ulangi wizard dari langkah 1.",
    }
    if nama in pesan:
        return pesan[nama], None
    if "timeout" in nama.lower() or "connection" in nama.lower():
        return ("Tidak bisa menghubungi Telegram — periksa koneksi lalu "
                "coba lagi.", None)
    return (f"Telegram menjawab galat ({nama}) — coba lagi, dan bila "
            f"berulang, mulai ulang wizard dari langkah 1.", None)


def _akun_dari_user(user) -> dict:
    nama = " ".join(p for p in [getattr(user, "first_name", "") or "",
                                getattr(user, "last_name", "") or ""]
                    if p).strip()
    return {"id": getattr(user, "id", None), "nama": nama or "Tanpa nama",
            "username": getattr(user, "username", None),
            "telepon": getattr(user, "phone", None)}


def _tandai_terhubung(st: dict, klien) -> tuple[bool, str]:
    """Sesudah sign-in berhasil: ambil profil + simpan sesi + langkah 5."""
    try:
        saya = klien.get_me()
    except Exception as e:  # noqa: BLE001
        return False, f"Tidak bisa membaca profil: {e}"
    _simpan_string_sesi(klien)
    st["terhubung"] = True
    st["akun"] = _akun_dari_user(saya)
    st["langkah"] = 5
    st["butuh_2fa"] = False
    st["phone_code_hash"] = ""
    st["galat"] = ""
    st["tunggu_sampai"] = None
    st["qr_aktif"] = False
    _simpan_state(st)
    return True, (f"Terhubung sebagai {st['akun']['nama']}"
                  + (f" (@{st['akun']['username']})"
                     if st["akun"].get("username") else "") + ".")


# ---------------- login QR (R43) ----------------
# Telethon: qr.wait() HARUS sudah berjalan sebelum QR dipindai, dan
# klien wajib dibuat + dipakai di utas yang sama (loop asyncio per
# utas). Karena itu _utas_qr membuat klien sendiri, membuat QR, lalu
# menunggu scan — request HTTP hanya menunggu URL QR siap (event).
_QR_LOCK = threading.Lock()
_QR_REG = {"generasi": 0, "berjalan": False, "selesai": False,
           "galat": "", "siap": threading.Event()}


def _utas_qr(generasi: int) -> None:
    """Utas login QR: buat klien + QR, lalu tunggu scan sampai selesai
    atau token kedaluwarsa. Hanya generasi terbaru yang boleh menandai
    terhubung (QR lama yang kedaluwarsa jadi no-op)."""
    klien = None
    try:
        klien = _buat_client()
        klien.connect()
        qr = klien.qr_login()
        url = qr.url
        try:
            kedaluwarsa = qr.expires.isoformat()
        except Exception:
            kedaluwarsa = (datetime.now(WIB)
                           + timedelta(minutes=15)).isoformat()
        with _QR_LOCK:
            if _QR_REG["generasi"] != generasi:
                return
            _QR_REG["berjalan"] = True
        st = _baca_state()
        st.update({"cara": "qr", "qr_url": url,
                   "qr_mulai": datetime.now(WIB).isoformat(),
                   "qr_kedaluwarsa": kedaluwarsa,
                   "qr_aktif": True, "qr_galat": "", "langkah": 1})
        _simpan_state(st)
        _QR_REG["siap"].set()
        # wait() HARUS jalan sebelum QR dipindai (dok Telethon).
        qr.wait()
        with _QR_LOCK:
            if _QR_REG["generasi"] != generasi:
                return
            _QR_REG.update({"berjalan": False, "selesai": True})
        st = _baca_state()
        _tandai_terhubung(st, klien)
    except SystemExit as e:
        with _QR_LOCK:
            if _QR_REG["generasi"] == generasi:
                _QR_REG.update({"berjalan": False, "galat": str(e)})
        st = _baca_state()
        if st.get("cara") == "qr":
            st["qr_aktif"] = False
            st["qr_galat"] = str(e)
            _simpan_state(st)
        _QR_REG["siap"].set()
    except Exception as e:  # noqa: BLE001
        pesan, _detik = _galat_manusia(e)
        with _QR_LOCK:
            if _QR_REG["generasi"] == generasi:
                _QR_REG.update({"berjalan": False, "galat": pesan})
        st = _baca_state()
        if st.get("cara") == "qr":
            st["qr_aktif"] = False
            st["qr_galat"] = pesan
            _simpan_state(st)
        _QR_REG["siap"].set()
    finally:
        if klien is not None:
            try:
                klien.disconnect()
            except Exception:
                pass


def mulai_login_qr() -> tuple[bool, str]:
    """Mulai login QR: kembalikan (True, pesan) sesudah URL QR siap
    ditampilkan; utas latar terus menunggu scan. Butuh kredensial
    aplikasi (api_id + api_hash) yang SUDAH tersimpan di .env.telegram
    — diisi sekali oleh operator; pengguna TIDAK diminta membukanya."""
    if not kredensial_tersimpan():
        return False, ("Kredensial aplikasi Telegram belum diisi operator "
                       "(api_id + api_hash di code/.env.telegram) — login "
                       "QR belum bisa dipakai.")
    with _QR_LOCK:
        _QR_REG["generasi"] += 1
        _QR_REG.update({"berjalan": True, "selesai": False, "galat": "",
                        "siap": threading.Event()})
        generasi = _QR_REG["generasi"]
    utas = threading.Thread(target=_utas_qr, args=(generasi,), daemon=True)
    utas.start()
    if not _QR_REG["siap"].wait(timeout=30):
        return False, ("Tidak bisa menghubungi Telegram untuk membuat "
                       "kode QR — periksa koneksi lalu coba lagi.")
    st = _baca_state()
    if not st.get("qr_url"):
        return False, (st.get("qr_galat") or _QR_REG.get("galat")
                       or "Gagal membuat kode QR — coba lagi.")
    return True, ("Pindai kode QR di bawah dengan aplikasi Telegram di HP "
                  "kamu — tidak perlu mengetik apa pun.")


def buat_qr_baru() -> tuple[bool, str]:
    """Buat QR baru (QR lama kedaluwarsa / gagal). Generasi lama jadi
    no-op bila akhirnya selesai."""
    with _QR_LOCK:
        _QR_REG["generasi"] += 1
        _QR_REG.update({"berjalan": False, "selesai": False, "galat": ""})
    st = _baca_state()
    st["qr_aktif"] = False
    st["qr_url"] = ""
    st["qr_galat"] = ""
    _simpan_state(st)
    return mulai_login_qr()


def status_qr() -> dict:
    """Status login QR untuk halaman wizard (tanpa nilai rahasia)."""
    st = _baca_state()
    sisa = 0
    if st.get("qr_kedaluwarsa"):
        try:
            sampai = datetime.fromisoformat(st["qr_kedaluwarsa"])
            sisa = max(0, int((sampai - datetime.now(WIB)).total_seconds()))
        except Exception:
            sisa = 0
    with _QR_LOCK:
        reg = dict(_QR_REG)
    return {"aktif": bool(st.get("qr_aktif")) and not st.get("terhubung"),
            "url_ada": bool(st.get("qr_url")),
            "sisa_detik": sisa,
            "terhubung": bool(st.get("terhubung")),
            "galat": st.get("qr_galat") or reg.get("galat") or "",
            "berjalan": bool(reg.get("berjalan"))}


def periksa_qr() -> tuple[bool, str]:
    """Tombol 'Saya sudah scan — periksa': terhubung / galat / belum."""
    st = _baca_state()
    if st.get("terhubung"):
        return True, "Telegram sudah terhubung."
    if st.get("qr_galat"):
        return False, st["qr_galat"]
    return False, ("Belum discan — pindai kode QR dengan aplikasi "
                   "Telegram, lalu tekan tombol ini lagi.")


def qr_png_bytes() -> bytes:
    """Gambar QR PNG dari URL login tersimpan. SystemExit bila belum
    ada QR / pustaka qrcode belum terpasang."""
    st = _baca_state()
    url = st.get("qr_url") or ""
    if not url:
        raise SystemExit("Belum ada kode QR — mulai login QR dulu.")
    try:
        import io
        import qrcode
    except Exception as e:  # noqa: BLE001
        raise SystemExit(f"Pustaka qrcode belum terpasang: {e}")
    buf = io.BytesIO()
    qrcode.make(url).save(buf, format="PNG")
    return buf.getvalue()


def kirim_kode(nomor: str) -> tuple[bool, str]:
    """Langkah 2 -> 3: minta kode login ke nomor itu (Telethon send_code).
    Return (ok, pesan manusia)."""
    telepon = _normalisasi_nomor(nomor)
    if not telepon:
        st = _baca_state()
        st["galat"] = ("Nomor tidak valid — pakai format internasional, "
                       "mis. +6285743232808.")
        _simpan_state(st)
        return False, st["galat"]
    st = _baca_state()
    st["nomor"] = telepon
    st["galat"] = ""
    klien = None
    try:
        klien = _buat_client()
        klien.connect()
        terkirim = klien.send_code_request(telepon)
        st["phone_code_hash"] = getattr(terkirim, "phone_code_hash", "") or ""
        st["langkah"] = 3
        st["kirim_ulang"] = 0
        st["tunggu_sampai"] = None
        _simpan_state(st)
        return True, ("Kode login dikirim ke aplikasi Telegram di nomor "
                      f"{telepon} — buka aplikasi Telegram dan baca kodenya.")
    except SystemExit as e:
        st["galat"] = str(e)
        _simpan_state(st)
        return False, st["galat"]
    except Exception as e:  # noqa: BLE001
        pesan, detik = _galat_manusia(e)
        if detik:
            st["tunggu_sampai"] = (
                datetime.now(WIB) + timedelta(seconds=detik)).isoformat()
        st["galat"] = pesan
        _simpan_state(st)
        return False, pesan
    finally:
        if klien is not None:
            try:
                klien.disconnect()
            except Exception:
                pass


def kirim_ulang_kode() -> tuple[bool, str]:
    """Kirim ulang kode — maks 1x per langkah 3 (tugas R40)."""
    st = _baca_state()
    if int(st.get("kirim_ulang") or 0) >= 1:
        st["galat"] = ("Kode sudah dikirim ulang 1x — tunggu kode itu, "
                       "atau ganti nomor dari langkah 2.")
        _simpan_state(st)
        return False, st["galat"]
    if not st.get("nomor") or not st.get("phone_code_hash"):
        st["galat"] = "Belum ada kode yang dikirim — isi nomor dulu (langkah 2)."
        _simpan_state(st)
        return False, st["galat"]
    klien = None
    try:
        klien = _buat_client()
        klien.connect()
        terkirim = klien.send_code_request(st["nomor"])
        st["phone_code_hash"] = getattr(terkirim, "phone_code_hash", "") or ""
        st["kirim_ulang"] = int(st.get("kirim_ulang") or 0) + 1
        st["galat"] = ""
        _simpan_state(st)
        return True, "Kode baru dikirim ke aplikasi Telegram."
    except SystemExit as e:
        st["galat"] = str(e)
        _simpan_state(st)
        return False, st["galat"]
    except Exception as e:  # noqa: BLE001
        pesan, detik = _galat_manusia(e)
        if detik:
            st["tunggu_sampai"] = (
                datetime.now(WIB) + timedelta(seconds=detik)).isoformat()
        st["galat"] = pesan
        _simpan_state(st)
        return False, pesan
    finally:
        if klien is not None:
            try:
                klien.disconnect()
            except Exception:
                pass


def verifikasi_kode(kode: str) -> tuple[bool, str]:
    """Langkah 3: sign-in dengan kode sekali pakai (TIDAK disimpan).
    Return (ok, pesan). Bila akun memakai 2FA -> (False, pesan 2FA)
    dengan langkah=4 (bukan kegagalan)."""
    kode = re.sub(r"\D", "", kode or "")
    st = _baca_state()
    if not kode:
        st["galat"] = "Kode kosong — masukkan kode dari aplikasi Telegram."
        _simpan_state(st)
        return False, st["galat"]
    if not st.get("nomor") or not st.get("phone_code_hash"):
        st["galat"] = "Belum ada kode yang dikirim — isi nomor dulu (langkah 2)."
        _simpan_state(st)
        return False, st["galat"]
    klien = None
    try:
        klien = _buat_client()
        klien.connect()
        klien.sign_in(st["nomor"], kode,
                      phone_code_hash=st["phone_code_hash"])
        return _tandai_terhubung(st, klien)
    except SystemExit as e:
        st["galat"] = str(e)
        _simpan_state(st)
        return False, st["galat"]
    except Exception as e:  # noqa: BLE001
        if type(e).__name__ == "SessionPasswordNeededError":
            st["butuh_2fa"] = True
            st["langkah"] = 4
            st["galat"] = ""
            _simpan_state(st)
            return False, ("Akun ini memakai verifikasi 2 langkah — "
                           "masukkan password 2 langkah Telegram kamu.")
        pesan, detik = _galat_manusia(e)
        if type(e).__name__ == "PhoneCodeExpiredError":
            st["langkah"] = 2
            st["phone_code_hash"] = ""
        if detik:
            st["tunggu_sampai"] = (
                datetime.now(WIB) + timedelta(seconds=detik)).isoformat()
        st["galat"] = pesan
        _simpan_state(st)
        return False, pesan
    finally:
        if klien is not None:
            try:
                klien.disconnect()
            except Exception:
                pass


def verifikasi_2fa(password: str) -> tuple[bool, str]:
    """Langkah 4: password verifikasi 2 langkah (TIDAK disimpan)."""
    st = _baca_state()
    if not (password or "").strip():
        st["galat"] = "Password kosong — masukkan password 2 langkah Telegram kamu."
        _simpan_state(st)
        return False, st["galat"]
    if not st.get("nomor"):
        st["galat"] = "Sesi login belum dimulai — isi nomor dulu (langkah 2)."
        _simpan_state(st)
        return False, st["galat"]
    klien = None
    try:
        klien = _buat_client()
        klien.connect()
        klien.sign_in(password=password)
        return _tandai_terhubung(st, klien)
    except SystemExit as e:
        st["galat"] = str(e)
        _simpan_state(st)
        return False, st["galat"]
    except Exception as e:  # noqa: BLE001
        pesan, detik = _galat_manusia(e)
        if detik:
            st["tunggu_sampai"] = (
                datetime.now(WIB) + timedelta(seconds=detik)).isoformat()
        st["galat"] = pesan
        _simpan_state(st)
        return False, pesan
    finally:
        if klien is not None:
            try:
                klien.disconnect()
            except Exception:
                pass


def status_wizard() -> dict:
    """Tampilan publik state wizard — TANPA nilai rahasia (tanpa api_hash,
    tanpa phone_code_hash, tanpa kode)."""
    st = _baca_state()
    tunggu_detik = 0
    if st.get("tunggu_sampai"):
        try:
            sampai = datetime.fromisoformat(st["tunggu_sampai"])
            tunggu_detik = max(
                0, int((sampai - datetime.now(WIB)).total_seconds()))
        except Exception:
            tunggu_detik = 0
    return {"langkah": int(st.get("langkah") or 1),
            "kredensial_tersimpan": kredensial_tersimpan(),
            "nomor": st.get("nomor") or "",
            "butuh_2fa": bool(st.get("butuh_2fa")),
            "terhubung": bool(st.get("terhubung")),
            "akun": st.get("akun"),
            "galat": st.get("galat") or "",
            "kirim_ulang": int(st.get("kirim_ulang") or 0),
            "bisa_kirim_ulang": (int(st.get("kirim_ulang") or 0) < 1
                                 and tunggu_detik == 0),
            "tunggu_detik": tunggu_detik,
            # R43: login QR.
            "cara": st.get("cara") or "kode",
            "qr": status_qr()}


def status_koneksi() -> dict:
    """Cek live: sesi tersimpan masih sah? Return {terhubung, akun, alasan}."""
    if not _sesi_path().exists():
        return {"terhubung": False, "akun": None,
                "alasan": "belum ada sesi — buka wizard Telegram."}
    klien = None
    try:
        klien = _buat_client()
        klien.connect()
        if not klien.is_user_authorized():
            return {"terhubung": False, "akun": None,
                    "alasan": "sesi tidak sah — ulangi wizard Telegram."}
        return {"terhubung": True, "akun": _akun_dari_user(klien.get_me()),
                "alasan": ""}
    except SystemExit as e:
        return {"terhubung": False, "akun": None, "alasan": str(e)}
    except Exception as e:  # noqa: BLE001
        pesan, _ = _galat_manusia(e)
        return {"terhubung": False, "akun": None, "alasan": pesan}
    finally:
        if klien is not None:
            try:
                klien.disconnect()
            except Exception:
                pass


def reset_wizard() -> None:
    """Mulai ulang wizard dari langkah 1 — kredensial + sesi (bila ada)
    TIDAK dihapus; langkah/kode/hash direset."""
    st = _baca_state()
    st["langkah"] = 1 if not st.get("terhubung") else 5
    st["phone_code_hash"] = ""
    st["kirim_ulang"] = 0
    st["butuh_2fa"] = False
    st["galat"] = ""
    st["tunggu_sampai"] = None
    st["cara"] = "kode"
    st["qr_url"] = ""
    st["qr_aktif"] = False
    st["qr_galat"] = ""
    _simpan_state(st)


def putuskan_sesi() -> None:
    """Putuskan sesi Telethon: hapus string sesi + reset wizard ke langkah 1
    (kredensial api_id/api_hash tetap tersimpan)."""
    try:
        _sesi_path().unlink(missing_ok=True)
    except OSError:
        pass
    st = _baca_state()
    st["langkah"] = 1
    st["nomor"] = st.get("nomor") or ""
    st["phone_code_hash"] = ""
    st["kirim_ulang"] = 0
    st["butuh_2fa"] = False
    st["terhubung"] = False
    st["akun"] = None
    st["galat"] = ""
    st["tunggu_sampai"] = None
    st["cara"] = "kode"
    st["qr_url"] = ""
    st["qr_aktif"] = False
    st["qr_galat"] = ""
    _simpan_state(st)
