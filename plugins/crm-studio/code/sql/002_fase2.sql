-- Migrasi CRM Studio Fase 2 — 30 Nov 2026
-- Dijalankan sebagai role crm_studio (ekstensi vector sudah ada dari pemulihan).
-- 1. Embedding lead (Lapis 2 segmentasi, dari J1 Colab all-MiniLM-L6-v2, 384 dim)
ALTER TABLE leads ADD COLUMN IF NOT EXISTS embedding vector(384);
-- 2. Tautan kontak-ulang dari Blokir (lead Cold baru -> lead lama yang diblokir)
ALTER TABLE leads ADD COLUMN IF NOT EXISTS blokir_asal_id UUID REFERENCES leads(id);
-- 3. Keanggotaan lead <-> segmen (Lapis 1 aturan + Lapis 2 cluster)
CREATE TABLE IF NOT EXISTS lead_segments (
    lead_id    UUID NOT NULL REFERENCES leads(id),
    segment_id UUID NOT NULL REFERENCES segments(id),
    PRIMARY KEY (lead_id, segment_id)
);
-- 4. Intent terdeteksi per pesan masuk (audit R6)
ALTER TABLE messages ADD COLUMN IF NOT EXISTS intent TEXT;
-- 5. Indeks kemiripan (HNSW, pgvector >= 0.5). Bila gagal di versi lama: bukan blocker.
CREATE INDEX IF NOT EXISTS idx_leads_embedding
    ON leads USING hnsw (embedding vector_cosine_ops);
