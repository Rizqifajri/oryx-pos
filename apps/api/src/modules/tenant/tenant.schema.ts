import { z } from "zod";

export const createTenantSchema = z.object({
  name: z.string().min(2).max(100).trim(),
  slug: z.string().min(2).max(100).trim().optional(),
});

export const updateTenantSchema = z.object({
  name: z.string().min(2).max(100).trim().optional(),
  slug: z.string().min(2).max(100).trim().optional(),
  // Public table menu: subtitle, and whether guests can place orders.
  tagline: z.string().max(120).trim().nullable().optional(),
  isOpen: z.boolean().optional(),
  // Business profile captured at registration.
  address: z.string().max(255).trim().nullable().optional(),
  businessType: z.string().max(50).trim().nullable().optional(),
  country: z.string().regex(/^[A-Z]{2}$/, "Country must be an ISO-2 code").nullable().optional(),
  province: z.string().max(100).trim().nullable().optional(),
  city: z.string().max(100).trim().nullable().optional(),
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
