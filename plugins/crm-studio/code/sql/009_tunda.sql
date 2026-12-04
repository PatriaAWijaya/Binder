-- Migrasi CRM Studio B-8 (keadaan funnel `tunda` untuk `out_of_office`) — 4 Des 2026.
-- V11 DIPUTUSKAN 4 Des 2026 ~13:48 WIB: bila data tidak sesuai, tambah
-- funnel baru; balasan berlabel `out_of_office` masuk keadaan `tunda`,
-- bukan dipaksakan ke Cold.
-- Melebarkan CHECK lead_stages.kategori ke lima keadaan:
-- Cold / Warm / Hot / Tunda / Blokir. Idempotent (DROP + ADD ulang).

ALTER TABLE lead_stages DROP CONSTRAINT IF EXISTS lead_stages_kategori_check;
ALTER TABLE lead_stages ADD CONSTRAINT lead_stages_kategori_check
  CHECK (kategori IN ('cold', 'warm', 'hot', 'tunda', 'blokir'));
