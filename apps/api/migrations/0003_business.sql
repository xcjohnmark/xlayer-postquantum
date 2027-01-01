-- Businesses that take payments (technical.md §13.2). Nothing here can move money or change who is paid.

-- Every profile an account has signed. Kept, because a checkout names the profile it was made with.
CREATE TABLE business_profile (
  id TEXT PRIMARY KEY CHECK (length(id) = 66),
  address TEXT NOT NULL CHECK (length(address) = 42),
  signed TEXT NOT NULL                   -- JSON, exactly as signed
) WITHOUT ROWID;

CREATE TABLE business (
  address TEXT PRIMARY KEY CHECK (length(address) = 42),
  profile_id TEXT NOT NULL REFERENCES business_profile(id),
  key_hash TEXT UNIQUE,                  -- the API key itself is shown once and never kept
  key_end TEXT,
  webhook_url TEXT,
  webhook_salt TEXT                      -- the signing secret follows from this and the Worker's own secret
) WITHOUT ROWID;

CREATE TABLE checkout (
  id TEXT PRIMARY KEY CHECK (length(id) = 66),
  address TEXT NOT NULL CHECK (length(address) = 42),
  payment_id TEXT NOT NULL UNIQUE CHECK (length(payment_id) = 66),
  terms TEXT NOT NULL,                   -- JSON: everything the ID is the fingerprint of
  profile_id TEXT NOT NULL REFERENCES business_profile(id),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  tx_hash TEXT CHECK (length(tx_hash) = 66),
  payer TEXT CHECK (length(payer) = 42),
  token TEXT CHECK (length(token) = 42),
  raw_amount TEXT,
  paid_at INTEGER
) WITHOUT ROWID;
CREATE INDEX checkout_address ON checkout(address, created_at);

-- Messages to a business's server, sent until it answers (§13.4). The body is fixed once, so every try is the same.
CREATE TABLE webhook_event (
  id TEXT PRIMARY KEY,
  address TEXT NOT NULL CHECK (length(address) = 42),
  body TEXT NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  next_at INTEGER,                       -- NULL once delivered or given up
  created_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX webhook_event_next ON webhook_event(next_at) WHERE next_at IS NOT NULL;
