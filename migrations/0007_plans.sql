-- Migration 0007: Plans and tenant plan association

CREATE TABLE IF NOT EXISTS plans (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    storage_limit_bytes INTEGER NOT NULL,
    screen_limit INTEGER NOT NULL,
    media_limit INTEGER NOT NULL,
    user_limit INTEGER NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO plans (id, name, storage_limit_bytes, screen_limit, media_limit, user_limit) VALUES
    ('free', 'Free', 1073741824, 3, 50, 1),
    ('pro', 'Pro', 10737418240, 25, 500, 5),
    ('enterprise', 'Enterprise', 107374182400, -1, -1, 25);

-- Add plan_id to tenants (defaults to 'free')
-- Note: REFERENCES not supported on ALTER TABLE ADD COLUMN with default in D1/SQLite.
-- Foreign key enforced at application level (validated before update).
ALTER TABLE tenants ADD COLUMN plan_id TEXT DEFAULT 'free';

-- Add status to tenants
ALTER TABLE tenants ADD COLUMN status TEXT DEFAULT 'active' CHECK(status IN ('active', 'suspended', 'deleted'));

-- Add quota overrides to tenants (NULL means use plan defaults)
ALTER TABLE tenants ADD COLUMN screen_limit_override INTEGER;
ALTER TABLE tenants ADD COLUMN media_limit_override INTEGER;

-- Add force_password_change and jwt_invalidated_before to users
ALTER TABLE users ADD COLUMN force_password_change INTEGER DEFAULT 0;
ALTER TABLE users ADD COLUMN jwt_invalidated_before TEXT;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_tenants_plan_id ON tenants(plan_id);
CREATE INDEX IF NOT EXISTS idx_tenants_status ON tenants(status);
