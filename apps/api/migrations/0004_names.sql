-- Pouch names (technical.md §12.7), each with its owner's signature, which the payer's device checks.
CREATE TABLE pouch_name (
  name TEXT PRIMARY KEY CHECK (length(name) BETWEEN 3 AND 20),
  shape TEXT NOT NULL UNIQUE,            -- names that look alike share one, so only one of them can be taken
  address TEXT NOT NULL CHECK (length(address) = 42),
  signed TEXT NOT NULL,                  -- JSON, exactly as signed
  issued_at INTEGER NOT NULL,            -- Unix seconds, as signed
  released_at INTEGER                    -- given up; nobody else can take it for 30 days
) WITHOUT ROWID;
CREATE UNIQUE INDEX pouch_name_address ON pouch_name(address) WHERE released_at IS NULL;
CREATE INDEX pouch_name_released ON pouch_name(address, released_at);
