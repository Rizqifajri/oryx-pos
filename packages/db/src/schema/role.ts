import { sql } from "drizzle-orm";
import { date, pgEnum, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { tenants } from "./tenant";

export const roleScope = pgEnum("roleScope", ["GLOBAL", "TENANT"]);

export const roles = pgTable(
  "roles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").references(() => tenants.id),
    name: text("name").notNull(),
    scope: roleScope("scope").default("TENANT").notNull(),
    // Set on system-managed branch roles (branch_manager, cashier, ...): their
    // permissions are synced from code and tenants cannot edit them.
    presetKey: text("preset_key"),
    createdAt: date("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("roles_tenant_preset_key_idx")
      .on(table.tenantId, table.presetKey)
      .where(sql`${table.presetKey} is not null`),
  ],
);
