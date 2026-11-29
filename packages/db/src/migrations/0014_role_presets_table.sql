-- Migration: Default roles become data, managed by GLOBAL admins
-- Created: 2026-11-27
-- The API seeds these from apps/api/src/common/constants/role-presets.ts on
-- first boot (only while the table is empty) and syncs every tenant's copy
-- (roles.preset_key) whenever a preset changes.

BEGIN;

CREATE TABLE IF NOT EXISTS "role_presets" (
  "key" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "description" TEXT,
  -- main = tenants without a parent, branch = branches, all = both
  "applies_to" TEXT NOT NULL CHECK ("applies_to" IN ('main', 'branch', 'all')),
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "role_preset_permissions" (
  "preset_key" TEXT NOT NULL REFERENCES "role_presets"("key") ON DELETE CASCADE,
  "permission_id" UUID NOT NULL REFERENCES "permissions"("id") ON DELETE CASCADE,
  PRIMARY KEY ("preset_key", "permission_id")
);

COMMIT;
