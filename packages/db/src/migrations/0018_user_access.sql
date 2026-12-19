-- Migration: per-user permission overrides, user suspension / force sign-out,
-- platform permissions for /admin areas, and feedback:list.
-- Created: 2026-12-19
-- Additive only. Existing access is preserved: every GLOBAL role gets the new
-- platform permissions, and every role that could see feedback keeps it.

BEGIN;

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'active';
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "last_login_at" TIMESTAMP;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "sessions_valid_after" TIMESTAMP;

CREATE TABLE IF NOT EXISTS "user_permission_overrides" (
  "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "permission_id" UUID NOT NULL REFERENCES "permissions"("id") ON DELETE CASCADE,
  "effect" TEXT NOT NULL CHECK ("effect" IN ('grant', 'deny')),
  "created_at" TIMESTAMP NOT NULL DEFAULT now(),
  PRIMARY KEY ("user_id", "permission_id")
);

-- Deleting a user who handled a guest request used to fail.
ALTER TABLE "service_requests" DROP CONSTRAINT IF EXISTS "service_requests_handled_by_fkey";
ALTER TABLE "service_requests" DROP CONSTRAINT IF EXISTS "service_requests_handled_by_users_id_fk";
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_handled_by_fkey"
  FOREIGN KEY ("handled_by") REFERENCES "users"("id") ON DELETE SET NULL;

INSERT INTO "permissions" ("name") VALUES
  ('report:view'), ('report:export'),
  ('subscription:list'), ('subscription:manage'),
  ('plan:list'), ('plan:manage'),
  ('invoice:manage'),
  ('audit:list'),
  ('role-preset:list'), ('role-preset:manage'),
  ('feedback:list')
ON CONFLICT ("name") DO NOTHING;

-- Platform roles keep everything they could reach before.
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT r."id", p."id" FROM "roles" r CROSS JOIN "permissions" p
WHERE r."scope" = 'GLOBAL' AND p."name" IN (
  'report:view', 'report:export', 'subscription:list', 'subscription:manage',
  'plan:list', 'plan:manage', 'invoice:manage', 'audit:list',
  'role-preset:list', 'role-preset:manage')
ON CONFLICT DO NOTHING;

-- Feedback: owners' own roles and the manager presets. Cashier, waiter and
-- kitchen presets no longer see guest feedback (owners can grant it per user).
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT r."id", p."id" FROM "roles" r CROSS JOIN "permissions" p
WHERE r."scope" = 'TENANT' AND p."name" = 'feedback:list'
  AND (r."preset_key" IS NULL OR r."preset_key" IN ('master', 'admin', 'manager', 'area_manager', 'branch_manager'))
ON CONFLICT DO NOTHING;

INSERT INTO "role_preset_permissions" ("preset_key", "permission_id")
SELECT k."key", p."id" FROM "role_presets" k CROSS JOIN "permissions" p
WHERE p."name" = 'feedback:list' AND k."key" IN ('master', 'admin', 'manager', 'area_manager', 'branch_manager')
ON CONFLICT DO NOTHING;

COMMIT;
