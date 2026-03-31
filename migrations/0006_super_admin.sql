-- Migration 0006: Super Admin

-- Add super admin column to users table
ALTER TABLE users ADD COLUMN is_super_admin INTEGER DEFAULT 0;

-- Backfill: Set super admin for the specific email
UPDATE users SET is_super_admin = 1 WHERE email = 'akbar.sha03@gmail.com';

-- Index for super admin lookup
CREATE INDEX idx_users_super_admin ON users(is_super_admin) WHERE is_super_admin = 1;
