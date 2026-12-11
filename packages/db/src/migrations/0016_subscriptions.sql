-- Migration: Tenant subscriptions (plan catalog, per-tenant subscription,
-- requests emailed to the Oryx team, and manually issued invoices)
-- Created: 2026-12-07
-- Additive only. Existing master tenants are backfilled as active with no end
-- date, so no current customer is locked; the team sets real dates later.

BEGIN;

CREATE TABLE IF NOT EXISTS "plans" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "code" TEXT NOT NULL UNIQUE,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "price_monthly" INTEGER NOT NULL DEFAULT 0,
  "price_yearly" INTEGER NOT NULL DEFAULT 0,
  "features" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "limits" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "is_public" BOOLEAN NOT NULL DEFAULT true,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "subscriptions" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL UNIQUE REFERENCES "tenants"("id") ON DELETE CASCADE,
  "plan_id" UUID NOT NULL REFERENCES "plans"("id"),
  "status" TEXT NOT NULL DEFAULT 'trial' CHECK ("status" IN ('trial', 'active', 'suspended', 'cancelled')),
  "billing_cycle" TEXT NOT NULL DEFAULT 'monthly' CHECK ("billing_cycle" IN ('monthly', 'yearly')),
  "trial_ends_at" TIMESTAMP,
  "current_period_end" TIMESTAMP,
  "feature_overrides" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "limit_overrides" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "subdomain" TEXT,
  "notes" TEXT,
  "created_at" TIMESTAMP NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "subscription_requests" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "plan_id" UUID NOT NULL REFERENCES "plans"("id"),
  "billing_cycle" TEXT NOT NULL DEFAULT 'monthly' CHECK ("billing_cycle" IN ('monthly', 'yearly')),
  "kind" TEXT NOT NULL CHECK ("kind" IN ('new', 'upgrade', 'renewal')),
  "contact_name" TEXT NOT NULL,
  "contact_email" TEXT NOT NULL,
  "contact_phone" TEXT,
  "message" TEXT,
  "status" TEXT NOT NULL DEFAULT 'new' CHECK ("status" IN ('new', 'contacted', 'invoiced', 'done', 'rejected')),
  "handled_by" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" TIMESTAMP NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMP NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "subscription_requests_tenant_idx" ON "subscription_requests" ("tenant_id");
CREATE INDEX IF NOT EXISTS "subscription_requests_status_idx" ON "subscription_requests" ("status");

CREATE TABLE IF NOT EXISTS "subscription_invoices" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "request_id" UUID REFERENCES "subscription_requests"("id") ON DELETE SET NULL,
  "invoice_number" TEXT NOT NULL UNIQUE,
  "amount" INTEGER NOT NULL,
  "period_start" DATE NOT NULL,
  "period_end" DATE NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'draft' CHECK ("status" IN ('draft', 'sent', 'paid', 'void')),
  "file_key" TEXT,
  "sent_at" TIMESTAMP,
  "paid_at" TIMESTAMP,
  "notes" TEXT,
  "created_at" TIMESTAMP NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "subscription_invoices_tenant_idx" ON "subscription_invoices" ("tenant_id");

-- Starting catalog, from the registration page's plan cards. Editable in the admin panel.
INSERT INTO "plans" ("code", "name", "description", "price_monthly", "price_yearly", "features", "limits", "sort_order") VALUES
  ('starter', 'Starter', 'For a single small outlet getting started.', 99000, 990000,
    '["qr_ordering", "feedback"]'::jsonb,
    '{"maxBranches": 0, "maxUsers": 5, "maxTables": 10, "maxMenus": 100}'::jsonb, 1),
  ('pro', 'Pro', 'Everything a busy restaurant needs.', 249000, 2490000,
    '["qr_ordering", "feedback", "kitchen_display", "split_bill", "customers", "inventory", "menu_design", "online_payment"]'::jsonb,
    '{"maxBranches": 0, "maxUsers": 20, "maxTables": null, "maxMenus": null}'::jsonb, 2),
  ('business', 'Business', 'For groups running several outlets.', 499000, 4990000,
    '["qr_ordering", "feedback", "kitchen_display", "split_bill", "customers", "inventory", "menu_design", "online_payment", "attendance", "branches"]'::jsonb,
    '{"maxBranches": 10, "maxUsers": null, "maxTables": null, "maxMenus": null}'::jsonb, 3)
ON CONFLICT ("code") DO NOTHING;

-- Every existing master tenant: active on the plan it registered with (or
-- Business), no end date.
INSERT INTO "subscriptions" ("tenant_id", "plan_id", "status", "current_period_end")
SELECT t."id", p."id", 'active', NULL
FROM "tenants" t
JOIN "plans" p ON p."code" = COALESCE(NULLIF(t."plan", ''), 'business')
WHERE t."parent_tenant_id" IS NULL
ON CONFLICT ("tenant_id") DO NOTHING;

-- Tenants whose stored plan code doesn't match any plan still get Business.
INSERT INTO "subscriptions" ("tenant_id", "plan_id", "status", "current_period_end")
SELECT t."id", (SELECT "id" FROM "plans" WHERE "code" = 'business'), 'active', NULL
FROM "tenants" t
WHERE t."parent_tenant_id" IS NULL
ON CONFLICT ("tenant_id") DO NOTHING;

COMMIT;
