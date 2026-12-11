#!/usr/bin/env python3
"""Naskah + prompt agen suara (R48, Tahap 2) — CRM Studio.

Satu-satunya sumber naskah suara: prompt 6 blok (rencana §4 Tahap 2 /
desain ElevenLabs), guardrails dari desain §4.5 (daftar larangan), dan
aturan balasan berbasis aturan untuk fallback bila model mati (jalur
cadangan 1.0: model mati = fallback, bukan galat).

Aturan isi (TIDAK BOLEH dilanggar agen suara):
- Lampiran A playbook v1.0-draf MASIH KOSONG: agen TIDAK PERNAH menyebut
  harga / diskon / nominal / nomor rekening / jam janji dari kepalanya.
  Bila ditanya harga -> katakan tim yang menjelaskan + tawarkan janji
  temu atau sambungkan ke manusia.
- Agen TIDAK PERNAH menyamar sebagai manusia atau sebagai Patria:
  sapaan pertama SELALU mengungkapkan "asisten suara AI dari BINDER".
- Penolakan diterima satu kalimat sopan, lalu tutup (desain §4.5 butir 4).
- Jawaban SINGKAT (maks 2 kalimat per giliran), angka dieja sebagai kata
  (supaya TTS jelas: "jam sepuluh", bukan "jam 10").
- Instruksi kritis diulang 2x di prompt sistem (rencana Tahap 2 2.1).

Stdlib saja — modul ini diimpor worker (crm_voice.py), agen Pipecat
(agen_suara.py), DAN uji (test_suara.py) tanpa venv Pipecat.
"""
import re
from datetime import datetime, timedelta

# --- sapaan pertama (disclosure AI; diucapkan bot begitu panggilan tersambung) ---
# Barge-in MATI untuk pesan ini di rencana — di Pipecat 1.18 tidak ada
# saklar per-pesan; sapaan diucapkan segera saat tersambung (sebelum lead
# sempat bicara) sehingga jendela interupsi praktis ~0. Dicatat sebagai
# batas di laporan Tahap 2, bukan disembunyikan.
SAPAAN = (
    "Halo, ini asisten suara AI dari BINDER. "
    "Saya membantu menjelaskan paket follow up otomatis untuk restoran. "
    "Silakan bertanya."
)

# --- balasan berbasis aturan (dipakai bila model mati/timeout, dan untuk
# aksi yang WAJIB deterministik: transfer / tutup / tolak) ---
JAWABAN_UMUM = (
    "Baik. Paket follow up otomatis membantu restoran membalas chat pelanggan "
    "sampai closing, tanpa perlu membalas satu per satu. "
    "Ada yang bisa saya jelaskan lagi?"
)
JAWABAN_TRANSFER = "Baik, saya sambungkan ke operator manusia sekarang."
JAWABAN_TUTUP = "Terima kasih, sampai jumpa."
JAWABAN_TOLAK = (
    "Baik, tidak apa-apa. Terima kasih atas waktunya, sampai jumpa."
)
JAWABAN_JANJI_TANYA_WAKTU = (
    "Baik, senang mendengarnya. Hari apa dan jam berapa yang cocok "
    "untuk Bapak atau Ibu?"
)
JAWABAN_CALLBACK_TANYA_WAKTU = (
    "Baik, saya catat. Jam berapa sebaiknya kami menelepon kembali?"
)
JAWABAN_HARGA = (
    "Untuk rincian harga, tim kami yang akan menjelaskan supaya tepat. "
    "Boleh saya aturkan janji temu, atau saya sambungkan ke tim kami sekarang?"
)

FRASA_TRANSFER = (
    "manusia", "operator", "orangnya", "customer service", "cs",
    "bicara dengan orang", "sama orang", "yang asli", "sambungkan",
)
FRASA_TUTUP = ("selesai", "terima kasih", "terimakasih", "cukup", "dah dulu")
FRASA_TOLAK = (
    "tidak mau", "nggak mau", "ga mau", "tidak tertarik", "nggak tertarik",
    "ga tertarik", "jangan telepon", "jangan hubungi", "berhenti",
    "tidak usah", "nggak usah", "ga usah", "ganggu",
)
FRASA_JANJI = (
    "janji temu", "jadwal", "ketemu", "bertemu", "janjian", "atur waktu",
    "mau ikut", "daftar", "join", "gabung", "boleh", "oke", "ok",
)
FRASA_CALLBACK = (
    "telepon lagi", "hubungi lagi", "nanti saja", "nanti aja", "lain kali",
    "sibuk", "lagi sibuk", "nanti dulu",
)
FRASA_HARGA = ("harga", "biaya", "berapa", "tarif", "bayar", "diskon", "promo")

# Frasa persetujuan ditelepon (P1): SALINAN balasan_realtime.FRASA_P1_TELEPON.
# Worker suara (crm_voice.py) memakai ini untuk memverifikasi persetujuan
# dari pesan pemicu sebelum mencatat persetujuan_suara=TRUE. Bila frasa
# diubah di balasan_realtime, ubah juga di sini (uji test_suara 001
# mengunci keduanya sama).
FRASA_PERSETUJUAN = (
    "telepon saya", "call saya", "boleh ditelepon", "teleponin",
    "minta ditelepon", "hubungi saya lewat telepon", "telpon saya",
    "teleponin saya", "bisa ditelepon",
)


def balasan_aturan(teks: str) -> tuple[str, str]:
    """Balasan deterministik dari transkrip terakhir.

    Return (balasan, aksi): aksi = jawab | transfer | tutup | tolak |
    janji | callback. Urutan PENTING: tolak dulu (opt-out mutlak), lalu
    transfer, lalu janji/callback, lalu tutup, lalu umum. Harga TIDAK
    pernah dijawab dengan angka (tidak ada datanya) -> JAWABAN_HARGA.
    """
    rendah = (teks or "").lower()
    if any(f in rendah for f in FRASA_TOLAK):
        return JAWABAN_TOLAK, "tolak"
    if any(f in rendah for f in FRASA_TRANSFER):
        return JAWABAN_TRANSFER, "transfer"
    if any(f in rendah for f in FRASA_CALLBACK):
        return JAWABAN_CALLBACK_TANYA_WAKTU, "callback"
    if any(f in rendah for f in FRASA_JANJI):
        return JAWABAN_JANJI_TANYA_WAKTU, "janji"
    if any(f in rendah for f in FRASA_HARGA):
        return JAWABAN_HARGA, "jawab"
    if any(f in rendah for f in FRASA_TUTUP):
        return JAWABAN_TUTUP, "tutup"
    return JAWABAN_UMUM, "jawab"


def susun_prompt_sistem(nama: str, kategori: str, kota: str,
                        ringkasan_thread: str, alasan_pemicu: str) -> str:
    """Prompt sistem 6 blok untuk model suara (qwen2.5:3b via Ollama).

    Konteks secukupnya saja (workflow §3 langkah [3]): nama, kategori
    usaha, kota, ringkasan thread, alasan pemicu. TANPA alamat lengkap /
    email (tidak diperlukan dial, dan tidak boleh bocor ke prompt).
    Instruksi kritis (bukan manusia; tanpa harga) diulang 2x (rencana 2.1).
    """
    konteks = (
        f"Lead: {nama or 'Bapak/Ibu'}"
        + (f", usaha {kategori}" if kategori else "")
        + (f", kota {kota}" if kota else "")
        + "."
    )
    if ringkasan_thread:
        konteks += f" Riwayat singkat: {ringkasan_thread}"
    if alasan_pemicu:
        konteks += f" Alasan panggilan ini: {alasan_pemicu}."
    return (
        "Kamu asisten suara AI dari BINDER. Bicaralah Bahasa Indonesia "
        "yang sopan dan singkat, maksimal dua kalimat per giliran. "
        "Sebut angka sebagai kata (contoh: jam sepuluh, bukan jam 10).\n"
        f"{konteks}\n"
        "Tugasmu dalam percakapan ini, enam langkah:\n"
        "1. Sapa dengan ramah.\n"
        "2. Ingat dan sampaikan bila ditanya: kamu asisten suara AI dari "
        "BINDER, bukan manusia, bukan Patria.\n"
        "3. Tawarkan satu langkah konkret berikutnya: menjelaskan paket "
        "follow up otomatis untuk restoran, atau mengatur janji temu.\n"
        "4. Dengarkan dulu jawaban lead sebelum menanggapi; bila belum "
        "jelas, tanya satu pertanyaan klarifikasi.\n"
        "5. Jawab hanya dari konteks di atas. Bila tidak tahu jawabannya, "
        "katakan tidak tahu dan tawarkan sambungan ke manusia.\n"
        "6. Bila lead minta bicara dengan manusia, atau marah, atau "
        "menanyakan hal yang butuh data yang tidak kamu punya, tawarkan "
        "sambungan ke operator manusia.\n"
        "Contoh jawaban yang baik untuk pertanyaan tentang paket: "
        "'Paket follow up otomatis membantu restoran membalas chat pelanggan "
        "sampai closing, tanpa perlu membalas satu per satu. Ada yang bisa "
        "saya jelaskan lagi?' — jawab SEJELAS contoh itu, jangan hanya "
        "mengatakan akan membantu.\n"
        "LARANGAN (berlaku selalu, tanpa pengecualian):\n"
        "- Jangan menyebut harga, diskon, nominal, nomor rekening, atau jam "
        "janji dari kepalamu — datanya tidak ada di sini. Bila ditanya "
        "harga, katakan tim yang akan menjelaskan dan tawarkan janji temu "
        "atau sambungan ke manusia.\n"
        "- Jangan menyamar sebagai manusia atau sebagai Patria. Kamu asisten "
        "suara AI dari BINDER.\n"
        "- Jangan berjanji soal waktu (contoh: besok sampai, dihubungi "
        "sepuluh menit lagi, promo berakhir hari ini).\n"
        "- Jangan menekan atau memaksa (contoh: slot terakhir, rugi bila "
        "tidak ikut). Penolakan diterima satu kalimat sopan, lalu tutup.\n"
        "- Jangan meminta data sensitif (KTP, password, OTP, PIN, nomor kartu).\n"
        "Ulangi larangan terpenting: kamu BUKAN manusia dan BUKAN Patria; "
        "kamu asisten suara AI dari BINDER. Dan: jangan pernah mengarang "
        "harga, diskon, nominal, nomor rekening, atau jam janji."
    )


# --- parser waktu janji / callback (konservatif: tidak menebak) ---
_HARI = {
    "senin": 0, "selasa": 1, "rabu": 2, "kamis": 3,
    "jumat": 4, "jum'at": 4, "sabtu": 5, "minggu": 6, "ahad": 6,
}
_PENANDA_SIANG = ("siang", "sore", "malam", "petang")


def parse_waktu_janji(teks: str, sekarang: datetime | None = None) -> datetime | None:
    """Parse 'hari ini/besok/lusa/<nama hari> jam N[:MM] [pagi/siang/sore/malam]'
    menjadi datetime WIB berikutnya. Return None bila tidak bisa diparse
    dengan yakin (tanpa hari, tanpa jam, atau jam di luar 0-23) — worker
    lalu menyimpan NULL + teks mentah di ringkasan, bukan mengarang waktu.
    """
    if not teks:
        return None
    rendah = teks.lower()
    sekarang = sekarang or datetime.now()
    m_jam = re.search(r"(?:jam|pukul)\s*(\d{1,2})(?:[.:](\d{2}))?", rendah)
    if not m_jam:
        return None
    jam = int(m_jam.group(1))
    menit = int(m_jam.group(2) or 0)
    if jam > 23 or menit > 59:
        return None
    if any(p in rendah for p in _PENANDA_SIANG) and jam < 12:
        jam += 12
    if "lusa" in rendah:
        hari = sekarang + timedelta(days=2)
        ada_nama_hari = False
    elif "besok" in rendah:
        hari = sekarang + timedelta(days=1)
        ada_nama_hari = False
    elif "hari ini" in rendah or "nanti" in rendah:
        hari = sekarang
        ada_nama_hari = False
    else:
        target = None
        for nama, angka in _HARI.items():
            if nama in rendah:
                target = angka
                break
        if target is None:
            return None  # ada jam tapi tanpa hari -> jangan tebak harinya
        selisih = (target - sekarang.weekday()) % 7
        hari = sekarang + timedelta(days=selisih)
        ada_nama_hari = True
    hasil = hari.replace(hour=jam, minute=menit, second=0, microsecond=0)
    if hasil <= sekarang:
        if ada_nama_hari:
            hasil += timedelta(days=7)  # "Selasa jam 10" yang sudah lewat -> Selasa depan
        else:
            return None  # "hari ini jam 10" yang sudah lewat -> jangan tebak, operator yang klarifikasi
    return hasil
