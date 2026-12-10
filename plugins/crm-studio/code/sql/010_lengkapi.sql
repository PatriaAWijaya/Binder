-- Migrasi CRM Studio 010 — melengkapi database (R20, 5 Des 2026).
-- Vonis Patria 5 Des 2026 ~09:39 WIB: scrape bukan cuma menambah, tapi
-- melengkapi database yang sudah ada (alamat, email, akun sosmed).
-- Idempotent (IF NOT EXISTS).
--
-- 1. Kolom `sosial` JSONB di leads: akun sosial media per platform,
--    mis. {"instagram": "@dk26resto", "tiktok": "@gojekindonesia"}.
--    Satu lead bisa punya banyak akun; `handle` tetap handle utama
--    (yang pertama ditemukan) untuk kompatibilitas lama.
-- 2. Indeks telepon lintas sumber — pencocokan "lead yang sama"
--    kini memakai nomor telepon global (bukan per sumber lagi);
--    UNIQUE (telepon, sumber) di 001 tetap sebagai pengaman
--    duplikat dalam satu sumber (logika aplikasi yang mencegah
--    duplikat lintas sumber — lihat scrape.cari_lead_sama).
ALTER TABLE leads ADD COLUMN IF NOT EXISTS sosial JSONB NOT NULL DEFAULT '{}';
CREATE INDEX IF NOT EXISTS idx_leads_telepon ON leads (telepon)
    WHERE telepon IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_leads_nama_alamat ON leads (nama, alamat);
