-- Migrasi CRM Studio 012 — balasan chat real-time + takeover (R48, Tahap 1).
-- Vonis Patria 7 Des 2026 17:42 WIB "lanjutkan sampai selesai, tak perlu
-- minta approval lagi". Jalur cadangan 1.0 (logs/fase1-00-model-gate.md):
-- rule-based penafsir utama, qwen2.5:3b penafsir ikatan/penyusun draf,
-- manusia untuk semua ambigu. Playbook v1.0-draf BELUM ditandatangani
-- (15 isian Lampiran A kosong) — worker HANYA mengirim otomatis balasan
-- template yang tidak menyatakan apa pun yang butuh data playbook.
--
-- Tabel baru mengikuti desain logs/desain-balasan-realtime-persuasif-2026-12-07.md §5:
-- balasan_ai, mode_lead_ai, closing, pemicu_panggilan. Ditambah dua yang
-- dibutuhkan implementasi antrean + idempotensi webhook (rencana §2 1.2):
-- antrean_balasan (antrean worker; webhook hanya mencatat + mengantrekan,
-- jawab 200 <1 detik) dan kolom messages.provider_msg_id (kunci dedup).
-- balasan_ai.draf_teks menampung draf model untuk operator (tidak ada di
-- desain — ditambahkan supaya panel tinjauan bisa menampilkan draf).
-- Idempotent (IF NOT EXISTS / ON CONFLICT DO NOTHING).

-- 1. balasan_ai — log keputusan tiap balasan otomatis (satu baris per
--    balasan AI, bukan per pesan masuk).
CREATE TABLE IF NOT EXISTS balasan_ai (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    message_masuk_id UUID REFERENCES messages(id),
    message_keluar_id UUID REFERENCES messages(id),
    lead_id          UUID NOT NULL REFERENCES leads(id),
    channel          TEXT NOT NULL,
    intent_masuk     TEXT,
    tafsiran_model   JSONB,
    keputusan        TEXT NOT NULL, -- kirim / antrekan / ditolak / serahkan_manusia
    alasan           TEXT,
    playbook_versi   TEXT NOT NULL DEFAULT 'v1.0-draf',
    model            TEXT,          -- nama model, atau 'template', atau NULL
    confidence       REAL,          -- confidence RULE-based yang dipakai (0.9/0.7/0.5);
                                    -- confidence model TIDAK PERNAH jadi gerbang kirim
                                    -- (fase1-00 §4.7: gema contoh skema) — angkanya
                                    -- hanya tersimpan di dalam tafsiran_model JSONB
    draf_teks        TEXT,          -- draf model untuk operator (bila ada)
    ditinjau         BOOLEAN NOT NULL DEFAULT FALSE,
    ditinjau_oleh    TEXT,
    ditinjau_waktu   TIMESTAMPTZ,
    waktu            TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_balasan_ai_lead ON balasan_ai(lead_id, waktu);
CREATE INDEX IF NOT EXISTS idx_balasan_ai_tinjau ON balasan_ai(ditinjau, waktu)
    WHERE NOT ditinjau;

-- 2. mode_lead_ai — keadaan otonomi AI per lead.
--    ai_aktif: AI boleh membalas. jeda_manusia: AI berhenti sementara,
--    kembali otomatis ke ai_aktif sesudah 24 jam tanpa aktivitas operator
--    (R48-K10 — worker menyapu baris kedaluwarsa tiap siklus).
--    manusia_saja: AI tidak pernah membalas sampai operator melepas manual.
CREATE TABLE IF NOT EXISTS mode_lead_ai (
    lead_id     UUID PRIMARY KEY REFERENCES leads(id),
    mode        TEXT NOT NULL DEFAULT 'ai_aktif'
                CHECK (mode IN ('ai_aktif', 'jeda_manusia', 'manusia_saja')),
    diubah_oleh TEXT,
    diubah_waktu TIMESTAMPTZ NOT NULL DEFAULT now(),
    alasan      TEXT
);
INSERT INTO mode_lead_ai (lead_id, mode, diubah_oleh, alasan)
    SELECT id, 'ai_aktif', 'migrasi-012', 'baris awal untuk lead yang sudah ada'
    FROM leads
    ON CONFLICT (lead_id) DO NOTHING;

-- 3. closing — hasil closing di atas Hot (janji_temu / transaksi).
--    Nominal HANYA bila lead menyebutnya (R5) — worker Tahap 1 TIDAK
--    mengekstrak nominal otomatis dari teks bebas (risiko karangan);
--    nominal diisi operator. Janji temu dicatat operator (Tahap 3).
CREATE TABLE IF NOT EXISTS closing (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id      UUID NOT NULL REFERENCES leads(id),
    jenis        TEXT NOT NULL CHECK (jenis IN ('janji_temu', 'transaksi')),
    waktu_hasil  TIMESTAMPTZ NOT NULL DEFAULT now(),
    waktu_janji  TIMESTAMPTZ,
    nominal      NUMERIC,
    bukti        TEXT,
    channel      TEXT,
    dicatat_oleh TEXT NOT NULL DEFAULT 'ai', -- ai / manusia / suara
    dibatalkan   BOOLEAN NOT NULL DEFAULT FALSE,
    alasan_batal TEXT
);
CREATE INDEX IF NOT EXISTS idx_closing_lead ON closing(lead_id, waktu_hasil);

-- 4. pemicu_panggilan — antrean panggilan dari chat (antarmuka ke worker
--    suara Tahap 2; Tahap 1 hanya menulis baris P1, belum ada yang membaca).
CREATE TABLE IF NOT EXISTS pemicu_panggilan (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id         UUID NOT NULL REFERENCES leads(id),
    pemicu          TEXT NOT NULL, -- P1 / P2 / P3 / P4
    pesan_pemicu_id UUID REFERENCES messages(id),
    status          TEXT NOT NULL DEFAULT 'menunggu'
                    CHECK (status IN ('menunggu', 'dijadwalkan', 'menelepon',
                                     'selesai', 'gagal', 'dibatalkan', 'terlewat')),
    waktu_diminta   TIMESTAMPTZ,
    ringkasan_thread TEXT,
    hasil           JSONB
);
CREATE INDEX IF NOT EXISTS idx_pemicu_status ON pemicu_panggilan(status, id);

-- 5. antrean_balasan — antrean worker balasan real-time.
--    Webhook menulis baris 'menunggu' lalu menjawab 200; worker mengambilnya.
--    provider_msg_id = kunci idempotensi (UNIQUE bila terisi): webhook yang
--    sama yang datang dua kali hanya menghasilkan satu baris antrean.
--    proses_sesudah = tunda proses sampai waktu ini (debounce sudah lewat
--    15 detik tapi gerbang meminta antrekan, mis. di luar jam aktif / cap).
CREATE TABLE IF NOT EXISTS antrean_balasan (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    message_masuk_id UUID REFERENCES messages(id),
    provider_msg_id  TEXT,
    lead_id          UUID NOT NULL REFERENCES leads(id),
    channel          TEXT NOT NULL,
    status           TEXT NOT NULL DEFAULT 'menunggu'
                     CHECK (status IN ('menunggu', 'diproses', 'selesai',
                                      'ditolak', 'gagal')),
    proses_sesudah   TIMESTAMPTZ,
    alasan           TEXT,
    dibuat           TIMESTAMPTZ NOT NULL DEFAULT now(),
    diproses_waktu   TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_antrean_provider_msg
    ON antrean_balasan(provider_msg_id) WHERE provider_msg_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_antrean_status
    ON antrean_balasan(status, dibuat);

-- 6. Kolom baru di messages: asal + playbook_versi + provider_msg_id.
ALTER TABLE messages ADD COLUMN IF NOT EXISTS asal TEXT;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS playbook_versi TEXT;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS provider_msg_id TEXT;
CREATE INDEX IF NOT EXISTS idx_messages_provider_msg
    ON messages(provider_msg_id) WHERE provider_msg_id IS NOT NULL;

-- 7. Kolom baru di lead_stages: persetujuan suara (UU PDP) + izin WA
--    (Meta) + terakhir_dibalas_ai (hitung jeda + 3 balasan beruntun).
ALTER TABLE lead_stages ADD COLUMN IF NOT EXISTS persetujuan_suara BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE lead_stages ADD COLUMN IF NOT EXISTS persetujuan_suara_waktu TIMESTAMPTZ;
ALTER TABLE lead_stages ADD COLUMN IF NOT EXISTS persetujuan_suara_sumber TEXT;
ALTER TABLE lead_stages ADD COLUMN IF NOT EXISTS izin_wa BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE lead_stages ADD COLUMN IF NOT EXISTS izin_wa_kedaluwarsa TIMESTAMPTZ;
ALTER TABLE lead_stages ADD COLUMN IF NOT EXISTS terakhir_dibalas_ai TIMESTAMPTZ;
