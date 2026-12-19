import { Inject, Injectable } from "@nestjs/common";
import type { Db, DbOrTx } from "@dio-sys-be/db";
import {
  permissions,
  rolePermissions,
  rolePresetPermissions,
  rolePresets,
  roles,
  tenants,
  users,
} from "@dio-sys-be/db/schema";
import {
  and,
  asc,
  count,
  eq,
  getTableColumns,
  inArray,
  isNotNull,
  notInArray,
  sql,
} from "drizzle-orm";
import { ROLE_PRESETS } from "../../common/constants/role-presets";
import { DRIZZLE } from "../../database/database.module";

// Default-role copies carry the preset's description and order for display.
const roleWithPresetInfo = {
  ...getTableColumns(roles),
  presetDescription: rolePresets.description,
  presetOrder: rolePresets.sortOrder,
  userCount: sql<number>`(select count(*)::int from ${users} where ${users.roleId} = ${roles.id})`,
};

@Injectable()
export class RoleRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  /** GLOBAL-scoped roles. Tenant roles are listed per tenant. */
  async findGlobalRoles() {
    const allRoles = await this.db
      .select(roleWithPresetInfo)
      .from(roles)
      .leftJoin(rolePresets, eq(rolePresets.key, roles.presetKey))
      .where(eq(roles.scope, "GLOBAL"));

    if (allRoles.length === 0) return [];

    const roleIds = allRoles.map((r) => r.id);
    const allPerms = await this.db
      .select({
        roleId: rolePermissions.roleId,
        id: permissions.id,
        name: permissions.name,
      })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(inArray(rolePermissions.roleId, roleIds));

    return allRoles.map((role) => ({
      ...role,
      permissions: allPerms
        .filter((p) => p.roleId === role.id)
        .map((p) => ({ id: p.id, name: p.name })),
    }));
  }

  async findRolesByTenantId(tenantId: string) {
    const tenantRoles = await this.db
      .select(roleWithPresetInfo)
      .from(roles)
      .leftJoin(rolePresets, eq(rolePresets.key, roles.presetKey))
      .where(eq(roles.tenantId, tenantId));

    if (tenantRoles.length === 0) return [];

    const roleIds = tenantRoles.map((r) => r.id);
    const allPerms = await this.db
      .select({
        roleId: rolePermissions.roleId,
        id: permissions.id,
        name: permissions.name,
      })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(inArray(rolePermissions.roleId, roleIds));

    return tenantRoles.map((role) => ({
      ...role,
      permissions: allPerms
        .filter((p) => p.roleId === role.id)
        .map((p) => ({ id: p.id, name: p.name })),
    }));
  }

  async findRoleById(id: string) {
    const role = await this.db
      .select()
      .from(roles)
      .where(eq(roles.id, id))
      .limit(1);
    if (!role[0]) return null;

    const perms = await this.db
      .select({ id: permissions.id, name: permissions.name })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(eq(rolePermissions.roleId, id));

    return {
      ...role[0],
      permissions: perms,
    };
  }

  async createRole(
    data: {
      tenantId: string;
      name: string;
      scope: "GLOBAL" | "TENANT";
    },
    tx: DbOrTx = this.db,
  ) {
    const result = await tx.insert(roles).values(data).returning();
    return result[0];
  }

  async updateRole(
    id: string,
    data: { name?: string; scope?: "GLOBAL" | "TENANT" },
    tx: DbOrTx = this.db,
  ) {
    const values = Object.fromEntries(
      Object.entries(data).filter(([, v]) => v !== undefined),
    );

    // Editing only a role's permissions sends no column changes, and Drizzle
    // throws on an empty `set()`. Return the row unchanged instead.
    if (Object.keys(values).length === 0) {
      const existing = await tx
        .select()
        .from(roles)
        .where(eq(roles.id, id))
        .limit(1);
      return existing[0] || null;
    }

    const result = await tx
      .update(roles)
      .set(values)
      .where(eq(roles.id, id))
      .returning();
    return result[0] || null;
  }

  async countUsersWithRole(roleId: string) {
    const [row] = await this.db.select({ n: count() }).from(users).where(eq(users.roleId, roleId));
    return row?.n ?? 0;
  }

  async deleteRole(id: string) {
    // One transaction: if users still hold the role, its permissions are kept.
    return await this.db.transaction(async (tx) => {
      await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, id));
      const result = await tx.delete(roles).where(eq(roles.id, id)).returning();
      return result[0] || null;
    });
  }

  async syncRolePermissions(
    roleId: string,
    permissionIds: string[],
    tx: DbOrTx = this.db,
  ) {
    await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));

    if (permissionIds.length > 0) {
      const values = permissionIds.map((permissionId) => ({
        roleId,
        permissionId,
      }));
      await tx.insert(rolePermissions).values(values);
    }
  }

  /** Default roles with their permissions, in display order. */
  async findPresets(tx: DbOrTx = this.db) {
    const [presets, grants] = await Promise.all([
      tx.select().from(rolePresets).orderBy(asc(rolePresets.sortOrder), asc(rolePresets.name)),
      tx
        .select({ presetKey: rolePresetPermissions.presetKey, id: permissions.id, name: permissions.name })
        .from(rolePresetPermissions)
        .innerJoin(permissions, eq(permissions.id, rolePresetPermissions.permissionId)),
    ]);
    return presets.map((p) => ({
      ...p,
      permissions: grants
        .filter((g) => g.presetKey === p.key)
        .map((g) => ({ id: g.id, name: g.name })),
    }));
  }

  /** First boot only: fills role_presets from the code defaults (ROLE_PRESETS). */
  async seedPresetsIfEmpty(tx: DbOrTx = this.db) {
    const [row] = await tx.select({ n: count() }).from(rolePresets);
    if ((row?.n ?? 0) > 0) return false;

    const allPerms = await tx.select({ id: permissions.id, name: permissions.name }).from(permissions);
    const idByName = new Map(allPerms.map((p) => [p.name, p.id]));
    await tx.insert(rolePresets).values(
      ROLE_PRESETS.map((p, i) => ({
        key: p.key,
        name: p.name,
        description: p.description,
        appliesTo: p.appliesTo,
        sortOrder: i,
      })),
    );
    const grants = ROLE_PRESETS.flatMap((p) =>
      p.permissions([...idByName.keys()]).map((name) => ({
        presetKey: p.key,
        permissionId: idByName.get(name)!,
      })),
    );
    if (grants.length > 0) await tx.insert(rolePresetPermissions).values(grants);
    return true;
  }

  async savePreset(
    key: string,
    data: { name: string; description: string | null; appliesTo: "main" | "branch" | "all"; sortOrder: number },
    permissionIds: string[],
    tx: DbOrTx,
  ) {
    await tx
      .insert(rolePresets)
      .values({ key, ...data })
      .onConflictDoUpdate({ target: rolePresets.key, set: data });
    await tx.delete(rolePresetPermissions).where(eq(rolePresetPermissions.presetKey, key));
    if (permissionIds.length > 0) {
      await tx
        .insert(rolePresetPermissions)
        .values(permissionIds.map((permissionId) => ({ presetKey: key, permissionId })));
    }
  }

  async deletePreset(key: string, tx: DbOrTx) {
    await tx.delete(rolePresets).where(eq(rolePresets.key, key));
  }

  /**
   * Makes every tenant's copy of the default roles match role_presets: upserts
   * the copies that apply to each tenant (main vs branch) and resets their
   * permissions. Copies of presets that were removed or no longer apply are
   * deleted when nobody holds them, otherwise kept as ordinary custom roles.
   * Covers the given tenants, or every tenant when omitted. Idempotent.
   */
  async syncPresetRoles(tenantIds?: string[], tx?: DbOrTx): Promise<number> {
    if (tenantIds?.length === 0) return 0;
    if (!tx) return this.db.transaction((t) => this.syncPresetRoles(tenantIds, t));

    const [presets, targets] = await Promise.all([
      this.findPresets(tx),
      tx
        .select({ id: tenants.id, parentTenantId: tenants.parentTenantId })
        .from(tenants)
        .where(tenantIds ? inArray(tenants.id, tenantIds) : undefined),
    ]);
    if (targets.length === 0) return 0;

    const applies = (p: (typeof presets)[number], isBranch: boolean) =>
      p.appliesTo === "all" || p.appliesTo === (isBranch ? "branch" : "main");
    const rows = targets.flatMap((t) =>
      presets
        .filter((p) => applies(p, t.parentTenantId !== null))
        .map((p) => ({ tenantId: t.id, name: p.name, scope: "TENANT" as const, presetKey: p.key })),
    );

    const synced =
      rows.length === 0
        ? []
        : await tx
            .insert(roles)
            .values(rows)
            .onConflictDoUpdate({
              target: [roles.tenantId, roles.presetKey],
              targetWhere: sql`${roles.presetKey} is not null`,
              set: { name: sql`excluded.name` },
            })
            .returning({ id: roles.id, presetKey: roles.presetKey });

    if (synced.length > 0) {
      const permsByKey = new Map(presets.map((p) => [p.key, p.permissions]));
      await tx.delete(rolePermissions).where(inArray(rolePermissions.roleId, synced.map((r) => r.id)));
      const grants = synced.flatMap((r) =>
        (permsByKey.get(r.presetKey!) ?? []).map((p) => ({ roleId: r.id, permissionId: p.id })),
      );
      if (grants.length > 0) await tx.insert(rolePermissions).values(grants);
    }

    // Copies whose preset is gone or no longer applies to that tenant.
    const stale = await tx
      .select({ id: roles.id, holders: sql<number>`(select count(*) from ${users} where ${users.roleId} = ${roles.id})::int` })
      .from(roles)
      .where(
        and(
          isNotNull(roles.presetKey),
          inArray(roles.tenantId, targets.map((t) => t.id)),
          synced.length > 0 ? notInArray(roles.id, synced.map((r) => r.id)) : undefined,
        ),
      );
    const unheld = stale.filter((r) => r.holders === 0).map((r) => r.id);
    const held = stale.filter((r) => r.holders > 0).map((r) => r.id);
    if (unheld.length > 0) {
      await tx.delete(rolePermissions).where(inArray(rolePermissions.roleId, unheld));
      await tx.delete(roles).where(inArray(roles.id, unheld));
    }
    if (held.length > 0) {
      await tx.update(roles).set({ presetKey: null }).where(inArray(roles.id, held));
    }
    return targets.length;
  }
}
