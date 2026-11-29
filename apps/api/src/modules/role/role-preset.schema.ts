import { z } from "zod";

const presetFields = {
  name: z.string().min(2).max(100).trim(),
  description: z.string().max(200).trim().nullable().optional(),
  appliesTo: z.enum(["main", "branch", "all"]),
  sortOrder: z.number().int().min(0).max(999).optional(),
  permissionIds: z.array(z.string().uuid()).max(500),
};

export const createRolePresetSchema = z.object({
  // Stored in every tenant's roles.preset_key; cannot change after creation.
  key: z
    .string()
    .regex(/^[a-z][a-z0-9_]{1,40}$/, "Lowercase letters, digits and _ only, e.g. head_chef"),
  ...presetFields,
});

export const updateRolePresetSchema = z.object(presetFields).partial();

export type CreateRolePresetInput = z.infer<typeof createRolePresetSchema>;
export type UpdateRolePresetInput = z.infer<typeof updateRolePresetSchema>;
