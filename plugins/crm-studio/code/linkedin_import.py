#!/usr/bin/env python3
"""Impor manual LinkedIn — R44 (7 Des 2026).

Cara LinkedIn yang Patria mau (anti-banned): Studio TIDAK PERNAH
me-request linkedin.com. Studio hanya MEMBANGUN URL pencarian LinkedIn
(`bangun_url_pencarian`) dan membukanya di tab baru — di sesi login
LinkedIn milik user sendiri. Hasil tampil di LinkedIn, bukan di Studio.
User lalu mengimpor SATU PER SATU secara manual:

- PREFERENSI: bookmarklet sekali pasang (`bookmarklet_js`). Di halaman
  profil LinkedIn yang sedang ia lihat, user klik bookmarklet itu ->
  bookmarklet membaca data yang SUDAH TAMPIL di halaman (nama, headline,
  lokasi) lalu MEMBUKA tab Studio `/api/import/linkedin?...` dengan data
  itu sebagai parameter URL. Tab itu menampilkan formulir konfirmasi
  (data terisi, bisa dikoreksi) — lead BARU tersimpan sesudah user
  menekan "Simpan lead". Satu klik = satu lead, bukan massal.
- FALLBACK: form tempel URL profil di Studio + isi manual nama/headline.

Kenapa buka tab (GET), bukan fetch dari bookmarklet: halaman LinkedIn
adalah https sementara Studio klien jalan di http://127.0.0.1:3300 —
fetch lintas origin dari halaman https ke Studio butuh CORS + preflight,
sementara navigasi tab ke localhost selalu diizinkan browser dan sesi
Studio (cookie) terbawa karena tab yang sama memakai browser yang sama.

Pengecualian simpan (satu-satunya di Studio): lead LinkedIn impor manual
boleh jadi lead BARU tanpa telepon — identitasnya URL profil LinkedIn
(`sosial.linkedin`), tindak lanjut manual di LinkedIn. Semua jalur
scrape lain tetap R20 (lead baru wajib bertelepon). Dedup: URL profil
yang sama -> melengkapi lead lama, bukan baris baru.

Filter kontak tetap berlaku sesudah impor: bila profil mencantumkan
website, enrichment website_crawl yang sama dijalankan dulu; bila filter
"hanya yang punya email/nomor" aktif dan lead tidak punya kontak itu
sesudah enrichment, lead TIDAK disimpan (status 'tersaring').

Stdlib saja. Semua waktu WIB (R6).
"""
import json
import re
import urllib.parse

import crm_db as db  # noqa: E402

BASE_PENCARIAN = "https://www.linkedin.com/search/results/people/"


def bangun_url_pencarian(keywords: str, jabatan: str | None = None,
                         lokasi: str | None = None) -> str:
    """URL pencarian orang LinkedIn dari form Studio.

    Parameter terverifikasi dari dokumentasi publik (7 Des 2026):
    `keywords` = teks bebas, mendukung Boolean (AND/OR/NOT/"frasa");
    `title` = filter jabatan, teks bebas, mendukung Boolean.
    `geoUrn` = ID lokasi internal LinkedIn (angka) — ID Surabaya/
    Indonesia TIDAK terverifikasi, jadi lokasi TIDAK dikirim sebagai
    geoUrn (jangan mengarang ID); lokasi dimasukkan ke dalam `keywords`
    sebagai frasa (`AND "Surabaya"`) dan URL final DITAMPILKAN ke user
    sebelum dibuka supaya ia bisa memeriksa. `origin=FACETED_SEARCH`
    ditambahkan (konvensi URL pencarian LinkedIn)."""
    kunci = (keywords or "").strip()
    if not kunci:
        raise ValueError("kata kunci pencarian LinkedIn tidak boleh kosong")
    lok = (lokasi or "").strip()
    if lok:
        kunci = f"{kunci} AND \"{lok}\""
    params = {"keywords": kunci, "origin": "FACETED_SEARCH"}
    jab = (jabatan or "").strip()
    if jab:
        params["title"] = jab
    return BASE_PENCARIAN + "?" + urllib.parse.urlencode(params)


def kanon_url_profil(url: str) -> str:
    """URL profil LinkedIn kanonis (tanpa query/fragment/slash akhir).

    Dipakai sebagai kunci dedup (sosial->>'linkedin')."""
    u = (url or "").strip()
    if not u:
        return ""
    pecah = urllib.parse.urlparse(u)
    jalur = pecah.path.rstrip("/")
    return f"{pecah.scheme or 'https'}://{pecah.netloc}{jalur}"


def bookmarklet_js(base_url: str) -> str:
    """Kode bookmarklet (javascript:...) untuk impor satu profil.

    Dibaca dari halaman profil LinkedIn yang SEDANG DIBUKA user:
    nama (h1), headline (teks di bawah nama), lokasi (baris sesudah
    headline). Lalu membuka tab Studio `/api/import/linkedin` dengan
    data itu sebagai parameter URL — tab itu menampilkan formulir
    konfirmasi (bukan langsung menyimpan). Perusahaan TIDAK dibaca
    bookmarklet (letaknya di halaman tidak stabil) — user bisa
    menambahkannya di formulir konfirmasi.
    Bila nama tidak terbaca, bookmarklet berhenti dengan alert (tidak
    mengirim apa pun). Base URL Studio tanpa slash akhir.
    """
    dasar = (base_url or "").rstrip("/")
    js = """
(function(){
  var h1 = document.querySelector('h1');
  var nama = (h1 && h1.innerText || '').trim();
  if (!nama) { alert('Nama profil tidak terbaca — pastikan halaman profil LinkedIn sudah termuat penuh, lalu klik lagi.'); return; }
  var kartu = h1.closest('div');
  var teks = kartu ? kartu.innerText : '';
  var baris = teks.split('\\n').map(function(s){ return s.trim(); }).filter(Boolean);
  var headline = baris[1] || '';
  var lokasi = '';
  var perusahaan = '';
  var semua = document.body.innerText.split('\\n').map(function(s){ return s.trim(); }).filter(Boolean);
  for (var i = 0; i < semua.length; i++) {
    if (semua[i] === headline && semua[i+1]) { lokasi = semua[i+1]; break; }
  }
  var tujuan = %s + '/api/import/linkedin?url=' + encodeURIComponent(location.href)
    + '&nama=' + encodeURIComponent(nama)
    + '&headline=' + encodeURIComponent(headline)
    + '&perusahaan=' + encodeURIComponent(perusahaan)
    + '&lokasi=' + encodeURIComponent(lokasi);
  window.open(tujuan, '_blank');
})();
""" % json.dumps(dasar)
    return "javascript:" + "".join(
        baris.strip() for baris in js.strip().splitlines())


def _slug_dari_url(url: str) -> str:
    """Slug profil dari URL (/in/<slug>/) — dipakai sebagai handle."""
    m = re.search(r"/in/([^/?#]+)", url or "")
    return m.group(1) if m else ""


def impor_lead(data: dict, hanya_email: bool = False,
               hanya_nomor: bool = False) -> dict:
    """Impor SATU profil LinkedIn sebagai lead (R44).

    data: {url (wajib), nama (wajib), headline?, perusahaan?, lokasi?,
    website?, email?}. Return {status, lead_id, ...}:
    'baru' | 'dilengkapi' | 'ganda' | 'tersaring' (filter kontak aktif
    dan lead tidak punya kontak itu sesudah enrichment).
    TIDAK PERNAH me-request linkedin.com — data datang dari user
    (bookmarklet / form tempel)."""
    url = kanon_url_profil(data.get("url") or "")
    if not url or "linkedin.com/in/" not in url:
        raise ValueError("URL profil LinkedIn tidak valid "
                         "(harus linkedin.com/in/<nama>)")
    nama = (data.get("nama") or "").strip()
    if not nama:
        raise ValueError("nama profil LinkedIn tidak boleh kosong")
    headline = (data.get("headline") or "").strip()
    perusahaan = (data.get("perusahaan") or "").strip()
    bio = headline
    if perusahaan:
        bio = f"{headline} · {perusahaan}" if headline else perusahaan
    kandidat = {
        "nama": nama,
        "telepon": None,
        "email": (data.get("email") or "").strip() or None,
        "website": (data.get("website") or "").strip() or None,
        "kota": (data.get("lokasi") or "").strip() or None,
        "bio": bio or None,
        "handle": _slug_dari_url(url),
        "sosial": {"linkedin": url},
    }
    # Enrichment (bila ada website): website_crawl yang sama seperti
    # jalur scrape lain — hanya bila filter aktif dan kontak dicari
    # belum ada.
    if kandidat["website"] and ((hanya_email and not kandidat["email"])
                                or (hanya_nomor and not kandidat["telepon"])):
        import enrich as enrich_mod  # noqa: PLC0415 — lazy, hindari siklus
        perubahan = enrich_mod.jalankan_langkah(
            dict(kandidat), ["bio_parse", "website_crawl"])
        if perubahan.get("email"):
            kandidat["email"] = perubahan["email"]
        sosial_baru = dict(kandidat["sosial"])
        sosial_baru.update(perubahan.get("sosial") or {})
        kandidat["sosial"] = sosial_baru
    if hanya_email and not kandidat["email"]:
        return {"status": "tersaring", "lead_id": None,
                "alasan": "tidak punya email (filter hanya-email aktif)"}
    if hanya_nomor and not kandidat["telepon"]:
        return {"status": "tersaring", "lead_id": None,
                "alasan": "tidak punya nomor WhatsApp "
                          "(filter hanya-nomor aktif)"}
    # Dedup: URL profil yang sama -> melengkapi lead lama (R20).
    lama = db.query_one(
        "SELECT * FROM leads WHERE sosial->>'linkedin' = %s "
        "ORDER BY created_at LIMIT 1" % db.esc(url))
    if lama:
        isi = []
        for kolom in ("nama", "email", "website", "kota", "bio", "handle"):
            if kandidat.get(kolom) and not lama.get(kolom):
                isi.append(f"{kolom} = {db.esc(kandidat[kolom])}")
        sosial_lama = dict(lama.get("sosial") or {})
        sosial_baru = {k: v for k, v in kandidat["sosial"].items()
                       if k not in sosial_lama}
        if sosial_baru:
            isi.append("sosial = sosial || %s"
                       % (db.esc(json.dumps(sosial_baru,
                                            ensure_ascii=False))
                          + "::jsonb"))
        if isi:
            db.exec_sql("UPDATE leads SET " + ", ".join(isi)
                        + " WHERE id = %s" % db.esc(str(lama["id"])))
        return {"status": "dilengkapi" if isi else "ganda",
                "lead_id": str(lama["id"]), "field_baru": isi}
    lead_id = db.insert_returning_id(
        "INSERT INTO leads (nama, telepon, email, website, kota, kategori, "
        "sumber, mode, handle, bio, sosial) VALUES (%s, NULL, %s, %s, %s, "
        "NULL, 'linkedin', 'impor-manual', %s, %s, %s) RETURNING id"
        % (db.esc(kandidat["nama"]), db.esc(kandidat["email"]),
           db.esc(kandidat["website"]), db.esc(kandidat["kota"]),
           db.esc(kandidat["handle"]),
           db.esc(kandidat["bio"]),
           db.esc(json.dumps(kandidat["sosial"], ensure_ascii=False))
           + "::jsonb"))
    db.exec_sql(
        "INSERT INTO lead_stages (lead_id) VALUES (%s) "
        "ON CONFLICT (lead_id) DO NOTHING" % db.esc(lead_id))
    return {"status": "baru", "lead_id": str(lead_id), "field_baru": []}
