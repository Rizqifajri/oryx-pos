import { z } from "zod";

export const createUserSchema = z.object({
  tenantId: z.string().uuid().nullable().optional(),
  roleId: z.string().uuid(),
  name: z.string().min(2).max(100).trim(),
  email: z.string().email().toLowerCase().trim(),
  password: z
    .string()
    .min(8)
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      "Password must contain uppercase, lowercase, and digit",
    )
    .optional(),
});
// Note: tenantId validation based on role scope will be done in service layer

export const updateUserSchema = z.object({
  name: z.string().min(2).max(100).trim().optional(),
  email: z.string().email().toLowerCase().trim().optional(),
  password: z
    .string()
    .min(8)
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      "Password must contain uppercase, lowercase, and digit",
    )
    .optional(),
  roleId: z.string().uuid().optional(),
});

export const setUserPermissionsSchema = z.object({
  overrides: z
    .array(
      z.object({
        permissionId: z.string().uuid(),
        effect: z.enum(["grant", "deny"]),
      }),
    )
    .max(500),
});

export type SetUserPermissionsInput = z.infer<typeof setUserPermissionsSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
