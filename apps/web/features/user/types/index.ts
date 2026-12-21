export type UserStatus = "active" | "suspended"

export type User = {
  id: string
  tenantId: string
  roleId: string
  roleName: string
  /** Null for Oryx team accounts. */
  tenantName: string | null
  /** Set when the user's outlet is a branch. */
  parentTenantName: string | null
  name: string
  email: string
  emailVerifiedAt?: string | null
  status: UserStatus
  lastLoginAt: string | null
  /** Personal permission exceptions on top of the role. */
  overrideCount: number
  createdAt: string
}

export type PermissionOverride = { permissionId: string; name: string; effect: "grant" | "deny" }

/** GET /users/:id/permissions */
export type UserAccess = {
  userId: string
  scope: "GLOBAL" | "TENANT"
  roleId: string
  roleName: string
  rolePermissions: string[]
  overrides: PermissionOverride[]
  /** Role + grants - denies. */
  permissions: string[]
}
