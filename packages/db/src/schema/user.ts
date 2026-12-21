import { date, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { roles } from "./role";
import { tenants } from "./tenant";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").references(() => tenants.id),
  roleId: uuid("role_id")
    .references(() => roles.id)
    .notNull(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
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
}, (t) => [
  index("idx_users_role_id").on(t.roleId),
]);
