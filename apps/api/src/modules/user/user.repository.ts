import { Inject, Injectable } from "@nestjs/common";
import type { Db } from "@dio-sys-be/db";
import { roles, userBranchAccess, users } from "@dio-sys-be/db/schema";
import { eq, inArray, isNull } from "drizzle-orm";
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
  createdAt: users.createdAt,
};

@Injectable()
export class UserRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  /** Platform admins (no tenant). Tenant staff are listed per tenant. */
  async findPlatformUsers() {
    return await this.db.select(safeUserFields).from(users).where(isNull(users.tenantId));
  }

  async findUsersByTenantId(tenantId: string) {
    return await this.db
      .select(safeUserFields)
      .from(users)
      .where(eq(users.tenantId, tenantId));
  }

  /** Users of several tenants (master + branches), with the role name since the caller's role list only covers one tenant. */
  async findUsersByTenantIds(tenantIds: string[]) {
    return await this.db
      .select({ ...safeUserFields, roleName: roles.name })
      .from(users)
      .innerJoin(roles, eq(roles.id, users.roleId))
      .where(inArray(users.tenantId, tenantIds));
  }

  async findUserById(id: string) {
    const result = await this.db
      .select(safeUserFields)
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return result[0] || null;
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
