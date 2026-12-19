import type { UserContext } from "../types/user-context";
import { isPlatformPermission } from "../constants/permissions";
import { AppError } from "../errors/app-error";
import { hasAccountAdmin, type PlatformAccess } from "./effective-permissions";

export const assertGlobalScope = (ctx: UserContext): void => {
  if (ctx.scope !== "GLOBAL") {
    throw new AppError("This operation requires GLOBAL scope", 403);
  }
};

export const assertTenantScope = (ctx: UserContext): void => {
  if (ctx.scope !== "TENANT") {
    throw new AppError("This operation requires TENANT scope", 403);
  }
};

export const assertScopeOneOf = (
  ctx: UserContext,
  scopes: Array<"GLOBAL" | "TENANT">,
): void => {
  if (!scopes.includes(ctx.scope)) {
    throw new AppError(
      `This operation requires one of: ${scopes.join(", ")} scope`,
      403,
    );
  }
};

export const assertTenantMatch = (
  ctx: UserContext,
  resourceTenantId: string | null,
): void => {
  // GLOBAL users have access to all resources
  if (ctx.scope === "GLOBAL") {
    return;
  }

  // TENANT users cannot access global resources (null tenantId)
  if (resourceTenantId === null) {
    throw new AppError("You do not have access to this global resource", 403);
  }

  // TENANT users can only access resources in their tenant or, for a master
  // tenant, its accessible branches
  if (!ctx.tenantIds.includes(resourceTenantId)) {
    throw new AppError("You do not have access to this resource", 403);
  }
};

export const assertPermission = (ctx: UserContext, required: string): void => {
  if (ctx.scope === "GLOBAL") return;
  if (!ctx.permissions.includes(required)) {
    throw new AppError(`Missing required permission: ${required}`, 403);
  }
};

/**
 * A user may only hand out (or manage someone holding) access they have
 * themselves — otherwise anyone with user:create could mint an Admin, or a
 * Manager could reset the owner's password. Platform admins are exempt for
 * tenant access (`targetScope` TENANT) but not between platform accounts.
 */
export const assertWithinOwnAccess = (
  ctx: UserContext,
  permissionNames: string[],
  message: string,
  targetScope: "GLOBAL" | "TENANT" = "TENANT",
): void => {
  if (ctx.scope === "GLOBAL" && targetScope === "TENANT") return;
  // A platform role's tenant permissions mean nothing, so only platform ones are compared.
  const relevant = targetScope === "GLOBAL" ? permissionNames.filter(isPlatformPermission) : permissionNames;
  const missing = relevant.filter((p) => !ctx.permissions.includes(p));
  if (missing.length > 0) {
    throw new AppError(message, 403, {
      code: "ABOVE_OWN_ACCESS",
      details: { missing },
    });
  }
};

/** Refuses a change (`after`) that would leave no active platform user able to manage accounts and roles. */
export const assertKeepsAccountAdmin = (before: PlatformAccess[], after: PlatformAccess[]): void => {
  if (hasAccountAdmin(before) && !hasAccountAdmin(after)) {
    throw new AppError(
      "This would leave no platform admin who can manage accounts and roles",
      409,
      { code: "LAST_ACCOUNT_ADMIN" },
    );
  }
};
