-- Migrasi CRM Studio 011 — kolom telepon_lain (R22, 5 Des 2026).
-- Vonis Patria 5 Des 2026 ~11:02 WIB: tabel Database harus menampilkan
-- alamat, telp lain, email, website, dan social media. Kolom lain sudah
-- ada (alamat, email, website, sosial JSONB dari 010); "telp lain"
-- belum ada kolomnya di mana pun — ini kolomnya.
--
-- Arti: nomor kedua lead yang BERBEDA dari nomor utama (telepon).
-- Sumber pengisi: (1) kolom CSV pengguna (alias telepon_lain/telp_lain/
-- telepon2/dst. — lihat scrape._ALIAS_KOLOM); (2) R20 lengkapi_lead —
-- bila baris baru cocok dengan lead lama lewat nama+alamat tapi nomornya
-- berbeda, nomor baru itu disimpan di sini, bukan menimpa telepon utama.
-- TIDAK PERNAH dikarang: tanpa sumber, kolom ini kosong (0/71 lead
-- produksi saat migrasi ini dibuat — tidak ada sumber nomor kedua).
-- Idempotent (IF NOT EXISTS).
ALTER TABLE leads ADD COLUMN IF NOT EXISTS telepon_lain TEXT;
CREATE INDEX IF NOT EXISTS idx_leads_telepon_lain ON leads (telepon_lain)
    WHERE telepon_lain IS NOT NULL;
