-- Skema CRM Studio Fase 1 — Postgres 16 (+pgvector bila tersedia; embedding Fase 2)
-- Dibuat: 30 Nov 2026. Sumber kebenaran tunggal (R13). Semua waktu WIB (UTC+7) di aplikasi.
-- Funnel: cold/warm/hot/blokir (followup-pipeline.md) — menggantikan model 7 stage.

CREATE TABLE IF NOT EXISTS leads (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama            TEXT NOT NULL,
    telepon         TEXT,
    email           TEXT,
    website         TEXT,
    kota            TEXT,
    alamat          TEXT,
    kategori        TEXT,
    rating          NUMERIC(2,1),
    jumlah_ulasan   INTEGER,
    sumber          TEXT NOT NULL,          -- maps / wa_group / telegram / csv
    mode            TEXT,                   -- keyword / followers / hashtag / dll
    asal_grup       TEXT,
    minat           TEXT[] DEFAULT '{}',    -- tags interest
    skor            INTEGER DEFAULT 0,
    status_email    TEXT DEFAULT 'belum_cek', -- valid / risky / invalid / belum_cek
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (telepon, sumber)
);

CREATE TABLE IF NOT EXISTS segments (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama        TEXT NOT NULL,
    aturan      JSONB NOT NULL DEFAULT '{}',
    cluster_id  TEXT,
    jumlah_lead INTEGER NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS campaigns (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama        TEXT NOT NULL,
    segment_id  UUID REFERENCES segments(id),
    channel     TEXT NOT NULL DEFAULT 'whatsapp', -- whatsapp / messenger / telegram / instagram
    aturan      JSONB NOT NULL DEFAULT '{}',      -- jeda, maks follow-up, jam aktif, batas harian
    status      TEXT NOT NULL DEFAULT 'draft',    -- draft / berjalan / berhenti / selesai
    arahan      TEXT,                             -- brief umum Patria (followup-pipeline.md §4)
    dibuat_oleh TEXT NOT NULL DEFAULT 'patria',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id     UUID NOT NULL REFERENCES leads(id),
    campaign_id UUID REFERENCES campaigns(id),
    arah        TEXT NOT NULL,              -- keluar / masuk
    isi         TEXT NOT NULL,
    channel     TEXT NOT NULL DEFAULT 'whatsapp',
    status      TEXT NOT NULL DEFAULT 'terkirim', -- terkirim / dibaca / dibalas / gagal / draf
    waktu       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_messages_lead ON messages(lead_id, waktu);

CREATE TABLE IF NOT EXISTS lead_stages (
    lead_id           UUID PRIMARY KEY REFERENCES leads(id),
    kategori          TEXT NOT NULL DEFAULT 'cold', -- cold / warm / hot / blokir
    alasan            TEXT,
    flag_atensi       BOOLEAN NOT NULL DEFAULT FALSE, -- butuh campaign interest berbeda
    interest_dicoba   TEXT[] DEFAULT '{}',
    campaign_id       UUID REFERENCES campaigns(id),
    cta               TEXT,
    tahap_percakapan  INTEGER NOT NULL DEFAULT 0,
    durasi_detik      INTEGER,
    jam               TIMESTAMPTZ,
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (kategori IN ('cold','warm','hot','blokir'))
);
CREATE INDEX IF NOT EXISTS idx_lead_stages_kategori ON lead_stages(kategori);

CREATE TABLE IF NOT EXISTS memories (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id     UUID NOT NULL REFERENCES leads(id),
    ringkasan   TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_memories_lead ON memories(lead_id, created_at);
