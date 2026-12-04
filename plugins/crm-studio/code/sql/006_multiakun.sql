-- Migrasi CRM Studio Fase 3 (G3) — registri akun bersama multi-akun.
-- Idempotent (IF NOT EXISTS). Dibuat: 4 Des 2026.
--
-- Satu registri yang sama dipakai channels.py (sisi kirim) dan scrape.py
-- (sisi scrape, Fase 4 B-5), supaya satu akun tidak dipakai ganda tanpa sadar.
-- Status akun: aktif / warm-up / terbatas / putus.
-- Handle HANYA nama/nomor tampil (bukan token/secret — tidak ada kredensial
-- di tabel ini; kredensial tetap di berkas .env mode 600 / konektor aman).

CREATE TABLE IF NOT EXISTS akun_operator (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel       TEXT NOT NULL,              -- whatsapp / telegram / messenger /
                                              -- instagram / threads / linkedin / tiktok
    handle        TEXT NOT NULL,              -- nomor WA / @username / nama Page
    nama_tampilan TEXT,                       -- nama yang tampil di UI
    status        TEXT NOT NULL DEFAULT 'warm-up', -- aktif / warm-up / terbatas / putus
    default_akun  BOOLEAN NOT NULL DEFAULT FALSE,
    mulai         DATE NOT NULL DEFAULT CURRENT_DATE,
    cap_maks      INTEGER NOT NULL DEFAULT 100,
    dibuat        TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (channel, handle),
    CHECK (status IN ('aktif', 'warm-up', 'terbatas', 'putus'))
);
CREATE INDEX IF NOT EXISTS idx_akun_channel ON akun_operator(channel);
-- Paling banyak satu akun default per channel (partial unique index).
CREATE UNIQUE INDEX IF NOT EXISTS idx_akun_default_per_channel
    ON akun_operator(channel) WHERE default_akun;

-- Pengirim yang dipilih per campaign (NULL = pakai akun default channel itu).
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS akun_operator_id UUID
    REFERENCES akun_operator(id) ON DELETE SET NULL;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS rotasi_akun BOOLEAN
    NOT NULL DEFAULT FALSE;

-- Akun pengirim / penerima per pesan (NULL = pesan lama, sebelum Fase 3;
-- untuk pesan lama, akun default channel itu dianggap pemiliknya).
ALTER TABLE messages ADD COLUMN IF NOT EXISTS akun_operator_id UUID
    REFERENCES akun_operator(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_messages_akun ON messages(akun_operator_id)
    WHERE akun_operator_id IS NOT NULL;

-- Seed akun: TIDAK disertakan di paket (akun nyata adalah data
-- pribadi operator). Sesudah instalasi, tautkan akun sendiri dari
-- Studio: Pengaturan -> Channel -> Tautkan akun (tanpa token).
