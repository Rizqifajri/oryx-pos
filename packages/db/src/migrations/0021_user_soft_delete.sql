-- Migration: soft-delete users, and user indexes that match it. A deleted user keeps their row (orders, attendance
-- and audit history still point at it) but can no longer sign in or be listed.
-- Created: 2026-12-26
-- Email uniqueness moves from a table constraint to a partial unique index over
-- live users, so a deleted user's email can be used again for a new account.

BEGIN;

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP;

CREATE UNIQUE INDEX IF NOT EXISTS "uniq_users_email_live" ON "users" ("email") WHERE "deleted_at" IS NULL;
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_email_unique";

-- Replaces 0010's idx_users_tenant_id (never declared in the Drizzle schema, so db:push
-- would drop it): every tenant lookup filters live users and the lists sort by name.
CREATE INDEX IF NOT EXISTS "idx_users_tenant_name_live" ON "users" ("tenant_id", "name") WHERE "deleted_at" IS NULL;
DROP INDEX IF EXISTS "idx_users_tenant_id";

COMMIT;
