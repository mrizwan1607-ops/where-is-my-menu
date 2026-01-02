-- Migration 0002: Authentication and Multi-Tenancy

-- Tenants table
CREATE TABLE tenants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

-- Users table
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('owner', 'admin', 'member')),
  created_at TEXT DEFAULT (datetime('now'))
);

-- Add tenant_id to existing tables
ALTER TABLE media ADD COLUMN tenant_id TEXT REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE playlists ADD COLUMN tenant_id TEXT REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE screens ADD COLUMN tenant_id TEXT REFERENCES tenants(id) ON DELETE CASCADE;

-- Indexes for users
CREATE INDEX idx_users_tenant_id ON users(tenant_id);
CREATE INDEX idx_users_email ON users(email);

-- Indexes for tenant scoping
CREATE INDEX idx_media_tenant_id ON media(tenant_id);
CREATE INDEX idx_playlists_tenant_id ON playlists(tenant_id);
CREATE INDEX idx_screens_tenant_id ON screens(tenant_id);
