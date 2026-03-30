-- Migration 0005: Email Verification

-- Add email verification columns to users table
ALTER TABLE users ADD COLUMN email_verified INTEGER DEFAULT 0;
ALTER TABLE users ADD COLUMN verification_token_hash TEXT;
ALTER TABLE users ADD COLUMN verification_token_expires_at TEXT;

-- Add password reset columns to users table
ALTER TABLE users ADD COLUMN reset_token_hash TEXT;
ALTER TABLE users ADD COLUMN reset_token_expires_at TEXT;

-- Index for token lookup
CREATE INDEX idx_users_verification_token ON users(verification_token_hash);
CREATE INDEX idx_users_reset_token ON users(reset_token_hash);
