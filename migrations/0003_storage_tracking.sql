-- Add storage tracking columns to tenants table
ALTER TABLE tenants ADD COLUMN storage_used_bytes INTEGER NOT NULL DEFAULT 0;
ALTER TABLE tenants ADD COLUMN storage_limit_bytes INTEGER NOT NULL DEFAULT 1073741824; -- 1 GB default

-- Backfill storage_used_bytes from existing media records
UPDATE tenants SET storage_used_bytes = (
  SELECT COALESCE(SUM(size_bytes), 0) FROM media WHERE media.tenant_id = tenants.id
);
