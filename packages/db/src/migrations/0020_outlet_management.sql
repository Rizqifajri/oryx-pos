-- Migration: outlet management. Deactivating an outlet, per-outlet contact and
-- opening hours, per-outlet tax / service rates, and the rates frozen on each order.
-- Created: 2026-12-22
-- Additive only. Existing outlets stay active with no rates of their own (so the
-- 10% tax / 5% service defaults keep applying); existing orders get 1000 / 500.

BEGIN;

ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'active';
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "deactivated_at" TIMESTAMP;
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "phone" TEXT;
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "opening_hours" JSONB;
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "tax_bps" INTEGER;
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "service_bps" INTEGER;

ALTER TABLE "tenants" DROP CONSTRAINT IF EXISTS "tenants_status_check";
ALTER TABLE "tenants" ADD CONSTRAINT "tenants_status_check" CHECK ("status" IN ('active', 'deactivated'));
ALTER TABLE "tenants" DROP CONSTRAINT IF EXISTS "tenants_rates_check";
ALTER TABLE "tenants" ADD CONSTRAINT "tenants_rates_check"
  CHECK ("tax_bps" BETWEEN 0 AND 10000 AND "service_bps" BETWEEN 0 AND 10000);

-- NOT NULL with a default fills every existing order with today's fixed rates.
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "tax_bps" INTEGER NOT NULL DEFAULT 1000;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "service_bps" INTEGER NOT NULL DEFAULT 500;

COMMIT;
