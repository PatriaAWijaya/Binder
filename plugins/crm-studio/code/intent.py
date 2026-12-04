#!/usr/bin/env python3
"""Klasifikasi intent balasan lead — rule-based, Bahasa Indonesia (Fase 2).

Urutan cek MENGIKAT: negasi/opt-out dulu, baru sinyal positif. Alasannya:
"tidak mau" mengandung "mau"; "tidak tertarik" mengandung "tertarik".
Fungsi: classify(teks) -> (intent, confidence, kata_kunci_cocok).

Intent: stop | tolak | tanya_join | tanya_rekening | transaksi |
        tanya_harga | tertarik | negatif | tidak_jelas
"""
import re

# (intent, [frasa/kata kunci], confidence)
# Frasa multi-kata = 0.9; kata kunci tunggal = 0.7.
_RULES: list[tuple[str, list[str], float]] = [
    ("stop", ["berhenti", "stop", "jangan kirim", "jangan hubungi",
              "hapus nomor", "hapus nomer", "unsubscribe", "tolong jangan ganggu",
              "jangan ganggu", "tidak mau dihubungi", "jangan tawarkan lagi"], 0.9),
    ("tolak", ["tidak tertarik", "nggak tertarik", "gak tertarik", "ga tertarik",
               "tidak mau", "nggak mau", "gak mau", "ga mau", "tidak butuh",
               "nggak butuh", "maaf tidak", "tidak dulu", "skip", "jangan tawar",
               "belum butuh", "tidak minat"], 0.9),
    ("tanya_join", ["cara join", "gimana join", "bagaimana join", "cara bergabung",
                    "bagaimana bergabung", "cara daftar", "mau gabung", "mau join",
                    "gimana cara gabung", "bagaimana cara gabung", "syarat join",
                    "syarat gabung"], 0.9),
    ("tanya_rekening", ["nomor rekening", "no rekening", "nomer rekening",
                        "transfer ke mana", "transfer kemana", "bayar ke mana",
                        "bayar kemana", "pembayaran", "rekeningnya", "rekening nya",
                        "minta rekening"], 0.9),
    ("transaksi", ["sudah transfer", "sudah bayar", "bukti transfer", "sudah transaksi",
                   "sudah kirim uang", "sudah tf", "bukti bayar", "sudah lunas"], 0.9),
    ("tanya_harga", ["harga", "biaya", "tarif", "berapa", "paket", "pricelist",
                     "price list", "harganya", "biayanya", "ongkos"], 0.7),
    # Fase 4 B-8: out_of_office — lead sedang tidak di tempat. Dipetakan ke
    # keadaan funnel baru `tunda` (V11 diputuskan 4 Des 2026), bukan Cold.
    ("out_of_office", ["sedang cuti", "lagi cuti", "di luar kota",
                       "sedang di luar negeri", "out of office",
                       "lagi di luar kota", "balik bulan depan"], 0.7),
    ("tertarik", ["tertarik", "boleh", "kirum demo", "kirim demo", "kirim contoh",
                  "lanjut", "boleh coba", "mau coba", "ok kirim", "oke kirim",
                  "silakan kirim", "silahkan kirim", "menarik", "coba dulu",
                  "boleh kirim"], 0.7),
    ("negatif", ["mahal", "tidak cocok", "nggak cocok", "kurang", "jelek", "spam",
                 "mengganggu", "ribet", "kemahalan", "nggak worth", "tidak worth"], 0.7),
]


def _norm(teks: str) -> str:
    t = (teks or "").lower()
    t = re.sub(r"[^a-z0-9\s]", " ", t)
    t = re.sub(r"\s+", " ", t).strip()
    return f" {t} "


def classify(teks: str) -> tuple[str, float, list[str]]:
    """Klasifikasi satu balasan. Return (intent, confidence, kata kunci cocok)."""
    norm = _norm(teks)
    if not norm.strip():
        return "tidak_jelas", 0.5, []
    for intent, phrases, conf in _RULES:
        cocok = [p for p in phrases if f" {p} " in norm or norm.strip() == p
                 or f" {p}" in norm or norm.startswith(f"{p} ")]
        # Pencocokan frasa: cari sebagai substring berbatas kata.
        cocok = []
        for p in phrases:
            if re.search(r"(?<!\w)" + re.escape(p) + r"(?!\w)", norm):
                cocok.append(p)
        if cocok:
            return intent, conf, cocok
    return "tidak_jelas", 0.5, []


# ---------------- Fase 4 B-8: label intent -> laporan mutu sumber ----------------
# Pemetaan intent internal -> label ala MailerFind (§12.1.6), dipakai
# laporan_mutu_sumber di scrape.py. Bukan klasifikasi baru — hanya nama
# label untuk agregat per sumber+mode.
_LABEL_MAILERFIND = {
    "tertarik": "interested",
    "tanya_join": "interested",
    "tanya_rekening": "interested",
    "transaksi": "interested",
    "tanya_harga": "pricing",
    "tolak": "not_interested",
    "negatif": "not_interested",
    "stop": "do_not_contact",
    "out_of_office": "out_of_office",
    "tidak_jelas": "tidak_jelas",
}


def label_mailerfind(intent: str | None) -> str:
    """Intent internal -> label laporan mutu sumber (B-8)."""
    return _LABEL_MAILERFIND.get(intent or "", "tidak_jelas")


if __name__ == "__main__":
    import sys
    for arg in sys.argv[1:]:
        print(arg, "->", classify(arg))
