-- Migration: System-managed default roles for branches
-- Created: 2026-11-27
-- A role with preset_key is synced from code (Branch Manager, Cashier, ...)
-- and cannot be edited or deleted by tenants.

BEGIN;

ALTER TABLE "roles" ADD COLUMN IF NOT EXISTS "preset_key" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "roles_tenant_preset_key_idx"
  ON "roles"("tenant_id", "preset_key") WHERE "preset_key" IS NOT NULL;

COMMIT;
