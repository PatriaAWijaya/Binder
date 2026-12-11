-- Migrasi CRM Studio 013 — log panggilan suara (R48, Tahap 2).
-- Vonis Patria 7 Des 2026 21:44 WIB "selesaikan CRM Studio, perbaiki
-- BINDER, integrasi CRM ke BINDER, push, build installer" + program
-- order "lanjutkan tanpa approval lagi" (21:42 WIB). Gate Tahap 1 HIJAU
-- 244/244 + pilot 1.4 LENGKAP 3a-3f (8 Des 2026) -> Tahap 2 jalan.
--
-- Satu baris per PERCOBAAN panggilan (bukan per pemicu): pemicu yang
-- sama bisa dicoba maks 2x (workflow suara §3.3) sehingga hitungan
-- percobaan + jeda retry dibaca dari tabel ini, bukan dari
-- pemicu_panggilan (yang tidak punya kolom percobaan/waktu).
-- Idempotent (IF NOT EXISTS). Diterapkan sebagai crm_studio lewat
-- start-crm-studio.sh (seperti 012) supaya pemilik tabel benar —
-- JANGAN via `su postgres` tanpa OWNER TO sesudahnya (pelajaran
-- Tahap 1: tabel milik postgres mematahkan pg_dump backup.py).

CREATE TABLE IF NOT EXISTS panggilan_suara (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pemicu_id       UUID REFERENCES pemicu_panggilan(id),
    lead_id         UUID NOT NULL REFERENCES leads(id),
    nomor           TEXT NOT NULL, -- E.164 62... (yang didial)
    jalur           TEXT NOT NULL DEFAULT 'loopback'
                    CHECK (jalur IN ('loopback', 'wa', 'pstn')),
                    -- loopback = penelepon simulasi Asterisk (lab saja);
                    -- wa = Business Calling API (R47, butuh onboarding);
                    -- pstn = Telnyx (butuh akun). Daemon worker MENOLAK
                    -- dial jalur loopback untuk pemicu nyata (hanya
                    -- --uji-panggilan yang boleh) — panggilan simulasi
                    -- tidak boleh tercatat sebagai hasil untuk lead nyata.
    status          TEXT NOT NULL DEFAULT 'menunggu'
                    CHECK (status IN ('menunggu', 'menelepon', 'selesai',
                                     'gagal', 'tidak_dijawab', 'dibatalkan')),
    hasil           TEXT CHECK (hasil IN ('janji_temu', 'minat',
                                         'minta_telepon_balik', 'menolak',
                                         'tidak_dijawab', 'gagal_teknis',
                                         'transfer')),
                    -- janji_temu/minat/minta_telepon_balik/menolak/
                    -- tidak_dijawab/gagal_teknis = desain §6.3;
                    -- transfer = lead minta manusia, diteruskan ke operator.
    percobaan_ke    INT NOT NULL DEFAULT 1, -- 1..2 (workflow §3.3)
    durasi_detik    INT, -- durasi panggilan tersambung (detik)
    ringkasan       TEXT, -- ringkasan panggilan 1-2 kalimat (untuk thread + RAG)
    transkrip       TEXT, -- transkrip lengkap (teks, giliran dipisah baris)
    rekaman_path    TEXT, -- berkas wav hasil (code/data/rekaman-suara/<id>.wav)
    waktu_janji     TIMESTAMPTZ, -- janji temu yang disepakati (bila ada)
    waktu_callback  TIMESTAMPTZ, -- lead minta ditelepon balik di waktu ini
    galat           TEXT, -- galat teknis (bila status gagal)
    dibuat          TIMESTAMPTZ NOT NULL DEFAULT now(),
    selesai_waktu   TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_panggilan_lead
    ON panggilan_suara(lead_id, dibuat);
CREATE INDEX IF NOT EXISTS idx_panggilan_pemicu
    ON panggilan_suara(pemicu_id, percobaan_ke);
CREATE INDEX IF NOT EXISTS idx_panggilan_status
    ON panggilan_suara(status, dibuat);
-- Cap harian (maks 20/hari, workflow §3.3) dibaca dari indeks ini:
-- COUNT(*) WHERE dibuat >= hari_ini_wib AND status <> 'dibatalkan'.
CREATE INDEX IF NOT EXISTS idx_panggilan_hari
    ON panggilan_suara(dibuat) WHERE status <> 'dibatalkan';
