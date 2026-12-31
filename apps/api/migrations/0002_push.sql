-- Notices on a person's own devices (technical.md §12.10). A row goes when they turn notices off or the browser drops it.
CREATE TABLE push_subscription (
  endpoint TEXT PRIMARY KEY,             -- the browser's own push address for one device
  address TEXT NOT NULL CHECK (length(address) = 42),
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  incoming INTEGER NOT NULL,             -- tell me when money arrives
  outgoing INTEGER NOT NULL,             -- tell me when money leaves or is traded. Security notices have no switch.
  created_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX push_subscription_address ON push_subscription(address);

-- When a notice about this row went out, so nobody is told twice.
ALTER TABLE activity ADD COLUMN pushed_at INTEGER;
