import type { MeResponse } from "@/features/auth/hooks/use-me"
import type { RoleRecord } from "../types"

/**
 * Mirrors the API rule (assertWithinOwnAccess): a tenant user can only give,
 * edit or remove a role whose permissions they all hold themselves.
 */
export function withinOwnAccess(role: RoleRecord, me: MeResponse | undefined) {
  if (!me) return false
  if (me.scope === "GLOBAL") return true
  return (role.permissions ?? []).every((p) => me.permissions.includes(p.name))
}

/** Custom roles (e.g. the owner's Admin) first by name, then default roles in their set order. */
export function sortRoles(roles: RoleRecord[]) {
  const rank = (r: RoleRecord) => (r.presetKey ? 1 + (r.presetOrder ?? 999) : 0)
  return [...roles].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
}
