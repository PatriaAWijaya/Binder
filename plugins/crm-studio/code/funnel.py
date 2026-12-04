#!/usr/bin/env python3
"""State machine funnel CRM Studio — Cold / Warm / Hot / Tunda / Blokir
(Fase 1b + 2; Fase 4 B-8: keadaan `tunda` untuk `out_of_office`, V11).

Aturan mengikuti `followup-pipeline.md` §2 + penajaman di `fase2-design.md` §4:
`tanya_join` / `tanya_rekening` / `transaksi` dari Cold LANGSUNG ke Hot
(definisi Hot adalah isi balasannya, bukan harus lewat Warm dulu).
Transisi ilegal ditolak (raise ValueError), bukan diam-diam. Setiap transisi
menulis audit ke `memories` (R6).
"""
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

import crm_db as db

WIB = ZoneInfo("Asia/Jakarta")

# intent -> (dari_yang_boleh, ke, butuh_flag_atensi)
# Fase 4 B-8 (V11 diputuskan 4 Des 2026): `out_of_office` masuk keadaan
# funnel baru `tunda`, bukan dipaksakan ke Cold. Dari `tunda`, balasan
# baru yang menandakan kembali aktif memindahkan lead lagi (Warm/Hot
# bila tertarik, Cold bila negatif, Blokir bila menolak/stop) — jadi
# lead tunda tidak macet; `kembali` (trigger) + `sweep_tunda` di bawah
# yang mengembalikan ke Cold sesudah jeda.
_TRANSISI_BALASAN = {
    "tertarik": ({"cold", "warm", "tunda"}, "warm", False),
    "tanya_harga": ({"cold", "warm", "tunda"}, "warm", False),
    "tanya_join": ({"cold", "warm", "tunda"}, "hot", False),
    "tanya_rekening": ({"cold", "warm", "tunda"}, "hot", False),
    "transaksi": ({"cold", "warm", "tunda"}, "hot", False),
    "negatif": ({"cold", "warm", "tunda"}, "cold", True),
    "out_of_office": ({"cold", "warm", "hot"}, "tunda", True),
    "tolak": ({"cold", "warm", "hot", "tunda"}, "blokir", False),
    "stop": ({"cold", "warm", "hot", "tunda"}, "blokir", False),
    "tidak_jelas": ({"cold", "warm", "tunda"}, "warm", False),  # merespon tapi tak jelas = tetap Warm
}


def get_stage(lead_id: str) -> dict | None:    return db.query_one(
        "SELECT lead_id, kategori, alasan, flag_atensi, interest_dicoba, "
        "campaign_id, cta, tahap_percakapan, durasi_detik, jam, updated_at "
        "FROM lead_stages WHERE lead_id = %s" % db.esc(lead_id))


def _hitung_tahap_dan_durasi(lead_id: str) -> tuple[int, int | None]:
    """tahap = jumlah balasan masuk sejauh ini; durasi = detik sejak pesan
    keluar pertama sampai balasan masuk terakhir (bila ada)."""
    rows = db.query(
        "SELECT arah, waktu FROM messages WHERE lead_id = %s ORDER BY waktu"
        % db.esc(lead_id))
    masuk = [r for r in rows if r["arah"] == "masuk"]
    keluar = [r for r in rows if r["arah"] == "keluar"]
    tahap = len(masuk)
    durasi = None
    if keluar and masuk:
        t0 = datetime.fromisoformat(keluar[0]["waktu"])
        t1 = datetime.fromisoformat(masuk[-1]["waktu"])
        durasi = max(0, int((t1 - t0).total_seconds()))
    return tahap, durasi


def _audit_memori(lead_id: str, teks: str) -> None:
    db.exec_sql(
        "INSERT INTO memories (lead_id, ringkasan) VALUES (%s, %s)"
        % (db.esc(lead_id), db.esc(teks)))


def advance_stage(lead_id: str, trigger: str, intent: str | None = None,
                  campaign_id: str | None = None, cta: str | None = None,
                  alasan: str | None = None) -> dict:
    """Pindahkan stage satu lead. trigger: 'reply' | 'timeout' | 'kembali' |
    'recontact'. Return dict {lead_id, dari, ke, intent, alasan}."""
    stage = get_stage(lead_id)
    if stage is None:
        raise ValueError(f"lead {lead_id} belum punya baris lead_stages")
    dari = stage["kategori"]

    if trigger == "reply":
        if intent is None:
            raise ValueError("trigger reply butuh intent")
        if intent not in _TRANSISI_BALASAN:
            raise ValueError(f"intent tidak dikenal: {intent}")
        boleh, ke, flag = _TRANSISI_BALASAN[intent]
        if dari not in boleh:
            raise ValueError(f"transisi {dari} -> {ke} (intent {intent}) tidak diizinkan")
        if dari == ke and intent == "tidak_jelas":
            # Tetap Warm, tapi tetap catat tahap naik.
            ke = dari
    elif trigger == "timeout":
        if dari != "warm":
            raise ValueError(f"timeout hanya berlaku dari warm (sekarang {dari})")
        ke, flag = "cold", True
    elif trigger == "kembali":
        # Fase 4 B-8: kembalikan lead Tunda ke Cold sesudah jeda (dipakai
        # sweep_tunda + pengembalian manual). Flag atensi: follow-up
        # berikutnya pakai interest berbeda (pola timeout Warm -> Cold).
        if dari != "tunda":
            raise ValueError(f"kembali hanya berlaku dari tunda (sekarang {dari})")
        ke, flag = "cold", True
    elif trigger == "recontact":
        raise ValueError("recontact memakai recontact_blocked(), bukan advance_stage()")
    else:
        raise ValueError(f"trigger tidak dikenal: {trigger}")

    tahap, durasi = _hitung_tahap_dan_durasi(lead_id)
    interest = stage.get("interest_dicoba") or []
    if flag and campaign_id:
        camp = db.query_one("SELECT nama FROM campaigns WHERE id = %s" % db.esc(campaign_id))
        nama_camp = camp["nama"] if camp else str(campaign_id)
        if nama_camp not in interest:
            interest.append(nama_camp)

    alasan_txt = alasan or f"{trigger}:{intent}" if intent else alasan or trigger
    db.exec_sql(
        "UPDATE lead_stages SET kategori = %s, alasan = %s, flag_atensi = %s, "
        "interest_dicoba = %s, campaign_id = %s, cta = %s, tahap_percakapan = %s, "
        "durasi_detik = %s, jam = now(), updated_at = now() WHERE lead_id = %s"
        % (db.esc(ke), db.esc(alasan_txt), "TRUE" if flag else "FALSE",
           "ARRAY[" + ",".join(db.esc(i) for i in interest) + "]" if interest else "'{}'",
           db.esc(campaign_id) if campaign_id else "NULL",
           db.esc(cta) if cta else ("NULL" if stage.get("cta") is None else db.esc(stage["cta"])),
           tahap, durasi if durasi is not None else "NULL", db.esc(lead_id)))
    _audit_memori(lead_id, f"Stage {dari} -> {ke} ({alasan_txt})"
                           + (f"; CTA: {cta}" if cta else ""))
    return {"lead_id": lead_id, "dari": dari, "ke": ke, "intent": intent,
            "alasan": alasan_txt, "flag_atensi": flag, "tahap": tahap}


# ---------------- Fase 4 B-8: label intent -> funnel ----------------
# Pemetaan label (§12.1.6) ke intent internal. `wrong_person` dan
# `unsubscribe` tidak punya intent sendiri: keduanya dipetakan ke intent
# yang menghasilkan funnel yang sama (tolak -> Blokir; wrong_person ->
# Cold + flag "data salah" via alasan). `out_of_office` -> keadaan
# funnel baru `tunda` (V11 diputuskan 4 Des 2026; bukan lagi fallback
# Cold + flag atensi).
LABEL_KE_INTENT = {
    "interested": "tertarik",
    "pricing": "tanya_harga",
    # not_interested = kurang tertarik -> Cold + flag atensi (bukan Blokir:
    # Blokir hanya untuk penolakan tegas / stop, sesuai followup-pipeline).
    "not_interested": "negatif",
    "wrong_person": "negatif",
    "do_not_contact": "stop",
    "unsubscribe": "stop",
    "out_of_office": "out_of_office",
}


def advance_dari_label(lead_id: str, label: str, campaign_id: str | None = None,
                       cta: str | None = None) -> dict:
    """Terima satu label intent (B-8) -> pindahkan stage lead.

    `wrong_person` sengaja dipetakan ke Cold + flag atensi + alasan
    "data salah" (bukan ke Blokir): lead-nya salah orang, bukan menolak.
    Return hasil advance_stage + label yang dipakai."""
    if label not in LABEL_KE_INTENT:
        raise ValueError(f"label tidak dikenal: {label}")
    intent = LABEL_KE_INTENT[label]
    alasan = f"label:{label}" if label != "wrong_person" else "label:wrong_person (data salah)"
    return advance_stage(lead_id, "reply", intent=intent,
                         campaign_id=campaign_id, cta=cta, alasan=alasan)


def sweep_timeout(jeda_hari: int = 2) -> list[dict]:
    """Pindahkan Warm tanpa balasan melewati jeda kembali ke Cold (flag atensi).
    Kriteria: balasan masuk terakhir (atau pesan keluar pertama) lebih lama
    dari jeda_hari. Return daftar hasil transisi."""
    rows = db.query(
        "SELECT ls.lead_id, ls.campaign_id, "
        "COALESCE(MAX(CASE WHEN m.arah='masuk' THEN m.waktu END), "
        "MAX(CASE WHEN m.arah='keluar' THEN m.waktu END)) AS terakhir "
        "FROM lead_stages ls LEFT JOIN messages m ON m.lead_id = ls.lead_id "
        "WHERE ls.kategori = 'warm' GROUP BY ls.lead_id, ls.campaign_id")
    hasil = []
    now = datetime.now(timezone.utc)
    for r in rows:
        terakhir = r["terakhir"]
        if not terakhir:
            continue
        t = datetime.fromisoformat(terakhir)
        if (now - t).days >= jeda_hari:
            hasil.append(advance_stage(
                r["lead_id"], "timeout", campaign_id=r["campaign_id"],
                alasan=f"timeout: tidak ada balasan >= {jeda_hari} hari"))
    return hasil


def sweep_tunda(jeda_hari: int = 14) -> list[dict]:
    """Kembalikan lead Tunda yang sudah melewati jeda ke Cold (flag atensi).

    Jeda dihitung sejak lead masuk keadaan Tunda (lead_stages.updated_at),
    bukan sejak balasan terakhir — balasan `out_of_office` sendiri yang
    membuatnya tunda, jadi patokannya kapan ia ditunda. Default 14 hari:
    cuti / di luar kota biasanya mingguan; lead yang kembali lebih cepat
    tidak menunggu sweep — balasannya sendiri memindahkannya (Warm/Hot).
    Return daftar hasil transisi."""
    rows = db.query(
        "SELECT lead_id, campaign_id, updated_at FROM lead_stages "
        "WHERE kategori = 'tunda'")
    hasil = []
    now = datetime.now(timezone.utc)
    for r in rows:
        t = r["updated_at"]
        if t is None:
            continue
        if isinstance(t, str):
            t = datetime.fromisoformat(t)
        if (now - t).days >= jeda_hari:
            hasil.append(advance_stage(
                r["lead_id"], "kembali", campaign_id=r["campaign_id"],
                alasan=f"kembali: tunda >= {jeda_hari} hari"))
    return hasil


def recontact_blocked(lead_lama_id: str, telepon_baru: str,
                      channel: str = "whatsapp") -> dict:
    """Hubungi lagi lead yang diblokir dengan akun/nomor baru (followup-pipeline §1).
    Membuat lead Cold BARU yang tertaut (blokir_asal_id) ke lead lama;
    entri blokir lama TETAP tersimpan sebagai riwayat."""
    lama = db.query_one(
        "SELECT * FROM leads WHERE id = %s" % db.esc(lead_lama_id))
    if lama is None:
        raise ValueError(f"lead lama {lead_lama_id} tidak ditemukan")
    stage_lama = get_stage(lead_lama_id)
    if stage_lama is None or stage_lama["kategori"] != "blokir":
        raise ValueError("recontact hanya untuk lead berstatus blokir")
    telepon = db.norm_phone(telepon_baru)
    if not telepon:
        raise ValueError(f"telepon baru tidak valid: {telepon_baru}")
    baru_id = db.insert_returning_id(
        "INSERT INTO leads (nama, telepon, email, website, kota, alamat, kategori, "
        "rating, jumlah_ulasan, sumber, mode, asal_grup, minat, skor, blokir_asal_id) "
        "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) "
        "RETURNING id"
        % (db.esc(lama["nama"]), db.esc(telepon),
           db.esc(lama.get("email")), db.esc(lama.get("website")),
           db.esc(lama.get("kota")), db.esc(lama.get("alamat")),
           db.esc(lama.get("kategori")),
           lama.get("rating") if lama.get("rating") is not None else "NULL",
           lama.get("jumlah_ulasan") if lama.get("jumlah_ulasan") is not None else "NULL",
           db.esc(lama["sumber"]), db.esc(lama.get("mode")),
           db.esc(lama.get("asal_grup")),
           "ARRAY[" + ",".join(db.esc(m) for m in (lama.get("minat") or [])) + "]"
           if lama.get("minat") else "'{}'",
           lama.get("skor") or 0, db.esc(lead_lama_id)))
    baru_id = baru_id
    db.exec_sql(
        "INSERT INTO lead_stages (lead_id, kategori, alasan) VALUES (%s, 'cold', %s)"
        % (db.esc(baru_id),
           db.esc(f"kontak ulang dari blokir {lead_lama_id} via nomor baru")))
    _audit_memori(baru_id, f"Cold baru dari kontak ulang blokir {lead_lama_id}")
    _audit_memori(lead_lama_id, f"Dihubungi lagi sebagai lead baru {baru_id} (nomor baru)")
    return {"lead_lama_id": lead_lama_id, "lead_baru_id": baru_id,
            "telepon_baru": telepon, "kategori": "cold"}


if __name__ == "__main__":
    import sys
    print(get_stage(sys.argv[1]) if len(sys.argv) > 1 else "pakai: funnel.py <lead_id>")
