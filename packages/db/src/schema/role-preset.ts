import { integer, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { permissions } from "./permission";

/**
 * Default roles every tenant gets, managed by GLOBAL admins. Each tenant holds
 * a synced copy in `roles` (roles.preset_key = key) that tenants cannot edit.
 */
export const rolePresets = pgTable("role_presets", {
  key: text("key").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  appliesTo: text("applies_to").$type<"main" | "branch" | "all">().notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const rolePresetPermissions = pgTable(
  "role_preset_permissions",
  {
    presetKey: text("preset_key")
      .references(() => rolePresets.key, { onDelete: "cascade" })
      .notNull(),
    permissionId: uuid("permission_id")
      .references(() => permissions.id, { onDelete: "cascade" })
      .notNull(),
  },
  (table) => [primaryKey({ columns: [table.presetKey, table.permissionId] })],
);
