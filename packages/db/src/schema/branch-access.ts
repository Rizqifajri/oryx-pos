import { pgTable, primaryKey, uuid } from "drizzle-orm/pg-core";
import { tenants } from "./tenant";
import { users } from "./user";

/**
 * Branches a master-tenant user may switch into when their role has
 * branch:list but not branch:manage (which grants every branch).
 */
export const userBranchAccess = pgTable(
  "user_branch_access",
  {
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    tenantId: uuid("tenant_id")
      .references(() => tenants.id, { onDelete: "cascade" })
      .notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.tenantId] })],
);
