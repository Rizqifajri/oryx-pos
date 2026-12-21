-- Migration: indexes for the API's hot lookups and date-range reports.
-- Created: 2026-12-22
-- Additive except two single-column tenant indexes on orders/transactions, which
-- are replaced by (tenant_id, created_at): the composite still serves tenant-only lookups.
-- Tables are small today, so plain CREATE INDEX inside a transaction locks for
-- milliseconds. Once tables hold millions of rows, use CREATE INDEX CONCURRENTLY outside a transaction.
-- Every index here is also declared in the Drizzle schema so db:push won't drop it
-- (0006's payment_requests / transactions indexes were lost that way).

BEGIN;

-- Order detail, kitchen and bill views load items per order (was a full scan every time).
CREATE INDEX IF NOT EXISTS "idx_order_items_order_id" ON "order_items" ("order_id");

-- Order lists and reports: per outlet by date, and platform-wide by date (Postgres 17 has no skip scan).
CREATE INDEX IF NOT EXISTS "idx_orders_tenant_created" ON "orders" ("tenant_id", "created_at");
CREATE INDEX IF NOT EXISTS "idx_orders_created_at" ON "orders" ("created_at");
CREATE INDEX IF NOT EXISTS "idx_orders_table_id" ON "orders" ("table_id");
DROP INDEX IF EXISTS "idx_orders_tenant_id";

CREATE INDEX IF NOT EXISTS "idx_transactions_tenant_created" ON "transactions" ("tenant_id", "created_at");
CREATE INDEX IF NOT EXISTS "idx_transactions_created_at" ON "transactions" ("created_at");
CREATE INDEX IF NOT EXISTS "idx_transactions_order_id" ON "transactions" ("order_id");
DROP INDEX IF EXISTS "idx_transactions_tenant_id";

CREATE INDEX IF NOT EXISTS "idx_payment_requests_order_id" ON "payment_requests" ("order_id");
CREATE INDEX IF NOT EXISTS "idx_payment_requests_share_id" ON "payment_requests" ("share_id");
CREATE INDEX IF NOT EXISTS "idx_payment_requests_tenant_created" ON "payment_requests" ("tenant_id", "created_at");

-- Guest table page polls its session's waiter calls.
CREATE INDEX IF NOT EXISTS "idx_service_requests_session_id" ON "service_requests" ("session_id");
-- Live tables board: active sessions per outlet.
CREATE INDEX IF NOT EXISTS "idx_table_sessions_tenant_status" ON "table_sessions" ("tenant_id", "status");

CREATE INDEX IF NOT EXISTS "idx_feedback_menu_ratings_feedback_id" ON "feedback_menu_ratings" ("feedback_id");
CREATE INDEX IF NOT EXISTS "idx_menus_category_id" ON "menus" ("category_id");

-- Attendance grows one row per staff per day: per-outlet date ranges and per-person history.
CREATE INDEX IF NOT EXISTS "idx_attendance_sessions_tenant_date" ON "attendance_sessions" ("tenant_id", "work_date");
CREATE INDEX IF NOT EXISTS "idx_attendance_sessions_user_id" ON "attendance_sessions" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_attendance_breaks_session_id" ON "attendance_breaks" ("session_id");

-- Role lists count users per role; delete checks and "users with this role" filter on it.
CREATE INDEX IF NOT EXISTS "idx_users_role_id" ON "users" ("role_id");

COMMIT;
