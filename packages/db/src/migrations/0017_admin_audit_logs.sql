-- Migration: Log of GLOBAL admin actions (tenant, branch, subscription, invoice, plan changes)
-- Created: 2026-12-19
-- Additive only.

BEGIN;

CREATE TABLE IF NOT EXISTS "admin_audit_logs" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "actor_id" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "actor_email" TEXT,
  "action" TEXT NOT NULL,
  "tenant_id" UUID REFERENCES "tenants"("id") ON DELETE SET NULL,
  "target_id" TEXT,
  "details" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMP NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "admin_audit_logs_created_at_idx" ON "admin_audit_logs" ("created_at");
CREATE INDEX IF NOT EXISTS "admin_audit_logs_tenant_idx" ON "admin_audit_logs" ("tenant_id");

COMMIT;
