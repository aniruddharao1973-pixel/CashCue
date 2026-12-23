CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  phone VARCHAR(30) DEFAULT '',
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  theme VARCHAR(10) NOT NULL DEFAULT 'light',
  pin_hash TEXT,
  pin_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  biometric_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  notification_access_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  profile_photo TEXT NOT NULL DEFAULT '',
  auto_lock_seconds INTEGER NOT NULL DEFAULT 60,
  token_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_photo TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS auto_lock_seconds INTEGER NOT NULL DEFAULT 60;
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS bank_accounts (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bank_name VARCHAR(120) NOT NULL,
  account_number_masked VARCHAR(32) NOT NULL DEFAULT 'XXXX0000',
  account_type VARCHAR(40) NOT NULL DEFAULT 'Savings',
  tracking_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, bank_name, account_number_masked)
);

CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(80) NOT NULL,
  icon VARCHAR(40) NOT NULL DEFAULT 'tag',
  color VARCHAR(20) NOT NULL DEFAULT '#64748b',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  keywords TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, name)
);

CREATE TABLE IF NOT EXISTS transactions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bank_account_id INTEGER REFERENCES bank_accounts(id) ON DELETE SET NULL,
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  type VARCHAR(10) NOT NULL CHECK (type IN ('debit', 'credit')),
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  bank_name VARCHAR(120) NOT NULL DEFAULT 'Unknown Bank',
  account_number_masked VARCHAR(32) NOT NULL DEFAULT '',
  transaction_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  upi_reference VARCHAR(64) DEFAULT '',
  counterparty VARCHAR(180) DEFAULT '',
  payment_app VARCHAR(80) DEFAULT '',
  description TEXT DEFAULT '',
  source VARCHAR(20) NOT NULL DEFAULT 'manual' CHECK (source IN ('notification', 'manual')),
  raw_notification TEXT DEFAULT '',
  notification_hash VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_dedup
  ON transactions(user_id, notification_hash);

CREATE INDEX IF NOT EXISTS idx_transactions_user_date
  ON transactions(user_id, transaction_date DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_user_type
  ON transactions(user_id, type);

CREATE INDEX IF NOT EXISTS idx_transactions_user_bank
  ON transactions(user_id, bank_account_id);

CREATE INDEX IF NOT EXISTS idx_transactions_user_category
  ON transactions(user_id, category_id);

CREATE TABLE IF NOT EXISTS notification_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  package_name VARCHAR(160) DEFAULT '',
  title VARCHAR(255) DEFAULT '',
  body TEXT NOT NULL,
  status VARCHAR(24) NOT NULL CHECK (status IN ('processed', 'ignored', 'duplicate', 'tracking_disabled')),
  reason TEXT DEFAULT '',
  transaction_id INTEGER REFERENCES transactions(id) ON DELETE SET NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notification_logs_user
  ON notification_logs(user_id, received_at DESC);

CREATE TABLE IF NOT EXISTS auth_events (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  email VARCHAR(255) DEFAULT '',
  event_type VARCHAR(32) NOT NULL CHECK (
    event_type IN ('login_success', 'login_failed', 'pin_failed', 'password_reset', 'pin_updated')
  ),
  ip_address VARCHAR(64) DEFAULT '',
  user_agent TEXT DEFAULT '',
  device_label VARCHAR(120) DEFAULT '',
  reason TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_events_user_date
  ON auth_events(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_auth_events_email_date
  ON auth_events(email, created_at DESC);

CREATE TABLE IF NOT EXISTS password_reset_otps (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  identifier VARCHAR(255) NOT NULL,
  otp_hash VARCHAR(64) NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_password_reset_otps_user
  ON password_reset_otps(user_id, created_at DESC);
