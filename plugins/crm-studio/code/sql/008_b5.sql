-- Migrasi CRM Studio B-5 (rotasi akun operator, sisi scrape) — 4 Des 2026.
-- V5 DIPUTUSKAN 4 Des 2026 ~13:38 WIB: scrape memakai akun operator.
-- Idempotent (IF NOT EXISTS / ON CONFLICT).
--
-- 1. id_eksternal: id akun di sisi konektor/CLI (mis. instagram-cli
--    --account-id) — dipakai kolektor untuk benar-benar memakai akun yang
--    dipilih rotasi. NULL = akun tanpa id eksternal (WA/Telegram/Messenger
--    tidak memakainya). BUKAN kredensial — hanya id akun publik.
-- 2. Seed dua akun operator sisi scrape (dari `instagram-cli accounts` /
--    `threads-cli accounts`, 4 Des 2026 — id yang sama sudah ada di
--    scrape_jobs.py sebagai konstanta IG_ACCOUNT_ID / THREADS_ACCOUNT_ID).
--    Warm-up berlaku seperti kirim (caps.py): mulai hari ini = hari ke-1,
--    cap 5 profil/hari (hari 1-3), naik bertahap sampai cap_maks.

ALTER TABLE akun_operator ADD COLUMN IF NOT EXISTS id_eksternal TEXT;

INSERT INTO akun_operator (channel, handle, nama_tampilan, status,
                           default_akun, mulai, cap_maks, id_eksternal)
VALUES ('instagram', '@patriabicara', 'patriabicara', 'aktif', TRUE,
        '2026-12-04', 100, '17841449870290995')
ON CONFLICT (channel, handle)
DO UPDATE SET id_eksternal = EXCLUDED.id_eksternal;

INSERT INTO akun_operator (channel, handle, nama_tampilan, status,
                           default_akun, mulai, cap_maks, id_eksternal)
VALUES ('threads', '@ini.patria', 'ini.patria', 'aktif', TRUE,
        '2026-12-04', 100, '17841467166843875')
ON CONFLICT (channel, handle)
DO UPDATE SET id_eksternal = EXCLUDED.id_eksternal;
