export type RoleRecord = {
  id: string
  tenantId: string
  name: string
  scope: "GLOBAL" | "TENANT"
  /** Set on system-managed default branch roles; they can't be edited or deleted. */
  presetKey?: string | null
  /** From the default role (role_presets), for display. */
  presetDescription?: string | null
  presetOrder?: number | null
  createdAt: string
  /** How many users hold this role. */
  userCount?: number
  permissions?: Array<{ id: string; name: string }>
}

/** A default role managed by super admins; every tenant holds a synced copy. */
export type RolePreset = {
  key: string
  name: string
  description: string | null
  appliesTo: "main" | "branch" | "all"
  sortOrder: number
  permissions: Array<{ id: string; name: string }>
}
