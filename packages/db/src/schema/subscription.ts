import {
  boolean,
  date,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { tenants } from "./tenant";
import { users } from "./user";

/** null = unlimited. maxBranches/maxUsers count the whole account; maxTables/maxMenus count per outlet. */
export type PlanLimits = {
  maxBranches?: number | null;
  maxUsers?: number | null;
  maxTables?: number | null;
  maxMenus?: number | null;
};

export type FeatureOverrides = { add?: string[]; remove?: string[] };

/** The plan catalog, edited by GLOBAL admins. Prices are whole rupiah. */
export const plans = pgTable("plans", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  priceMonthly: integer("price_monthly").notNull().default(0),
  priceYearly: integer("price_yearly").notNull().default(0),
  features: jsonb("features").$type<string[]>().notNull().default([]),
  limits: jsonb("limits").$type<PlanLimits>().notNull().default({}),
  // Shown on the registration page and the upgrade form.
  isPublic: boolean("is_public").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** One per master tenant; branches use their master's. */
export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .references(() => tenants.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  planId: uuid("plan_id")
    .references(() => plans.id)
    .notNull(),
  status: text("status").$type<"trial" | "active" | "suspended" | "cancelled">().notNull().default("trial"),
  billingCycle: text("billing_cycle").$type<"monthly" | "yearly">().notNull().default("monthly"),
  trialEndsAt: timestamp("trial_ends_at"),
  // null = never expires (legacy / internal tenants).
  currentPeriodEnd: timestamp("current_period_end"),
  featureOverrides: jsonb("feature_overrides").$type<FeatureOverrides>().notNull().default({}),
  limitOverrides: jsonb("limit_overrides").$type<PlanLimits>().notNull().default({}),
  // Set up by the Oryx team by hand; recorded here for reference.
  subdomain: text("subdomain"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** A client asking for a plan; emailed to the Oryx team, who follow up by hand. */
export const subscriptionRequests = pgTable("subscription_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .references(() => tenants.id, { onDelete: "cascade" })
    .notNull(),
  planId: uuid("plan_id")
    .references(() => plans.id)
    .notNull(),
  billingCycle: text("billing_cycle").$type<"monthly" | "yearly">().notNull().default("monthly"),
  kind: text("kind").$type<"new" | "upgrade" | "renewal">().notNull(),
  contactName: text("contact_name").notNull(),
  contactEmail: text("contact_email").notNull(),
  contactPhone: text("contact_phone"),
  message: text("message"),
  status: text("status")
    .$type<"new" | "contacted" | "invoiced" | "done" | "rejected">()
    .notNull()
    .default("new"),
  handledBy: uuid("handled_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Official invoices the team sends by hand. Marking one paid extends the subscription. */
export const subscriptionInvoices = pgTable("subscription_invoices", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .references(() => tenants.id, { onDelete: "cascade" })
    .notNull(),
  requestId: uuid("request_id").references(() => subscriptionRequests.id, { onDelete: "set null" }),
  invoiceNumber: text("invoice_number").notNull().unique(),
  amount: integer("amount").notNull(),
  periodStart: date("period_start").notNull(),
  periodEnd: date("period_end").notNull(),
  status: text("status").$type<"draft" | "sent" | "paid" | "void">().notNull().default("draft"),
  // R2 key of the uploaded PDF.
  fileKey: text("file_key"),
  sentAt: timestamp("sent_at"),
  paidAt: timestamp("paid_at"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
