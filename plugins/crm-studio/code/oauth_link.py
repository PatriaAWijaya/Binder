#!/usr/bin/env python3
"""Penautan akun 1 klik / QR (R43, vonis Patria 7 Des 2026 ~10:01 WIB):
OAuth untuk Meta (Messenger + DM Instagram), Threads, LinkedIn, TikTok.

Stdlib saja. Semua rahasia server-side (client_secret, token) — TIDAK
PERNAH tampil di UI/chat/log/URL. Token + profil akun tersimpan di
`data/oauth_akun.json` mode 600; state anti-CSRF di
`data/oauth-state.json` mode 600 (kedaluwarsa 10 menit, sekali pakai).

Per provider (riset 7 Des 2026 — lihat rule.md R43):
- Meta: Facebook Login (Graph v21.0 — sama dengan MESSENGER_API yang
  sudah dipakai `channels.py`). Alur: code -> short user token ->
  fb_exchange_token -> long-lived user token (60 hari) -> /me/accounts
  -> Page token (tanpa kedaluwarsa, disimpan ke `.env.messenger`
  sebagai MESSENGER_PAGE_TOKEN supaya jalur kirim Messenger yang sudah
  ada langsung jalan) + IG Business account via
  /{page-id}?fields=instagram_business_account. Scope:
  pages_show_list, pages_read_engagement, pages_messaging,
  instagram_basic, instagram_manage_messages, pages_manage_metadata.
  App ID CRM Studio 1162267046380955; app secret dibaca dari
  `.env.messenger` (MESSENGER_APP_SECRET) — TIDAK diduplikasi ke mana
  pun. BATAS JUJUR: sebelum aplikasi Meta lolos App Review +
  Business Verification, OAuth ini hanya berfungsi untuk akun
  pemilik/developer/tester aplikasi — bukan untuk semua klien.
- Threads: authorize threads.net/oauth/authorize; tukar code di
  graph.threads.net (short 1 jam -> long 60 hari, refresh berkala).
  Scope: threads_basic, threads_content_publish, threads_read_replies,
  threads_manage_replies, threads_manage_insights. TIDAK ADA endpoint
  DM di Threads API resmi — penautan ini untuk identitas + posting /
  balasan / insight saja; DM tetap tidak dibangun.
- LinkedIn: Sign in with LinkedIn (OIDC). Scope: openid, profile,
  email. Identitas saja — Messages API resmi hanya untuk approved
  partner dan melarang kirim otomatis/terjadwal; kirim DM tetap manual.
- TikTok: Login Kit. Scope: user.info.basic. Identitas saja — tidak
  ada endpoint DM di Login Kit; Business Messaging API adalah jalur
  kemitraan terpisah. Redirect URI Web TikTok WAJIB https — instalasi
  localhost (http) tidak bisa dipakai untuk TikTok Web; atur
  OAUTH_REDIRECT_BASE ke callback HTTPS publik bila ada.

Kredensial developer per provider dibaca dari berkas mode 600
(`code/.env.threads`, `.env.linkedin`, `.env.tiktok`); Meta memakai
`.env.messenger` yang sudah ada. Bila berkas belum ada, penautan
menampilkan catatan setup (operator mengisi sekali via Secure Vault) —
tombol tidak pura-pura berfungsi. JANGAN membuat akun developer atas
nama Patria dan JANGAN meminta secret di chat.

Redirect URI: {OAUTH_REDIRECT_BASE}/api/oauth/{provider}/callback
(env OAUTH_REDIRECT_BASE, baku http://127.0.0.1:3300). URI ini WAJIB
didaftarkan persis di pengaturan aplikasi provider — bila belum
terdaftar, provider menolak authorize/callback dan halaman menampilkan
galatnya apa adanya.

HTTP bisa diganti uji: HTTP_GET_JSON / HTTP_POST_FORM (module-global).
"""
import json
import os
import re
import secrets
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

WIB = ZoneInfo("Asia/Jakarta")
BASE = Path(__file__).resolve().parent

META_APP_ID = "1162267046380955"
META_API_VERSION = "v21.0"
GRAPH_META = f"https://graph.facebook.com/{META_API_VERSION}"
FACEBOOK_OAUTH = f"https://www.facebook.com/{META_API_VERSION}/dialog/oauth"

PROVIDER = ("meta", "threads", "linkedin", "tiktok")
CHANNEL_DARI_PROVIDER = {"meta": "messenger", "threads": "threads",
                         "linkedin": "linkedin", "tiktok": "tiktok"}
LABEL_PROVIDER = {"meta": "Facebook", "threads": "Threads",
                  "linkedin": "LinkedIn", "tiktok": "TikTok"}

SCOPE = {
    "meta": ("pages_show_list pages_read_engagement pages_messaging "
             "instagram_basic instagram_manage_messages "
             "pages_manage_metadata"),
    "threads": ("threads_basic threads_content_publish "
                "threads_read_replies threads_manage_replies "
                "threads_manage_insights"),
    "linkedin": "openid profile email",
    "tiktok": "user.info.basic",
}
AUTHORIZE_URL = {
    "meta": FACEBOOK_OAUTH,
    "threads": "https://threads.net/oauth/authorize",
    "linkedin": "https://www.linkedin.com/oauth/v2/authorization",
    "tiktok": "https://www.tiktok.com/v2/auth/authorize/",
}

# HTTP (bisa diganti uji dengan stub).
HTTP_GET_JSON = None
HTTP_POST_FORM = None


def _jalur_env(nama_env: str, default: Path) -> Path:
    return Path(os.environ.get(nama_env) or default)


def _state_path() -> Path:
    return _jalur_env("OAUTH_STATE_PATH", BASE / "data" / "oauth-state.json")


def _akun_path() -> Path:
    return _jalur_env("OAUTH_AKUN_PATH", BASE / "data" / "oauth_akun.json")


def _redirect_base() -> str:
    return (os.environ.get("OAUTH_REDIRECT_BASE")
            or "http://127.0.0.1:3300").rstrip("/")


def redirect_uri(provider: str) -> str:
    return f"{_redirect_base()}/api/oauth/{provider}/callback"


def _tulis_rahasia(jalan: Path, isi: str) -> None:
    jalan.parent.mkdir(parents=True, exist_ok=True)
    tmp = jalan.with_suffix(".tmp")
    tmp.write_text(isi, encoding="utf-8")
    os.replace(tmp, jalan)
    try:
        jalan.chmod(0o600)
    except OSError:
        pass


def _baca_json(jalan: Path) -> dict:
    try:
        data = json.loads(jalan.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _simpan_json(jalan: Path, data: dict) -> None:
    _tulis_rahasia(jalan, json.dumps(data, ensure_ascii=False, indent=2))


def _baca_kunci_env(jalan: Path, kunci: str) -> str | None:
    try:
        for baris in jalan.read_text().splitlines():
            if baris.startswith(kunci + "="):
                nilai = baris.split("=", 1)[1].strip()
                return nilai or None
    except OSError:
        return None
    return None


def _http_get_json(url: str, headers: dict | None = None,
                   timeout: int = 15) -> dict | None:
    if HTTP_GET_JSON is not None:
        return HTTP_GET_JSON(url, headers=headers, timeout=timeout)
    try:
        req = urllib.request.Request(url, headers=headers or {})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            data = json.loads(r.read() or b"{}")
            return data if isinstance(data, dict) else {}
    except Exception:
        return None


def _http_post_form(url: str, fields: dict,
                    headers: dict | None = None,
                    timeout: int = 15) -> dict | None:
    if HTTP_POST_FORM is not None:
        return HTTP_POST_FORM(url, fields, headers=headers, timeout=timeout)
    try:
        data = urllib.parse.urlencode(fields).encode()
        head = {"Content-Type": "application/x-www-form-urlencoded"}
        head.update(headers or {})
        req = urllib.request.Request(url, data=data, headers=head)
        with urllib.request.urlopen(req, timeout=timeout) as r:
            data = json.loads(r.read() or b"{}")
            return data if isinstance(data, dict) else {}
    except Exception:
        return None


def _jalur_meta_env() -> Path:
    """Berkas .env.messenger (bisa dialihkan uji via OAUTH_META_ENV)."""
    import channels as _ch  # impor malas (hindari siklus impor)
    return _jalur_env("OAUTH_META_ENV", _ch.BASE / ".env.messenger")


def baca_konfigurasi(provider: str) -> dict | None:
    """Kredensial developer provider; None bila belum diisi (setup)."""
    if provider == "meta":
        import channels as _ch  # impor malas (hindari siklus impor)
        secret = _ch.read_secret(_jalur_meta_env(), "MESSENGER_APP_SECRET")
        app_id = os.environ.get("META_APP_ID") or META_APP_ID
        if not secret:
            return None
        return {"app_id": app_id, "app_secret": secret}
    berkas = {"threads": (BASE / ".env.threads", "THREADS_APP_ID",
                          "THREADS_APP_SECRET"),
              "linkedin": (BASE / ".env.linkedin", "LINKEDIN_CLIENT_ID",
                           "LINKEDIN_CLIENT_SECRET"),
              "tiktok": (BASE / ".env.tiktok", "TIKTOK_CLIENT_KEY",
                         "TIKTOK_CLIENT_SECRET")}.get(provider)
    if not berkas:
        return None
    jalan, k_id, k_secret = berkas
    app_id = _baca_kunci_env(jalan, k_id)
    secret = _baca_kunci_env(jalan, k_secret)
    if not app_id or not secret:
        return None
    return {"app_id": app_id, "app_secret": secret}


def konfigurasi_tersedia(provider: str) -> bool:
    return baca_konfigurasi(provider) is not None


def buat_state(provider: str) -> str:
    """State anti-CSRF sekali pakai (10 menit); kembalikan tokennya."""
    token = secrets.token_urlsafe(24)
    data = _baca_json(_state_path())
    data[token] = {"provider": provider,
                   "dibuat": datetime.now(WIB).isoformat()}
    _simpan_json(_state_path(), data)
    return token


def cek_state(token: str) -> str | None:
    """Validasi + konsumsi state; kembalikan provider atau None."""
    if not token:
        return None
    data = _baca_json(_state_path())
    rec = data.pop(token, None)
    _simpan_json(_state_path(), data)
    if not rec:
        return None
    try:
        dibuat = datetime.fromisoformat(rec["dibuat"])
    except Exception:
        return None
    if datetime.now(WIB) - dibuat > timedelta(minutes=10):
        return None
    return rec.get("provider")


def url_otorisasi(provider: str) -> str:
    """URL authorize provider (1 klik). SystemExit bila konfigurasi
    belum ada — pemanggil menampilkan catatan setup, bukan URL rusak."""
    cfg = baca_konfigurasi(provider)
    if not cfg:
        raise SystemExit(
            f"Penautan {LABEL_PROVIDER.get(provider, provider)} belum "
            "disiapkan — kredensial developer (App ID + secret) belum "
            "diisi operator di server. Minta operator mengisinya sekali, "
            "lalu coba lagi.")
    state = buat_state(provider)
    params = {"response_type": "code",
              "redirect_uri": redirect_uri(provider),
              "state": state}
    if provider == "meta":
        params["client_id"] = cfg["app_id"]
        params["scope"] = SCOPE["meta"]
    elif provider == "threads":
        params["client_id"] = cfg["app_id"]
        params["scope"] = SCOPE["threads"]
    elif provider == "linkedin":
        params["client_id"] = cfg["app_id"]
        params["scope"] = SCOPE["linkedin"]
    elif provider == "tiktok":
        params["client_key"] = cfg["app_id"]
        params["scope"] = SCOPE["tiktok"]
    else:
        raise SystemExit(f"provider tidak dikenal: {provider}")
    return AUTHORIZE_URL[provider] + "?" + urllib.parse.urlencode(params)


def _galat(data: dict | None) -> str:
    if not data:
        return "provider tidak menjawab — coba lagi nanti."
    err = data.get("error") or {}
    if isinstance(err, dict):
        pesan = err.get("message") or err.get("error_description") or ""
        kode = err.get("code") or err.get("error") or ""
        if pesan:
            return pesan
        if kode:
            return f"provider menjawab galat ({kode})."
    if isinstance(err, str):
        desc = data.get("error_description") or ""
        return f"provider menjawab galat ({err})" + (f": {desc}" if desc else "")
    return "provider menjawab tanpa penjelasan."


def tukar_kode(provider: str, code: str) -> tuple[dict | None, str]:
    """Tukar authorization code -> token + profil. Return (hasil, pesan).
    Hasil berisi kunci per provider (lihat tiap cabang)."""
    cfg = baca_konfigurasi(provider)
    if not cfg:
        return None, "Kredensial developer belum diisi operator."
    if provider == "meta":
        return _tukar_meta(cfg, code)
    if provider == "threads":
        return _tukar_threads(cfg, code)
    if provider == "linkedin":
        return _tukar_linkedin(cfg, code)
    if provider == "tiktok":
        return _tukar_tiktok(cfg, code)
    return None, f"provider tidak dikenal: {provider}"


def _tukar_meta(cfg: dict, code: str) -> tuple[dict | None, str]:
    token = _http_get_json(
        f"{GRAPH_META}/oauth/access_token?"
        + urllib.parse.urlencode({
            "client_id": cfg["app_id"], "client_secret": cfg["app_secret"],
            "redirect_uri": redirect_uri("meta"), "code": code}))
    if not token or not token.get("access_token"):
        return None, _galat(token)
    panjang = _http_get_json(
        f"{GRAPH_META}/oauth/access_token?"
        + urllib.parse.urlencode({
            "grant_type": "fb_exchange_token",
            "client_id": cfg["app_id"],
            "client_secret": cfg["app_secret"],
            "fb_exchange_token": token["access_token"]}))
    user_token = (panjang or {}).get("access_token") or token["access_token"]
    pages = _http_get_json(
        f"{GRAPH_META}/me/accounts?fields=id,name,access_token&"
        f"access_token={urllib.parse.quote(user_token)}")
    daftar = (pages or {}).get("data") or []
    if not daftar:
        return None, ("Login berhasil, tapi tidak ada Page Facebook yang "
                      "kamu kelola — buat Page dulu atau minta akses admin "
                      "Page, lalu hubungkan lagi.")
    return {"user_token": user_token, "pages": daftar}, "ok"


def _tukar_threads(cfg: dict, code: str) -> tuple[dict | None, str]:
    pendek = _http_post_form(
        "https://graph.threads.net/oauth/access_token",
        {"client_id": cfg["app_id"], "client_secret": cfg["app_secret"],
         "grant_type": "authorization_code",
         "redirect_uri": redirect_uri("threads"), "code": code})
    if not pendek or not pendek.get("access_token"):
        return None, _galat(pendek)
    panjang = _http_get_json(
        "https://graph.threads.net/access_token?"
        + urllib.parse.urlencode({
            "grant_type": "th_exchange_token",
            "client_secret": cfg["app_secret"],
            "access_token": pendek["access_token"]}))
    token = (panjang or {}).get("access_token") or pendek["access_token"]
    saya = _http_get_json(
        "https://graph.threads.net/v1.0/me?fields=id,username",
        headers={"Authorization": f"Bearer {token}"})
    if not saya or not saya.get("id"):
        return None, _galat(saya)
    return {"access_token": token, "user_id": str(saya["id"]),
            "username": saya.get("username") or "",
            "kedaluwarsa_detik": (panjang or {}).get("expires_in")}, "ok"


def _tukar_linkedin(cfg: dict, code: str) -> tuple[dict | None, str]:
    token = _http_post_form(
        "https://www.linkedin.com/oauth/v2/accessToken",
        {"grant_type": "authorization_code", "code": code,
         "redirect_uri": redirect_uri("linkedin"),
         "client_id": cfg["app_id"], "client_secret": cfg["app_secret"]})
    if not token or not token.get("access_token"):
        return None, _galat(token)
    saya = _http_get_json(
        "https://api.linkedin.com/v2/userinfo",
        headers={"Authorization": f"Bearer {token['access_token']}"})
    if not saya or not saya.get("sub"):
        return None, _galat(saya)
    return {"access_token": token["access_token"],
            "user_id": str(saya["sub"]),
            "nama": saya.get("name") or "",
            "email": saya.get("email") or "",
            "foto": saya.get("picture") or ""}, "ok"


def _tukar_tiktok(cfg: dict, code: str) -> tuple[dict | None, str]:
    token = _http_post_form(
        "https://open.tiktokapis.com/v2/oauth/token/",
        {"client_key": cfg["app_id"], "client_secret": cfg["app_secret"],
         "code": code, "grant_type": "authorization_code",
         "redirect_uri": redirect_uri("tiktok")})
    if not token or not token.get("access_token"):
        return None, _galat(token)
    saya = _http_get_json(
        "https://open.tiktokapis.com/v2/user/info/"
        "?fields=open_id,display_name,avatar_url",
        headers={"Authorization": f"Bearer {token['access_token']}"})
    data = (saya or {}).get("data") or {}
    user = data.get("user") or {}
    if not user.get("open_id"):
        return None, _galat(saya)
    return {"access_token": token["access_token"],
            "refresh_token": token.get("refresh_token") or "",
            "refresh_kedaluwarsa_detik": token.get("refresh_expires_in"),
            "user_id": str(user["open_id"]),
            "nama": user.get("display_name") or "",
            "foto": user.get("avatar_url") or ""}, "ok"


def simpan_akun(provider: str, hasil: dict, page: dict | None = None) -> dict:
    """Simpan hasil OAuth (mode 600) + catat akun ke registri channel.
    Untuk Meta: Page token ditulis ke `.env.messenger`
    (MESSENGER_PAGE_TOKEN) supaya jalur kirim Messenger yang sudah ada
    langsung jalan; akun IG (bila ada) dicatat terpisah. Return record."""
    import channels as ch
    data = _baca_json(_akun_path())
    rec = {"provider": provider, "didapat": datetime.now(WIB).isoformat(),
           # Token + daftar Page (berisi Page token tiap Page) TIDAK
           # disimpan di sini — hanya di kunci khusus di bawah.
           "hasil": {k: v for k, v in hasil.items()
                     if k not in ("user_token", "access_token",
                                  "refresh_token", "pages")}}
    if provider == "meta" and page:
        rec["page_id"] = str(page.get("id") or "")
        rec["page_nama"] = page.get("name") or ""
        rec["page_token"] = page.get("access_token") or ""
        _tulis_page_token_messenger(rec["page_token"])
        ig = _cari_akun_ig(page)
        if ig:
            rec["ig_user_id"] = ig.get("id") or ""
            rec["ig_username"] = ig.get("username") or ""
    elif provider in ("threads", "linkedin", "tiktok"):
        rec["access_token"] = hasil.get("access_token") or ""
        if provider == "tiktok":
            rec["refresh_token"] = hasil.get("refresh_token") or ""
            rec["refresh_kedaluwarsa_detik"] = hasil.get(
                "refresh_kedaluwarsa_detik")
        rec["user_id"] = hasil.get("user_id") or ""
        rec["username"] = hasil.get("username") or hasil.get("nama") or ""
    data[provider] = rec
    _simpan_json(_akun_path(), data)
    return rec


def _tulis_page_token_messenger(page_token: str) -> None:
    """Tulis/refresh MESSENGER_PAGE_TOKEN di .env.messenger (mode 600),
    kunci lain dipertahankan. Tanpa token ini kirim Messenger menolak."""
    jalan = _jalur_meta_env()
    baris = []
    ketemu = False
    try:
        baris = jalan.read_text().splitlines()
    except OSError:
        baris = []
    baru = []
    for b in baris:
        if b.startswith("MESSENGER_PAGE_TOKEN="):
            baru.append(f"MESSENGER_PAGE_TOKEN={page_token}")
            ketemu = True
        elif b.strip():
            baru.append(b)
    if not ketemu:
        baru.append(f"MESSENGER_PAGE_TOKEN={page_token}")
    _tulis_rahasia(jalan, "\n".join(baru) + "\n")


def _cari_akun_ig(page: dict) -> dict | None:
    """Akun Instagram Business yang tertaut ke Page (Graph API)."""
    page_id = page.get("id")
    token = page.get("access_token")
    if not page_id or not token:
        return None
    data = _http_get_json(
        f"{GRAPH_META}/{page_id}?fields=instagram_business_account"
        f"&access_token={urllib.parse.quote(token)}")
    ig = (data or {}).get("instagram_business_account") or {}
    if not ig.get("id"):
        return None
    detail = _http_get_json(
        f"{GRAPH_META}/{ig['id']}?fields=username"
        f"&access_token={urllib.parse.quote(token)}")
    return {"id": str(ig["id"]),
            "username": (detail or {}).get("username") or ""}


def pilih_page_meta(page_id: str) -> tuple[dict | None, str]:
    """Lengkapi penautan Meta sesudah user memilih Page (bila >1 Page).
    Pending exchange tersimpan di oauth-state.json kunci 'meta_pending'."""
    data = _baca_json(_state_path())
    pending = data.get("meta_pending") or {}
    pages = pending.get("pages") or []
    page = next((p for p in pages if str(p.get("id")) == str(page_id)), None)
    if not page:
        return None, "Page tidak ditemukan di daftar hasil login — ulangi penautan."
    hasil = {"user_token": pending.get("user_token") or ""}
    rec = simpan_akun("meta", hasil, page=page)
    data.pop("meta_pending", None)
    _simpan_json(_state_path(), data)
    return rec, "ok"


def simpan_pending_meta(hasil: dict) -> None:
    data = _baca_json(_state_path())
    data["meta_pending"] = {"user_token": hasil.get("user_token") or "",
                            "pages": hasil.get("pages") or []}
    _simpan_json(_state_path(), data)


def baca_akun(provider: str) -> dict | None:
    return _baca_json(_akun_path()).get(provider)


def baca_semua_akun() -> dict:
    return _baca_json(_akun_path())


def tautkan_akun_oauth(provider: str, rec: dict,
                       akun_sesi: str | None) -> dict | None:
    """Catat akun OAuth ke registri channel (tautkan_akun). Return row
    atau None bila lisensi menolak (token tetap tersimpan — operator
    bisa mencatat manual)."""
    import channels as ch
    channel = CHANNEL_DARI_PROVIDER.get(provider)
    if not channel:
        return None
    if provider == "meta":
        handle = rec.get("page_nama") or rec.get("page_id") or ""
        nama = rec.get("page_nama") or "Page Facebook"
        row = ch.tautkan_akun("messenger", handle, nama_tampilan=nama,
                              status="aktif", akun_sesi=akun_sesi)
        if rec.get("ig_user_id"):
            ch.tautkan_akun(
                "instagram", rec.get("ig_username") or rec["ig_user_id"],
                nama_tampilan=rec.get("ig_username") or "Instagram",
                status="aktif", akun_sesi=akun_sesi)
        return row
    handle = {"threads": ("@" + (rec.get("username") or rec.get("user_id")
                                 or "")),
              "linkedin": rec.get("user_id") or "",
              "tiktok": rec.get("user_id") or ""}.get(provider, "")
    nama = rec.get("username") or rec.get("nama") or handle
    return ch.tautkan_akun(channel, handle, nama_tampilan=nama,
                           status="aktif", akun_sesi=akun_sesi)


def refresh_threads() -> tuple[bool, str]:
    """Perpanjang token Threads (60 hari lagi). Return (ok, pesan)."""
    cfg = baca_konfigurasi("threads")
    rec = baca_akun("threads")
    if not cfg or not rec or not rec.get("access_token"):
        return False, "Belum ada akun Threads tertaut."
    data = _http_get_json(
        "https://graph.threads.net/refresh_access_token?"
        + urllib.parse.urlencode({
            "grant_type": "th_refresh_token",
            "access_token": rec["access_token"]}))
    if not data or not data.get("access_token"):
        return False, _galat(data)
    rec["access_token"] = data["access_token"]
    rec["didapat"] = datetime.now(WIB).isoformat()
    semua = _baca_json(_akun_path())
    semua["threads"] = rec
    _simpan_json(_akun_path(), semua)
    return True, "Token Threads diperpanjang 60 hari."


def refresh_tiktok() -> tuple[bool, str]:
    """Perpanjang token TikTok (refresh token dirotasi — simpan yang baru).
    Return (ok, pesan)."""
    cfg = baca_konfigurasi("tiktok")
    rec = baca_akun("tiktok")
    if not cfg or not rec or not rec.get("refresh_token"):
        return False, "Belum ada akun TikTok tertaut."
    data = _http_post_form(
        "https://open.tiktokapis.com/v2/oauth/token/",
        {"client_key": cfg["app_id"], "client_secret": cfg["app_secret"],
         "grant_type": "refresh_token",
         "refresh_token": rec["refresh_token"]})
    if not data or not data.get("access_token"):
        return False, _galat(data)
    rec["access_token"] = data["access_token"]
    rec["refresh_token"] = data.get("refresh_token") or rec["refresh_token"]
    rec["didapat"] = datetime.now(WIB).isoformat()
    semua = _baca_json(_akun_path())
    semua["tiktok"] = rec
    _simpan_json(_akun_path(), semua)
    return True, "Token TikTok diperpanjang."
