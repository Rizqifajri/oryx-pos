import { boolean, date, integer, jsonb, type AnyPgColumn, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** Public table menu look. Every field optional: unset inherits the master tenant, then the CSS default. */
export type MenuTheme = {
  logoUrl?: string;
  /** One = static cover, several = slider. A banner may link to a menu item or an external URL. */
  banners?: { imageUrl: string; menuId?: string; url?: string }[];
  colors?: Partial<
    Record<
      | "bg" | "surface" | "surfaceMuted" | "ink" | "onInk" | "muted" | "subtle"
      | "line" | "pillBg" | "pillFg" | "accent" | "success" | "best",
      string
    >
  >;
  font?: "jakarta" | "inter" | "poppins" | "playfair";
  radius?: "sharp" | "default" | "round";
  layout?: Partial<{
    showCover: boolean;
    showRestaurantCard: boolean;
    showSearch: boolean;
    showCategoryRail: boolean;
    showBadges: boolean;
    cardStyle: "grid" | "list";
  }>;
};

/** Per weekday: open and close as "HH:MM" (close may be past midnight, e.g. "02:00"), or null = closed that day. */
export type OpeningHours = Partial<
  Record<"mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun", { open: string; close: string } | null>
>;

export const tenants = pgTable("tenants", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  // Shown on the public table menu under the restaurant name.
  tagline: text("tagline"),
  // When false the public menu stays browsable but guests cannot order.
  isOpen: boolean("is_open").notNull().default(true),
  // Business profile captured at registration; nullable for pre-existing tenants.
  address: text("address"),
  businessType: text("business_type"),
  country: text("country"), // ISO 3166-1 alpha-2
  province: text("province"),
  city: text("city"),
  plan: text("plan"),
  // Set on a branch: the master tenant that manages it. One level only.
  parentTenantId: uuid("parent_tenant_id").references((): AnyPgColumn => tenants.id),
  menuTheme: jsonb("menu_theme").$type<MenuTheme>(),
  // "deactivated": closed for good but kept for its history. Staff can't sign in,
  // guests can't order and it doesn't count toward the plan's branch limit.
  status: text("status").$type<"active" | "deactivated">().notNull().default("active"),
  deactivatedAt: timestamp("deactivated_at"),
  phone: text("phone"),
  openingHours: jsonb("opening_hours").$type<OpeningHours>(),
  // Basis points (1000 = 10%). Null on a branch = the main outlet's rate, then the default.
  taxBps: integer("tax_bps"),
  serviceBps: integer("service_bps"),
  createdAt: date("created_at").notNull().defaultNow(),
});
