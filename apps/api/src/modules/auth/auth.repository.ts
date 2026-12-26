import { Inject, Injectable } from "@nestjs/common";
import type { Db, DbOrTx } from "@dio-sys-be/db";
import {
  authTokens,
  permissions,
  rolePermissions,
  roles,
  tenants,
  userBranchAccess,
  userPermissionOverrides,
  users,
} from "@dio-sys-be/db/schema";
import { and, asc, eq, isNull } from "drizzle-orm";
import { DRIZZLE } from "../../database/database.module";
import { effectivePermissions } from "../../common/utils/effective-permissions";

@Injectable()
export class AuthRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async findUserByEmail(email: string) {
    const result = await this.db
      .select()
      .from(users)
      .where(and(eq(users.email, email), isNull(users.deletedAt)))
      .limit(1);
    return result[0] ?? null;
  }

  async findUserById(id: string) {
    const result = await this.db
      .select()
      .from(users)
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
      .limit(1);
    return result[0] ?? null;
  }

  async findTenantBySlug(slug: string) {
    const result = await this.db
      .select()
      .from(tenants)
      .where(eq(tenants.slug, slug))
      .limit(1);
    return result[0] ?? null;
  }

  // The create* helpers below run inside register()'s transaction, so `tx` is
  // required rather than defaulted.
  async createTenant(
    data: {
      name: string;
      slug: string;
      address: string;
      businessType: string;
      country: string;
      province: string;
      city: string;
      plan: string;
    },
    tx: DbOrTx,
  ) {
    const [tenant] = await tx.insert(tenants).values(data).returning();
    if (!tenant) throw new Error("Failed to create tenant");
    return tenant;
  }

  async createRole(
    data: { tenantId: string; name: string; scope: "GLOBAL" | "TENANT" },
    tx: DbOrTx,
  ) {
    const [role] = await tx.insert(roles).values(data).returning();
    if (!role) throw new Error("Failed to create role");
    return role;
  }

  async findAllPermissions(tx: DbOrTx) {
    return tx.select().from(permissions);
  }

  async createRolePermissions(
    rows: { roleId: string; permissionId: string }[],
    tx: DbOrTx,
  ) {
    if (rows.length === 0) return;
    await tx.insert(rolePermissions).values(rows);
  }

  async createUser(
    data: {
      tenantId: string;
      roleId: string;
      name: string;
      email: string;
      phone: string;
      password: string;
    },
    tx: DbOrTx,
  ) {
    const [user] = await tx.insert(users).values(data).returning();
    if (!user) throw new Error("Failed to create user");
    return user;
  }

  /** Staff of a deactivated outlet can't sign in or refresh. */
  async isOutletDeactivated(tenantId: string | null) {
    if (!tenantId) return false;
    const [row] = await this.db
      .select({ status: tenants.status })
      .from(tenants)
      .where(eq(tenants.id, tenantId))
      .limit(1);
    return row?.status === "deactivated";
  }

  async findTenantById(id: string) {
    const result = await this.db
      .select()
      .from(tenants)
      .where(eq(tenants.id, id))
      .limit(1);
    return result[0] ?? null;
  }

  /**
   * Branches of `homeTenantId` the user may enter: all of them with
   * branch:manage (`all`), otherwise only those assigned in user_branch_access.
   */
  async findAccessibleBranches(userId: string, homeTenantId: string, all: boolean) {
    const columns = { id: tenants.id, name: tenants.name, slug: tenants.slug };
    if (all) {
      return this.db
        .select(columns)
        .from(tenants)
        .where(and(eq(tenants.parentTenantId, homeTenantId), eq(tenants.status, "active")))
        .orderBy(asc(tenants.name));
    }
    return this.db
      .select(columns)
      .from(userBranchAccess)
      .innerJoin(tenants, eq(tenants.id, userBranchAccess.tenantId))
      .where(
        and(
          eq(userBranchAccess.userId, userId),
          eq(tenants.parentTenantId, homeTenantId),
          eq(tenants.status, "active"),
        ),
      )
      .orderBy(asc(tenants.name));
  }

  async findRoleWithPermissions(roleId: string) {
    const roleResult = await this.db
      .select()
      .from(roles)
      .where(eq(roles.id, roleId))
      .limit(1);

    if (!roleResult[0]) return null;

    const perms = await this.db
      .select({ name: permissions.name })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(eq(rolePermissions.roleId, roleId));

    return {
      ...roleResult[0],
      permissions: perms.map((p) => p.name),
    };
  }

  /**
   * Live scope + permissions for a user, read on every authenticated request so
   * a role or override edit takes effect immediately instead of when the 24h
   * token expires. `permissions` is the effective set (role + grants - denies).
   */
  async findUserAuthContext(userId: string) {
    const [rows, overrides] = await Promise.all([
      this.db
        .select({
          tenantId: users.tenantId,
          roleId: users.roleId,
          status: users.status,
          sessionsValidAfter: users.sessionsValidAfter,
          outletStatus: tenants.status,
          scope: roles.scope,
          permission: permissions.name,
        })
        .from(users)
        .innerJoin(roles, eq(users.roleId, roles.id))
        .leftJoin(tenants, eq(tenants.id, users.tenantId))
        .leftJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
        .leftJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
        .where(and(eq(users.id, userId), isNull(users.deletedAt))),
      this.findOverrides(userId),
    ]);

    if (!rows[0]) return null;

    const rolePermissionNames = rows
      .map((r) => r.permission)
      .filter((name): name is string => name !== null);

    return {
      tenantId: rows[0].tenantId,
      roleId: rows[0].roleId,
      status: rows[0].status,
      sessionsValidAfter: rows[0].sessionsValidAfter,
      /** Null for platform accounts. */
      outletStatus: rows[0].outletStatus,
      scope: rows[0].scope,
      rolePermissions: rolePermissionNames,
      overrides,
      permissions: effectivePermissions(rolePermissionNames, overrides),
    };
  }

  async findOverrides(userId: string) {
    return this.db
      .select({
        permissionId: userPermissionOverrides.permissionId,
        name: permissions.name,
        effect: userPermissionOverrides.effect,
      })
      .from(userPermissionOverrides)
      .innerJoin(permissions, eq(permissions.id, userPermissionOverrides.permissionId))
      .where(eq(userPermissionOverrides.userId, userId));
  }

  /** Every platform user's access inputs, for the "last account admin" check. */
  async findPlatformAccess() {
    // shortcut: one auth-context read per platform user; fine for a handful of Oryx staff accounts.
    const platform = await this.db.select({ id: users.id }).from(users).where(and(isNull(users.tenantId), isNull(users.deletedAt)));
    const rows = await Promise.all(
      platform.map(async ({ id }) => {
        const auth = await this.findUserAuthContext(id);
        return auth && { userId: id, ...auth };
      }),
    );
    return rows.filter((r) => r !== null);
  }

  async markLoggedIn(userId: string) {
    await this.db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, userId));
  }

  async updateUserRefreshToken(
    userId: string,
    refreshToken: string,
    expiresAt: Date,
  ) {
    const [user] = await this.db
      .update(users)
      .set({ refreshToken, refreshTokenExpiresAt: expiresAt })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async clearUserRefreshToken(userId: string) {
    await this.db
      .update(users)
      .set({ refreshToken: null, refreshTokenExpiresAt: null })
      .where(eq(users.id, userId));
  }

  async createAuthToken(
    data: {
      userId: string;
      type: "EMAIL_VERIFICATION" | "PASSWORD_RESET";
      tokenHash: string;
      expiresAt: Date;
    },
    tx: DbOrTx = this.db,
  ) {
    const [row] = await tx.insert(authTokens).values(data).returning();
    if (!row) throw new Error("Failed to create auth token");
    return row;
  }

  async invalidateUserTokens(
    userId: string,
    type: "EMAIL_VERIFICATION" | "PASSWORD_RESET",
    tx: DbOrTx = this.db,
  ) {
    await tx
      .update(authTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(authTokens.userId, userId),
          eq(authTokens.type, type),
          isNull(authTokens.usedAt),
        ),
      );
  }

  async findUnusedAuthToken(
    tokenHash: string,
    type: "EMAIL_VERIFICATION" | "PASSWORD_RESET",
  ) {
    const [row] = await this.db
      .select()
      .from(authTokens)
      .where(
        and(
          eq(authTokens.tokenHash, tokenHash),
          eq(authTokens.type, type),
          isNull(authTokens.usedAt),
        ),
      )
      .limit(1);
    return row ?? null;
  }

  async consumeAuthToken(id: string, tx: DbOrTx = this.db) {
    await tx
      .update(authTokens)
      .set({ usedAt: new Date() })
      .where(eq(authTokens.id, id));
  }

  async markEmailVerified(userId: string, tx: DbOrTx = this.db) {
    await tx
      .update(users)
      .set({ emailVerifiedAt: new Date() })
      .where(eq(users.id, userId));
  }

  async updateUserPasswordAndVerify(
    userId: string,
    passwordHash: string,
    tx: DbOrTx = this.db,
  ) {
    await tx
      .update(users)
      .set({
        password: passwordHash,
        emailVerifiedAt: new Date(),
        refreshToken: null,
        refreshTokenExpiresAt: null,
      })
      .where(eq(users.id, userId));
  }

  async updateUserProfile(
    userId: string,
    data: { name?: string; avatarUrl?: string | null },
  ) {
    const [updated] = await this.db
      .update(users)
      .set(data)
      .where(eq(users.id, userId))
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        avatarUrl: users.avatarUrl,
      });
    return updated ?? null;
  }

  async updateUserPassword(userId: string, passwordHash: string) {
    await this.db
      .update(users)
      .set({ password: passwordHash })
      .where(eq(users.id, userId));
  }
}
