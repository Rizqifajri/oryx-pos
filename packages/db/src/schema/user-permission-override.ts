import { pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { permissions } from "./permission";
import { users } from "./user";

/**
 * Per-user exceptions to the user's role: `grant` adds a permission the role
 * lacks, `deny` removes one it has. A deny always wins.
 */
export const userPermissionOverrides = pgTable(
  "user_permission_overrides",
  {
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    permissionId: uuid("permission_id")
      .references(() => permissions.id, { onDelete: "cascade" })
      .notNull(),
    effect: text("effect").$type<"grant" | "deny">().notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.permissionId] })],
);
