-- Migrasi CRM Studio Fase 5 — hardening + peta lead.
-- Idempotent (IF NOT EXISTS). Dibuat: 30 Nov 2026.

-- Koordinat lead untuk peta (nullable: tanpa koordinat = tidak tampil
-- di peta, bukan dikarang). Diisi backfill_koordinat.py dari CSV gosom.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS latitude NUMERIC(9,6);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS longitude NUMERIC(9,6);

-- Pengirim (nomor/bot/page) + warm-up + cap harian per pengirim.
-- Jadwal warm-up (caps.py): hari 1-3 -> 5/hari, 4-7 -> 10, 8-14 -> 20,
-- 15-30 -> 50, 31+ -> cap_maks (default 100/hari).
CREATE TABLE IF NOT EXISTS pengirim (
    channel   TEXT PRIMARY KEY,           -- whatsapp / telegram / messenger
    nomor     TEXT,                       -- id pengirim (nomor WA / id bot / id page)
    mulai     DATE NOT NULL DEFAULT CURRENT_DATE,
    cap_maks  INTEGER NOT NULL DEFAULT 100,
    aktif     BOOLEAN NOT NULL DEFAULT TRUE
);

-- Seed pengirim: TIDAK disertakan di paket (nomor pilot adalah
-- data nyata). Operator mendaftarkan pengirim sendiri sesudah
-- instalasi:
--   python3 code/caps.py --channel whatsapp --daftarkan <nomor> --mulai YYYY-MM-DD
-- Tanpa baris pengirim, cap default 100/hari berlaku (lihat code/caps.py).
