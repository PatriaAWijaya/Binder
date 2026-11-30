-- Migrasi CRM Studio — media campaign (vonis UI 3 kolom Patria,
-- 30 Nov 2026 14:16 WIB: kolom kanan menu campaign berisi materi
-- campaign + media yang akan disebarkan).
-- Idempotent (IF NOT EXISTS). Dibuat: 30 Nov 2026.

CREATE TABLE IF NOT EXISTS campaign_media (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id   UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    nama_file     TEXT NOT NULL,              -- nama berkas (disanitasi, tanpa path)
    jenis         TEXT NOT NULL DEFAULT 'dokumen', -- gambar / video / dokumen
    ukuran        BIGINT NOT NULL DEFAULT 0,  -- byte
    path          TEXT NOT NULL,              -- path relatif di code/data/media/
    diunggah_oleh TEXT NOT NULL DEFAULT 'patria',
    dibuat        TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (campaign_id, nama_file)
);
