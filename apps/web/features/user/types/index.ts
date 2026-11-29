export type User = {
  id: string
  tenantId: string
  roleId: string
  name: string
  email: string
  createdAt: string
  /** Only on the combined master + branches list. */
  roleName?: string
}
