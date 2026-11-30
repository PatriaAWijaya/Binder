-- Migrasi CRM Studio Fase 3 — 30 Nov 2026
-- 1. Identitas lead per channel (Telegram chat id, Messenger PSID)
ALTER TABLE leads ADD COLUMN IF NOT EXISTS telegram_chat_id TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS messenger_psid TEXT;
-- 2. Campaign multi-channel (gate Fase 3); kolom `channel` lama tetap
--    sebagai channel utama (kompatibilitas Fase 1-2).
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS channels TEXT[] DEFAULT NULL;
-- 3. Indeks pencarian identitas channel
CREATE INDEX IF NOT EXISTS idx_leads_telegram ON leads (telegram_chat_id)
    WHERE telegram_chat_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_leads_psid ON leads (messenger_psid)
    WHERE messenger_psid IS NOT NULL;
