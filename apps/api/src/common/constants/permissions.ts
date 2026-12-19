export const GLOBAL_ONLY_PERMISSIONS = new Set([
  // Tenant management - GLOBAL only (super admins manage restaurants)
  // "tenant:list" - REMOVED: Allow tenant users to list their own tenant
  "tenant:view",
  "tenant:create",
  "tenant:update",
  "tenant:delete",
  "tenant:manage",
  
  // Permission management - GLOBAL only (system-level permissions)
  // "permission:list" - REMOVED: Allow tenant admins to list permissions for role management
  "permission:view",
  "permission:create",
  "permission:update",
  "permission:delete",
  "permission:manage",
]);

/**
 * What a GLOBAL (platform) admin may do: manage tenants, their accounts and
 * roles, and system permissions — never a tenant's own operations (menus,
 * orders, customers, payments, attendance, branches).
 */
export const isPlatformPermission = (p: string): boolean =>
  p !== "tenant:manage-own" && /^(tenant|permission|role|user):/.test(p);
