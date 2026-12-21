import { Inject, Injectable } from "@nestjs/common";
import type { Db } from "@dio-sys-be/db";
import type { DbOrTx } from "@dio-sys-be/db";
import {
  attendanceSessions,
  roles,
  tenants,
  userBranchAccess,
  userPermissionOverrides,
  users,
} from "@dio-sys-be/db/schema";
import { count, eq, inArray, sql, type SQL } from "drizzle-orm";
import { DRIZZLE } from "../../database/database.module";

/**
 * Projection used by every read and every `returning()` in this repository so a
 * password hash or refresh token can never leak into an API response.
 */
const safeUserFields = {
  id: users.id,
  tenantId: users.tenantId,
  roleId: users.roleId,
  name: users.name,
  email: users.email,
  avatarUrl: users.avatarUrl,
  emailVerifiedAt: users.emailVerifiedAt,
  status: users.status,
  lastLoginAt: users.lastLoginAt,
  createdAt: users.createdAt,
};

// Lists also name the role and outlet (with its main restaurant for a branch) and count personal permission exceptions.
const listFields = {
  ...safeUserFields,
  roleName: roles.name,
  tenantName: tenants.name,
  parentTenantName: sql<string | null>`(select p.name from ${tenants} p where p.id = ${tenants.parentTenantId})`,
  overrideCount: sql<number>`(select count(*)::int from ${userPermissionOverrides} where ${userPermissionOverrides.userId} = ${users.id})`,
};

@Injectable()
export class UserRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  /** Every account: the Oryx team and the staff of every tenant. */
  async findAllUsers() {
    return this.list();
  }

  async findUsersByTenantId(tenantId: string) {
    return this.list(eq(users.tenantId, tenantId));
  }

  /** Users of several tenants (master + branches). */
  async findUsersByTenantIds(tenantIds: string[]) {
    return this.list(inArray(users.tenantId, tenantIds));
  }

  async findUsersByRoleId(roleId: string) {
    return this.list(eq(users.roleId, roleId));
  }

  private list(where?: SQL) {
    return this.db
      .select(listFields)
      .from(users)
      .innerJoin(roles, eq(roles.id, users.roleId))
      .leftJoin(tenants, eq(tenants.id, users.tenantId))
      .where(where)
      .orderBy(users.name);
  }

  /** Replaces all of a user's permission exceptions. */
  async replaceOverrides(
    userId: string,
    rows: { permissionId: string; effect: "grant" | "deny" }[],
    tx: DbOrTx = this.db,
  ) {
    await tx.delete(userPermissionOverrides).where(eq(userPermissionOverrides.userId, userId));
    if (rows.length > 0) {
      await tx.insert(userPermissionOverrides).values(rows.map((r) => ({ ...r, userId })));
    }
  }

  async setStatus(id: string, status: "active" | "suspended") {
    const [row] = await this.db
      .update(users)
      .set(status === "suspended" ? { status, ...revokedSessions() } : { status })
      .where(eq(users.id, id))
      .returning(safeUserFields);
    return row ?? null;
  }

  /** Force sign-out: the refresh token goes and every access token issued so far stops working. */
  async revokeSessions(id: string) {
    await this.db.update(users).set(revokedSessions()).where(eq(users.id, id));
  }

  /** Attendance records are payroll history: deleting the user would cascade them away. */
  async countAttendanceSessions(id: string) {
    const [row] = await this.db
      .select({ n: count() })
      .from(attendanceSessions)
      .where(eq(attendanceSessions.userId, id));
    return row?.n ?? 0;
  }

  async findUserById(id: string) {
    const [row] = await this.list(eq(users.id, id)).limit(1);
    return row ?? null;
  }

  async findUserByEmail(email: string) {
    const result = await this.db
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    return result[0] || null;
  }

  async createUser(data: {
    tenantId: string | null;
    roleId: string;
    name: string;
    email: string;
    password: string | null;
  }) {
    const result = await this.db
      .insert(users)
      .values(data)
      .returning(safeUserFields);
    return result[0];
  }

  async updateUser(
    id: string,
    data: { name?: string; email?: string; password?: string; roleId?: string },
  ) {
    const result = await this.db
      .update(users)
      .set(data)
      .where(eq(users.id, id))
      .returning(safeUserFields);
    return result[0] || null;
  }

  /**
   * Moves a user to another outlet with a role of that outlet. Their refresh
   * token is revoked (they sign in again into the new outlet) and branch
   * access assignments, which only mean something on the main tenant, are dropped.
   */
  async moveUser(id: string, tenantId: string, roleId: string) {
    return await this.db.transaction(async (tx) => {
      await tx.delete(userBranchAccess).where(eq(userBranchAccess.userId, id));
      const [moved] = await tx
        .update(users)
        .set({ tenantId, roleId, refreshToken: null, refreshTokenExpiresAt: null })
        .where(eq(users.id, id))
        .returning(safeUserFields);
      return moved ?? null;
    });
  }

  async deleteUser(id: string) {
    const result = await this.db
      .delete(users)
      .where(eq(users.id, id))
      .returning({ id: users.id, name: users.name, email: users.email });
    return result[0] || null;
  }
}

// Whole seconds: JWT iat has no milliseconds, so a token issued later in the same second must still pass.
const revokedSessions = () => ({
  sessionsValidAfter: new Date(Math.floor(Date.now() / 1000) * 1000),
  refreshToken: null,
  refreshTokenExpiresAt: null,
});
