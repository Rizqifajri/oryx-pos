import { sql } from "drizzle-orm";
import { date, index, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { roles } from "./role";
import { tenants } from "./tenant";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").references(() => tenants.id),
  roleId: uuid("role_id")
    .references(() => roles.id)
    .notNull(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  avatarUrl: text("avatar_url"),
  password: text("password"),
  emailVerifiedAt: timestamp("email_verified_at"),
  refreshToken: text("refresh_token"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  // A suspended user cannot sign in or use an existing session.
  status: text("status").$type<"active" | "suspended">().notNull().default("active"),
  lastLoginAt: timestamp("last_login_at"),
  // Access tokens issued before this are rejected (force sign-out).
  sessionsValidAfter: timestamp("sessions_valid_after"),
  createdAt: date("created_at").notNull().defaultNow(),
  // Soft delete: the row stays for order/attendance/audit history, but the user is gone everywhere else.
  deletedAt: timestamp("deleted_at"),
}, (t) => [
  // Unique among live users only, so a deleted user's email can sign up again.
  uniqueIndex("uniq_users_email_live").on(t.email).where(sql`${t.deletedAt} is null`),
  index("idx_users_role_id").on(t.roleId),
  // Staff lists (per outlet, sorted by name) and staff counts only ever read live users.
  index("idx_users_tenant_name_live").on(t.tenantId, t.name).where(sql`${t.deletedAt} is null`),
]);
