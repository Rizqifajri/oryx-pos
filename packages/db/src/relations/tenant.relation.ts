import { relations } from "drizzle-orm";
import { tenants, users } from "../schema";

export const tenantRelations = relations(tenants, ({ one, many }) => ({
  tenantUsers: many(users),
  parent: one(tenants, {
    fields: [tenants.parentTenantId],
    references: [tenants.id],
    relationName: "tenant_branches",
  }),
  branches: many(tenants, { relationName: "tenant_branches" }),
}));
