import { index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { tenants } from "./tenant";
import { users } from "./user";

/** What a GLOBAL admin changed, and when. Rows outlive the actor and the tenant. */
export const adminAuditLogs = pgTable(
  "admin_audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    // Kept as text so the entry still reads after the user is deleted.
    actorEmail: text("actor_email"),
    action: text("action").notNull(),
    tenantId: uuid("tenant_id").references(() => tenants.id, { onDelete: "set null" }),
    targetId: text("target_id"),
    details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("admin_audit_logs_created_at_idx").on(t.createdAt), index("admin_audit_logs_tenant_idx").on(t.tenantId)],
);
