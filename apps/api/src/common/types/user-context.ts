export interface UserContext {
  userId: string;
  // The tenant this request acts on: the user's own, or one of its branches
  // when a master-tenant user sent X-Tenant-Id.
  tenantId: string | null;
  // The tenant the user belongs to (users.tenant_id).
  homeTenantId: string | null;
  // Every tenant this user may act on: home + accessible branches. Empty for
  // GLOBAL users, who bypass tenant checks.
  tenantIds: string[];
  scope: "GLOBAL" | "TENANT";
  roles: string[];
  permissions: string[];
}
