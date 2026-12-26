import { Inject, Injectable } from "@nestjs/common";
import type { Db, DbOrTx } from "@dio-sys-be/db";
import {
  categories,
  menus,
  orders,
  rolePermissions,
  roles,
  tableSessions,
  tables,
  tenants,
  transactions,
  userBranchAccess,
  users,
} from "@dio-sys-be/db/schema";
import type { MenuTheme, OpeningHours } from "@dio-sys-be/db/schema";
import { and, asc, count, eq, inArray, isNull, sql } from "drizzle-orm";
import { DRIZZLE } from "../../database/database.module";
import { outletRates } from "../../common/utils/outlet-rates";
import type { Rates } from "../../common/utils/pricing";

@Injectable()
export class TenantRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async findAllTenants() {
    return await this.db.select().from(tenants);
  }

  async findTenantById(id: string) {
    const result = await this.db
      .select()
      .from(tenants)
      .where(eq(tenants.id, id))
      .limit(1);
    return result[0] || null;
  }

  async findTenantBySlug(slug: string) {
    const result = await this.db
      .select()
      .from(tenants)
      .where(eq(tenants.slug, slug))
      .limit(1);
    return result[0] || null;
  }

  async createTenant(
    data: typeof tenants.$inferInsert,
    tx: DbOrTx = this.db,
  ) {
    const result = await tx.insert(tenants).values(data).returning();
    return result[0];
  }

  async findBranches(parentId: string) {
    return await this.db
      .select()
      .from(tenants)
      .where(eq(tenants.parentTenantId, parentId))
      .orderBy(asc(tenants.name));
  }

  async findBranch(parentId: string, branchId: string) {
    const result = await this.db
      .select()
      .from(tenants)
      .where(and(eq(tenants.id, branchId), eq(tenants.parentTenantId, parentId)))
      .limit(1);
    return result[0] || null;
  }

  /** Copies the live (not soft-deleted) categories and menus of one tenant into another. */
  async copyCatalog(fromTenantId: string, toTenantId: string, tx: DbOrTx) {
    const sourceCategories = await tx
      .select()
      .from(categories)
      .where(eq(categories.tenantId, fromTenantId));
    if (sourceCategories.length === 0) return;

    const created = await tx
      .insert(categories)
      .values(sourceCategories.map((c) => ({ tenantId: toTenantId, name: c.name })))
      .returning({ id: categories.id });
    // INSERT ... RETURNING keeps the VALUES order, so index i maps old → new.
    const categoryMap = new Map(
      sourceCategories.map((c, i) => [c.id, created[i]!.id]),
    );

    const sourceMenus = await tx
      .select()
      .from(menus)
      .where(and(eq(menus.tenantId, fromTenantId), isNull(menus.deletedAt)));
    if (sourceMenus.length === 0) return;

    await tx.insert(menus).values(
      sourceMenus.map((m) => ({
        tenantId: toTenantId,
        categoryId: categoryMap.get(m.categoryId)!,
        name: m.name,
        description: m.description,
        price: m.price,
        imageUrl: m.imageUrl,
        isAvailable: m.isAvailable,
        isPopular: m.isPopular,
        badge: m.badge,
        sourceMenuId: m.id,
      })),
    );
  }

  async findUserBranchIds(userId: string) {
    const rows = await this.db
      .select({ tenantId: userBranchAccess.tenantId })
      .from(userBranchAccess)
      .where(eq(userBranchAccess.userId, userId));
    return rows.map((r) => r.tenantId);
  }

  async setUserBranches(userId: string, tenantIds: string[]) {
    await this.db.transaction(async (tx) => {
      await tx.delete(userBranchAccess).where(eq(userBranchAccess.userId, userId));
      if (tenantIds.length > 0) {
        await tx
          .insert(userBranchAccess)
          .values(tenantIds.map((tenantId) => ({ userId, tenantId })));
      }
    });
  }

  /** Per-tenant operating numbers for the master dashboard. Amounts in integer cents. */
  async branchSummary(tenantIds: string[]) {
    const [tenantRows, orderRows, revenueRows, tableRows, staffRows] = await Promise.all([
      this.db
        .select({ id: tenants.id, name: tenants.name, isOpen: tenants.isOpen, parentTenantId: tenants.parentTenantId })
        .from(tenants)
        .where(inArray(tenants.id, tenantIds)),
      this.db
        .select({
          tenantId: orders.tenantId,
          ordersToday: sql<number>`count(*) filter (where ${orders.createdAt} = current_date)::int`,
          activeOrders: sql<number>`count(*) filter (where ${orders.status} in ('NEW', 'PROCESSING'))::int`,
        })
        .from(orders)
        .where(inArray(orders.tenantId, tenantIds))
        .groupBy(orders.tenantId),
      this.db
        .select({
          tenantId: transactions.tenantId,
          revenueToday: sql<number>`coalesce(sum(${transactions.totalAmount}) filter (where ${transactions.createdAt} = current_date), 0)::int`,
          revenueMonth: sql<number>`coalesce(sum(${transactions.totalAmount}) filter (where ${transactions.createdAt} >= date_trunc('month', current_date)), 0)::int`,
        })
        .from(transactions)
        .where(inArray(transactions.tenantId, tenantIds))
        .groupBy(transactions.tenantId),
      this.db
        .select({
          tenantId: tables.tenantId,
          totalTables: sql<number>`count(*)::int`,
          occupiedTables: sql<number>`count(*) filter (where ${tables.status} = 'OCCUPIED')::int`,
        })
        .from(tables)
        .where(inArray(tables.tenantId, tenantIds))
        .groupBy(tables.tenantId),
      this.db
        .select({ tenantId: users.tenantId, staffCount: count() })
        .from(users)
        .where(and(inArray(users.tenantId, tenantIds), isNull(users.deletedAt)))
        .groupBy(users.tenantId),
    ]);

    const by = <T extends { tenantId: string | null }>(rows: T[]) =>
      new Map(rows.map((r) => [r.tenantId, r]));
    const o = by(orderRows), r = by(revenueRows), t = by(tableRows), u = by(staffRows);

    return tenantRows.map((tenant) => ({
      tenantId: tenant.id,
      name: tenant.name,
      isOpen: tenant.isOpen,
      isMain: tenant.parentTenantId === null,
      ordersToday: o.get(tenant.id)?.ordersToday ?? 0,
      activeOrders: o.get(tenant.id)?.activeOrders ?? 0,
      revenueToday: r.get(tenant.id)?.revenueToday ?? 0,
      revenueMonth: r.get(tenant.id)?.revenueMonth ?? 0,
      totalTables: t.get(tenant.id)?.totalTables ?? 0,
      occupiedTables: t.get(tenant.id)?.occupiedTables ?? 0,
      staffCount: u.get(tenant.id)?.staffCount ?? 0,
    }));
  }

  /**
   * One-shot copy of master menus into branches: updates the branch copy
   * (matched by sourceMenuId) or inserts it, creating the category by name when
   * missing. Availability stays branch-local on existing copies.
   */
  async pushMenus(masterId: string, menuIds: string[], branchIds: string[]) {
    return await this.db.transaction(async (tx) => {
      const source = await tx
        .select({ menu: menus, categoryName: categories.name })
        .from(menus)
        .innerJoin(categories, eq(categories.id, menus.categoryId))
        .where(
          and(
            inArray(menus.id, menuIds),
            eq(menus.tenantId, masterId),
            isNull(menus.deletedAt),
          ),
        );
      if (source.length !== menuIds.length) return null;

      let created = 0;
      let updated = 0;
      for (const branchId of branchIds) {
        const branchCategories = await tx
          .select({ id: categories.id, name: categories.name })
          .from(categories)
          .where(eq(categories.tenantId, branchId));
        const categoryIdByName = new Map(branchCategories.map((c) => [c.name, c.id]));

        const copies = await tx
          .select({ id: menus.id, sourceMenuId: menus.sourceMenuId })
          .from(menus)
          .where(
            and(
              eq(menus.tenantId, branchId),
              inArray(menus.sourceMenuId, menuIds),
              isNull(menus.deletedAt),
            ),
          );
        const copyIdBySource = new Map(copies.map((c) => [c.sourceMenuId, c.id]));

        for (const { menu, categoryName } of source) {
          let categoryId = categoryIdByName.get(categoryName);
          if (!categoryId) {
            const [category] = await tx
              .insert(categories)
              .values({ tenantId: branchId, name: categoryName })
              .returning({ id: categories.id });
            categoryId = category!.id;
            categoryIdByName.set(categoryName, categoryId);
          }

          const fields = {
            categoryId,
            name: menu.name,
            description: menu.description,
            price: menu.price,
            imageUrl: menu.imageUrl,
            isPopular: menu.isPopular,
            badge: menu.badge,
          };
          const copyId = copyIdBySource.get(menu.id);
          if (copyId) {
            await tx.update(menus).set(fields).where(eq(menus.id, copyId));
            updated++;
          } else {
            await tx.insert(menus).values({
              ...fields,
              tenantId: branchId,
              isAvailable: menu.isAvailable,
              sourceMenuId: menu.id,
            });
            created++;
          }
        }
      }
      return { created, updated };
    });
  }

  /** How many of `sourceMenuIds` have no live copy in `branchId` yet (pushMenu inserts that many). */
  async countMissingCopies(branchId: string, sourceMenuIds: string[]) {
    if (sourceMenuIds.length === 0) return 0;
    const [row] = await this.db
      .select({ n: count() })
      .from(menus)
      .where(
        and(
          eq(menus.tenantId, branchId),
          inArray(menus.sourceMenuId, sourceMenuIds),
          isNull(menus.deletedAt),
        ),
      );
    return sourceMenuIds.length - (row?.n ?? 0);
  }

  async updateTenant(
    id: string,
    data: {
      name?: string;
      slug?: string;
      tagline?: string | null;
      isOpen?: boolean;
      menuTheme?: MenuTheme | null;
      address?: string | null;
      businessType?: string | null;
      country?: string | null;
      province?: string | null;
      city?: string | null;
      phone?: string | null;
      openingHours?: OpeningHours | null;
      taxBps?: number | null;
      serviceBps?: number | null;
    },
  ) {
    const result = await this.db
      .update(tenants)
      .set(data)
      .where(eq(tenants.id, id))
      .returning();
    return result[0] || null;
  }

  /** Deactivated outlets keep everything; reactivating clears the date. */
  async setStatus(id: string, status: "active" | "deactivated") {
    const [row] = await this.db
      .update(tenants)
      .set({ status, deactivatedAt: status === "deactivated" ? new Date() : null })
      .where(eq(tenants.id, id))
      .returning();
    return row ?? null;
  }

  /** Work still in progress at an outlet: live table sessions and unfinished orders. */
  async countOpenWork(tenantId: string) {
    const [[sessions], [active]] = await Promise.all([
      this.db
        .select({ n: count() })
        .from(tableSessions)
        .where(and(eq(tableSessions.tenantId, tenantId), inArray(tableSessions.status, ["open", "billing"]))),
      this.db
        .select({ n: count() })
        .from(orders)
        .where(and(eq(orders.tenantId, tenantId), inArray(orders.status, ["NEW", "PROCESSING"]))),
    ]);
    return { openSessions: sessions?.n ?? 0, activeOrders: active?.n ?? 0 };
  }

  /** The rates new orders at this outlet get: its own, else the main outlet's, else the default. */
  async findRates(tenantId: string): Promise<Rates> {
    const [row] = await this.db
      .select(outletRates(tenantId))
      .from(tenants)
      .where(eq(tenants.id, tenantId))
      .limit(1);
    return row ?? { taxBps: 1000, serviceBps: 500 };
  }

  /** The branch's menu next to the main outlet's: how many items are copies, and how many main items it lacks. */
  async menuSync(branchId: string, masterId: string) {
    const live = (tenantId: string) => and(eq(menus.tenantId, tenantId), isNull(menus.deletedAt));
    const [[branch], [main], [missing]] = await Promise.all([
      this.db
        .select({ total: count(), fromMain: sql<number>`count(${menus.sourceMenuId})::int` })
        .from(menus)
        .where(live(branchId)),
      this.db.select({ total: count() }).from(menus).where(live(masterId)),
      this.db
        .select({ n: count() })
        .from(menus)
        .where(
          and(
            live(masterId),
            sql`not exists (select 1 from ${menus} c where c.tenant_id = ${branchId} and c.source_menu_id = ${menus.id} and c.deleted_at is null)`,
          ),
        ),
    ]);
    return {
      branchItems: branch?.total ?? 0,
      fromMain: branch?.fromMain ?? 0,
      mainItems: main?.total ?? 0,
      missingFromMain: missing?.n ?? 0,
    };
  }

  async deleteTenant(id: string) {
    const result = await this.db
      .delete(tenants)
      .where(eq(tenants.id, id))
      .returning();
    return result[0] || null;
  }

  /**
   * Deletes a branch together with what branch creation set up (roles, copied
   * catalog). Any real data (users, tables, orders, …) still references those
   * rows, so the FK error rolls the whole thing back and surfaces as a 409.
   */
  async deleteBranch(id: string) {
    return await this.db.transaction(async (tx) => {
      const branchRoles = tx
        .select({ id: roles.id })
        .from(roles)
        .where(eq(roles.tenantId, id));
      await tx
        .delete(rolePermissions)
        .where(inArray(rolePermissions.roleId, branchRoles));
      await tx.delete(roles).where(eq(roles.tenantId, id));
      await tx.delete(menus).where(eq(menus.tenantId, id));
      await tx.delete(categories).where(eq(categories.tenantId, id));
      const result = await tx
        .delete(tenants)
        .where(eq(tenants.id, id))
        .returning();
      return result[0] || null;
    });
  }
}
