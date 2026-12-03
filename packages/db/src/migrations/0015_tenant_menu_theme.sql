-- Migration: Per-tenant / per-branch public menu theme (logo, colors, font, layout)
-- Created: 2026-12-03
-- Additive only; NULL means "inherit the master tenant, then the default design".

BEGIN;

ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "menu_theme" JSONB;

COMMIT;
