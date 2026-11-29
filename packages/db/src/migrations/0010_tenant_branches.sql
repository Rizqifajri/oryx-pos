-- Migration: Master/branch tenants + tenant-model hardening
-- Created: 2026-11-27
-- Branches are tenants whose parent_tenant_id points at their master (one
-- level only, enforced in BranchService).

BEGIN;

ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "parent_tenant_id" UUID REFERENCES "tenants"("id");
CREATE INDEX IF NOT EXISTS "idx_tenants_parent_tenant_id" ON "tenants"("parent_tenant_id");

-- A GLOBAL role never belongs to a tenant and a TENANT role always does.
ALTER TABLE "roles" DROP CONSTRAINT IF EXISTS "roles_scope_tenant_check";
ALTER TABLE "roles" ADD CONSTRAINT "roles_scope_tenant_check"
  CHECK (("scope" = 'GLOBAL') = ("tenant_id" IS NULL));

CREATE UNIQUE INDEX IF NOT EXISTS "permissions_name_unique" ON "permissions"("name");

INSERT INTO "permissions" ("name") VALUES ('branch:list'), ('branch:manage')
  ON CONFLICT ("name") DO NOTHING;

CREATE INDEX IF NOT EXISTS "idx_orders_tenant_id" ON "orders"("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_menus_tenant_id" ON "menus"("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_categories_tenant_id" ON "categories"("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_tables_tenant_id" ON "tables"("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_transactions_tenant_id" ON "transactions"("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_customers_tenant_id" ON "customers"("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_users_tenant_id" ON "users"("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_roles_tenant_id" ON "roles"("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_feedbacks_tenant_id" ON "feedbacks"("tenant_id");

COMMIT;
