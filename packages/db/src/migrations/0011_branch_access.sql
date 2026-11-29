-- Migration: Per-user branch access + menu lineage for pushing master menus
-- Created: 2026-11-27

BEGIN;

-- Branches a master-tenant user (holding branch:list but not branch:manage)
-- may switch into.
CREATE TABLE IF NOT EXISTS "user_branch_access" (
  "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "tenant_id" UUID NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  PRIMARY KEY ("user_id", "tenant_id")
);

-- The master menu a branch menu was copied from. No FK: the master row may be
-- soft-deleted and stays referenced.
ALTER TABLE "menus" ADD COLUMN IF NOT EXISTS "source_menu_id" UUID;
CREATE INDEX IF NOT EXISTS "idx_menus_source_menu_id" ON "menus"("source_menu_id");

-- Link menus of branches created before this migration by name.
UPDATE "menus" b
SET "source_menu_id" = m."id"
FROM "tenants" t, "menus" m
WHERE b."tenant_id" = t."id"
  AND t."parent_tenant_id" = m."tenant_id"
  AND m."deleted_at" IS NULL
  AND b."name" = m."name"
  AND b."source_menu_id" IS NULL;

COMMIT;
