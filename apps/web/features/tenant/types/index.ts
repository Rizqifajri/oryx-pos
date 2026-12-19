export type Tenant = {
  id: string
  name: string
  slug: string
  /** Set on a branch: its main restaurant. */
  parentTenantId?: string | null
  createdAt: string
}
