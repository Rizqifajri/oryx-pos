import type { MeResponse } from "@/features/auth/hooks/use-me"
import type { RoleRecord } from "../types"
import { isPlatformPermission } from "./permission-groups"

/**
 * Mirrors the API rule (assertWithinOwnAccess): a tenant user can only give,
 * edit or remove a role whose permissions they all hold themselves.
 */
export function withinOwnAccess(role: RoleRecord, me: MeResponse | undefined) {
  if (!me) return false
  return withinOwnPermissions((role.permissions ?? []).map((p) => p.name), role.scope, me)
}

/** Same rule for a set of permission names (e.g. a user's role plus exceptions). */
export function withinOwnPermissions(names: string[], targetScope: "GLOBAL" | "TENANT", me: MeResponse) {
  // Platform admins manage tenant access freely; between platform accounts only platform permissions count.
  if (me.scope === "GLOBAL" && targetScope === "TENANT") return true
  const relevant = targetScope === "GLOBAL" ? names.filter(isPlatformPermission) : names
  return relevant.every((p) => me.permissions.includes(p))
}

/** Custom roles (e.g. the owner's Admin) first by name, then default roles in their set order. */
export function sortRoles(roles: RoleRecord[]) {
  const rank = (r: RoleRecord) => (r.presetKey ? 1 + (r.presetOrder ?? 999) : 0)
  return [...roles].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
}
