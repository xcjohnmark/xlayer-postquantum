-- Pouch's database (technical.md §14). Everything about money here is copied from X Layer and can be read again.
-- Amounts are TEXT: decimal strings of raw units (R1). Addresses are lowercase, 42 characters. bytes32 values are
-- lowercase, 66 characters. Times are INTEGER milliseconds.

-- Accounts whose money is watched: made by Pouch's factory, or proved by signing in.
CREATE TABLE account (
  address TEXT PRIMARY KEY CHECK (length(address) = 42),
  watched_from INTEGER NOT NULL,         -- the first block from which nothing is missing
  created_at INTEGER NOT NULL
) WITHOUT ROWID;

-- One row for each thing that happened to an account, as packages/shared/src/activity.ts reads it.
CREATE TABLE activity (
  id TEXT PRIMARY KEY,                   -- tx_hash:log_index
  address TEXT NOT NULL CHECK (length(address) = 42),
  kind TEXT NOT NULL,
  token TEXT CHECK (length(token) = 42),
  raw_amount TEXT,
  fee_token TEXT CHECK (length(fee_token) = 42),
  fee_raw TEXT,
  other TEXT CHECK (length(other) = 42), -- who was paid, or who paid
  payment_id TEXT CHECK (length(payment_id) = 66),
  nonce TEXT,
  detail TEXT NOT NULL,                  -- JSON: what was sold or spent, and when a recovery can finish
  block_number INTEGER NOT NULL,
  block_hash TEXT NOT NULL CHECK (length(block_hash) = 66),
  block_time_ms INTEGER NOT NULL,
  tx_hash TEXT NOT NULL CHECK (length(tx_hash) = 66),
  log_index INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX activity_address ON activity(address, block_number, log_index);
CREATE INDEX activity_block ON activity(block_number);
CREATE INDEX activity_payment ON activity(payment_id) WHERE payment_id IS NOT NULL;

-- How far each job has read. Whether a row is safe or final follows from its block and the last two columns.
CREATE TABLE cursor (
  job TEXT PRIMARY KEY,
  last_block INTEGER NOT NULL,           -- everything up to here is read and past X Layer's safe point
  last_block_hash TEXT NOT NULL,
  read_to INTEGER NOT NULL,              -- read once already, and read again until it is safe
  safe_block INTEGER NOT NULL,
  final_block INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) WITHOUT ROWID;

-- Which requests an account has open, so a payment settles its request even if the payer's app closed. The signed
-- request itself is in its own Durable Object (§12.4).
CREATE TABLE payment_request (
  request_id TEXT PRIMARY KEY CHECK (length(request_id) = 66),
  recipient TEXT NOT NULL CHECK (length(recipient) = 42),
  reusable INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX payment_request_recipient ON payment_request(recipient);

CREATE TABLE sign_in_nonce (
  nonce TEXT PRIMARY KEY CHECK (length(nonce) = 66),
  expires_at INTEGER NOT NULL
) WITHOUT ROWID;

-- The cookie holds a random token. Only its hash is here, so a copy of the database signs nobody in.
CREATE TABLE session (
  token_hash TEXT PRIMARY KEY,
  address TEXT NOT NULL CHECK (length(address) = 42),
  expires_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX session_address ON session(address);
