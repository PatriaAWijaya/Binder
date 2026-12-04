-- Migrasi CRM Studio Fase 4 (B-1 s.d. B-10) — 4 Des 2026.
-- Idempotent (IF NOT EXISTS). Dibuat saat build Fase 4.
--
-- 1. Job scrape + enrichment (B-1/B-3): satu tabel untuk kedua jenis job.
--    status: antre / berjalan / jeda / selesai / gagal / dibatalkan.
--    akun_operator_id dicatat (kolom disiapkan untuk B-5; rotasi sisi scrape
--    DIBLOKIR V5 — kolom tetap NULL sampai vonis akun operator ada).
-- 2. Preset enrichment tersimpan (B-3): "Resto lengkap" + "Hemat".
-- 3. Field kanonis prospek (B-2): handle, bio, pengikut, engagement.
--    Tanpa satu pun nomor/akun nyata di berkas ini (tidak ada seed akun).

-- Field kanonis prospek (B-2, crm-scrape.md §12.1.2).
ALTER TABLE leads ADD COLUMN IF NOT EXISTS handle TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS bio TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS pengikut INTEGER;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS engagement NUMERIC(6,4);
CREATE INDEX IF NOT EXISTS idx_leads_handle ON leads (sumber, handle)
    WHERE handle IS NOT NULL;

-- Job scrape + enrichment (B-1/B-3/B-4).
CREATE TABLE IF NOT EXISTS scrape_jobs (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_jenis        TEXT NOT NULL DEFAULT 'scrape', -- scrape / enrichment
    sumber           TEXT NOT NULL,                  -- maps / instagram /
                                                     -- threads / tiktok / csv
    mode             TEXT,                           -- keyword / pencarian-publik /
                                                     -- profil / enrichment:<preset>
    parameter        JSONB NOT NULL DEFAULT '{}',
    status           TEXT NOT NULL DEFAULT 'antre',  -- antre / berjalan / jeda /
                                                     -- selesai / gagal / dibatalkan
    progres          JSONB NOT NULL DEFAULT '{}',    -- {terkumpul, target, disimpan,
                                                     --  validasi, diterapkan}
    pemakaian_terukur INTEGER NOT NULL DEFAULT 0,    -- lead dgn kontak ketemu (B-4)
    biaya_usd        NUMERIC(10,4) NOT NULL DEFAULT 0,
    biaya_per_kontak NUMERIC(10,4) NOT NULL DEFAULT 0,
    akun_operator_id UUID REFERENCES akun_operator(id) ON DELETE SET NULL,
    hasil            JSONB NOT NULL DEFAULT '[]',    -- baris kanonis (B-2)
    dibuat           TIMESTAMPTZ NOT NULL DEFAULT now(),
    mulai            TIMESTAMPTZ,
    selesai          TIMESTAMPTZ,
    galat            TEXT,
    pid              INTEGER,
    CHECK (job_jenis IN ('scrape', 'enrichment')),
    CHECK (status IN ('antre', 'berjalan', 'jeda', 'selesai', 'gagal',
                      'dibatalkan'))
);
CREATE INDEX IF NOT EXISTS idx_scrape_jobs_status ON scrape_jobs (status, dibuat DESC);
CREATE INDEX IF NOT EXISTS idx_scrape_jobs_sumber ON scrape_jobs (sumber, dibuat DESC);

-- Preset enrichment tersimpan (B-3). Langkah memakai nama kita sendiri
-- (bio_parse, website_crawl, verifikasi, tebak_nama) — BUKAN nama MailerFind.
CREATE TABLE IF NOT EXISTS enrichment_presets (
    id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama    TEXT NOT NULL UNIQUE,
    langkah JSONB NOT NULL DEFAULT '[]',
    dibuat  TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO enrichment_presets (nama, langkah) VALUES
    ('Resto lengkap', '["bio_parse", "website_crawl", "verifikasi", "tebak_nama"]'::jsonb),
    ('Hemat', '["bio_parse", "tebak_nama"]'::jsonb)
ON CONFLICT (nama) DO NOTHING;
