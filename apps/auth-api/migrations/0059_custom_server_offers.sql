-- Custom server offers: one paid plan offer per remote host. The account
-- deletion blocker count reads this table, so it must exist before that
-- migration. Only a new table: older Workers do not read it.
CREATE TABLE IF NOT EXISTS custom_server_offers (
  host_id TEXT PRIMARY KEY REFERENCES remote_hosts(host_id),
  plan_name TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL,
  billing_interval TEXT NOT NULL,
  vcpu INTEGER NOT NULL CHECK (vcpu >= 1),
  memory_gb INTEGER NOT NULL CHECK (memory_gb >= 1),
  storage_gb INTEGER NOT NULL CHECK (storage_gb >= 1),
  personalized_support INTEGER NOT NULL DEFAULT 0,
  subscription_status TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS custom_server_offers_status ON custom_server_offers(subscription_status);
