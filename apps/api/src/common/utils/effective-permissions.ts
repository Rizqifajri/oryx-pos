import { isAccountAdmin } from "../constants/permissions";

export type PermissionOverride = { name: string; effect: "grant" | "deny" };

/** What a user may do: their role's permissions, plus grants, minus denies (a deny always wins). */
export const effectivePermissions = (rolePerms: string[], overrides: PermissionOverride[]): string[] => {
  const denied = new Set(overrides.filter((o) => o.effect === "deny").map((o) => o.name));
  const granted = overrides.filter((o) => o.effect === "grant").map((o) => o.name);
  return [...new Set([...rolePerms, ...granted])].filter((p) => !denied.has(p));
};

export type PlatformAccess = {
  userId: string;
  roleId: string;
  status: string;
  rolePermissions: string[];
  overrides: PermissionOverride[];
};

/** Whether some active platform user can still manage accounts and roles. */
export const hasAccountAdmin = (rows: PlatformAccess[]): boolean =>
  rows.some(
    (r) => r.status === "active" && isAccountAdmin(effectivePermissions(r.rolePermissions, r.overrides)),
  );
