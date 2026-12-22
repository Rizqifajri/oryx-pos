import { z } from "zod";

export const createTenantSchema = z.object({
  name: z.string().min(2).max(100).trim(),
  slug: z.string().min(2).max(100).trim().optional(),
});

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colors must be #RRGGBB");
const colorKeys = [
  "bg", "surface", "surfaceMuted", "ink", "onInk", "muted", "subtle",
  "line", "pillBg", "pillFg", "accent", "success", "best",
] as const;

// Strict + hex-only because the web client writes these values into a <style> tag.
export const menuThemeSchema = z
  .object({
    logoUrl: z.string().min(1).max(2048).optional(),
    banners: z
      .array(
        z
          .object({
            imageUrl: z.string().min(1).max(2048),
            menuId: z.string().uuid().optional(),
            // http(s) only: this becomes an <a href> on the public menu.
            url: z.string().url().max(2048).regex(/^https?:\/\//i, "Link must start with http:// or https://").optional(),
          })
          .strict()
          .refine((b) => !(b.menuId && b.url), "A banner links to a menu item or a URL, not both"),
      )
      .max(6)
      .optional(),
    colors: z
      .object(Object.fromEntries(colorKeys.map((k) => [k, hex.optional()])) as Record<
        (typeof colorKeys)[number],
        z.ZodOptional<typeof hex>
      >)
      .strict()
      .optional(),
    font: z.enum(["jakarta", "inter", "poppins", "playfair"]).optional(),
    radius: z.enum(["sharp", "default", "round"]).optional(),
    layout: z
      .object({
        showCover: z.boolean().optional(),
        showRestaurantCard: z.boolean().optional(),
        showSearch: z.boolean().optional(),
        showCategoryRail: z.boolean().optional(),
        showBadges: z.boolean().optional(),
        cardStyle: z.enum(["grid", "list"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM (24-hour)");
// null = closed that day; close earlier than open means past midnight.
const dayHours = z.object({ open: hhmm, close: hhmm }).strict().nullable().optional();
export const openingHoursSchema = z
  .object({ mon: dayHours, tue: dayHours, wed: dayHours, thu: dayHours, fri: dayHours, sat: dayHours, sun: dayHours })
  .strict();
// Basis points: 1000 = 10%. null = use the main outlet's rate, then the default.
const bps = z.number().int().min(0).max(10000);

export const updateTenantSchema = z.object({
  name: z.string().min(2).max(100).trim().optional(),
  slug: z.string().min(2).max(100).trim().optional(),
  // Public table menu: subtitle, and whether guests can place orders.
  tagline: z.string().max(120).trim().nullable().optional(),
  isOpen: z.boolean().optional(),
  // Public table menu design; null resets to the master's / default design.
  menuTheme: menuThemeSchema.nullable().optional(),
  // Business profile captured at registration.
  address: z.string().max(255).trim().nullable().optional(),
  businessType: z.string().max(50).trim().nullable().optional(),
  country: z.string().regex(/^[A-Z]{2}$/, "Country must be an ISO-2 code").nullable().optional(),
  province: z.string().max(100).trim().nullable().optional(),
  city: z.string().max(100).trim().nullable().optional(),
  // Outlet contact and hours, shown on the outlet page and the guest menu.
  phone: z.string().trim().max(30).regex(/^[0-9+()\-\s]*$/, "Phone can only hold digits, spaces and + ( ) -").nullable().optional(),
  openingHours: openingHoursSchema.nullable().optional(),
  // Applied to orders placed from now on; orders already placed keep their rates.
  taxBps: bps.nullable().optional(),
  serviceBps: bps.nullable().optional(),
});

export const createBranchSchema = z.object({
  name: z.string().min(2).max(100).trim(),
  slug: z.string().min(2).max(100).trim().optional(),
  address: z.string().max(255).trim().optional(),
  province: z.string().max(100).trim().optional(),
  city: z.string().max(100).trim().optional(),
  // Copy the master's categories and menus into the new branch.
  copyMenu: z.boolean().default(true),
});

export type CreateTenantInput = z.infer<typeof createTenantSchema>;
export type UpdateTenantInput = z.infer<typeof updateTenantSchema>;
export type CreateBranchInput = z.infer<typeof createBranchSchema>;

export const pushMenuSchema = z.object({
  menuIds: z.array(z.string().uuid()).min(1).max(500),
  branchIds: z.array(z.string().uuid()).min(1).max(100),
});
export type PushMenuInput = z.infer<typeof pushMenuSchema>;

export const branchAccessSchema = z.object({
  tenantIds: z.array(z.string().uuid()).max(100),
});
export type BranchAccessInput = z.infer<typeof branchAccessSchema>;

export const moveUserSchema = z.object({
  tenantId: z.string().uuid(),
  // Optional when the user holds a default role that also exists there.
  roleId: z.string().uuid().optional(),
});
export type MoveUserInput = z.infer<typeof moveUserSchema>;
