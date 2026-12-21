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

  // Platform areas under /admin - GLOBAL only
  "report:view",
  "report:export",
  "subscription:list",
  "subscription:manage",
  "plan:list",
  "plan:manage",
  "invoice:manage",
  "audit:list",
  "role-preset:list",
  "role-preset:manage",
]);

/**
 * What a GLOBAL (platform) admin may do: manage tenants, their accounts and
 * roles, and system permissions — never a tenant's own operations (menus,
 * orders, customers, payments, attendance, branches).
 */
export const isPlatformPermission = (p: string): boolean =>
  p !== "tenant:manage-own" && /^(tenant|permission|role|user|report|subscription|plan|invoice|audit|role-preset):/.test(p);

/** Can manage platform accounts and their roles: the last one must never be locked out. */
export const isAccountAdmin = (perms: string[]): boolean =>
  perms.includes("user:manage") && perms.includes("role:manage");
