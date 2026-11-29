-- Migration: Remove leftovers of the first branch version
-- Created: 2026-11-27
-- Branches created before default roles got a copied "Admin" role (with
-- branch:* from reconcile-permissions). Branch staff use the default roles now:
--   1. branch:* is meaningless on a branch role, so strip it everywhere;
--   2. drop the copied branch "Admin" where nobody holds it.

BEGIN;

DELETE FROM "role_permissions" rp
USING "roles" r, "tenants" t, "permissions" p
WHERE rp."role_id" = r."id"
  AND r."tenant_id" = t."id"
  AND t."parent_tenant_id" IS NOT NULL
  AND rp."permission_id" = p."id"
  AND p."name" LIKE 'branch:%';

DELETE FROM "role_permissions" rp
USING "roles" r, "tenants" t
WHERE rp."role_id" = r."id"
  AND r."tenant_id" = t."id"
  AND t."parent_tenant_id" IS NOT NULL
  AND r."preset_key" IS NULL
  AND r."name" = 'Admin'
  AND NOT EXISTS (SELECT 1 FROM "users" u WHERE u."role_id" = r."id");

DELETE FROM "roles" r
USING "tenants" t
WHERE r."tenant_id" = t."id"
  AND t."parent_tenant_id" IS NOT NULL
  AND r."preset_key" IS NULL
  AND r."name" = 'Admin'
  AND NOT EXISTS (SELECT 1 FROM "users" u WHERE u."role_id" = r."id");

COMMIT;
