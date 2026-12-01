export type User = {
  id: string
  tenantId: string
  roleId: string
  name: string
  email: string
  emailVerifiedAt?: string | null
  createdAt: string
  /** Only on the combined master + branches list. */
  roleName?: string
}
