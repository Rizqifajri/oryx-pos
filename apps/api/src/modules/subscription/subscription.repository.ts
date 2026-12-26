import { Inject, Injectable } from "@nestjs/common";
import type { Db, DbOrTx } from "@dio-sys-be/db";
import {
  menus,
  plans,
  subscriptionInvoices,
  subscriptionRequests,
  subscriptions,
  tables,
  tenants,
  users,
} from "@dio-sys-be/db/schema";
import { and, asc, count, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { DRIZZLE } from "../../database/database.module";

@Injectable()
export class SubscriptionRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  // ─── Plans ──────────────────────────────────────────────────────────────

  async findPlans(publicOnly = false) {
    return this.db
      .select()
      .from(plans)
      .where(publicOnly ? eq(plans.isPublic, true) : undefined)
      .orderBy(asc(plans.sortOrder), asc(plans.name));
  }

  async findPlanById(id: string) {
    const [row] = await this.db.select().from(plans).where(eq(plans.id, id)).limit(1);
    return row ?? null;
  }

  async findPlanByCode(code: string, tx: DbOrTx = this.db) {
    const [row] = await tx.select().from(plans).where(eq(plans.code, code)).limit(1);
    return row ?? null;
  }

  async createPlan(data: typeof plans.$inferInsert) {
    const [row] = await this.db.insert(plans).values(data).returning();
    return row!;
  }

  async updatePlan(id: string, data: Partial<typeof plans.$inferInsert>) {
    const [row] = await this.db
      .update(plans)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(plans.id, id))
      .returning();
    return row ?? null;
  }

  // ─── Subscriptions ──────────────────────────────────────────────────────

  /** The master tenant of a tenant (itself when it has no parent). */
  async findMasterTenant(tenantId: string) {
    const [row] = await this.db
      .select({ id: tenants.id, parentTenantId: tenants.parentTenantId })
      .from(tenants)
      .where(eq(tenants.id, tenantId))
      .limit(1);
    if (!row) return null;
    if (!row.parentTenantId) return row.id;
    return row.parentTenantId;
  }

  async findSubscriptionWithPlan(masterTenantId: string) {
    const [row] = await this.db
      .select({ subscription: subscriptions, plan: plans })
      .from(subscriptions)
      .innerJoin(plans, eq(subscriptions.planId, plans.id))
      .where(eq(subscriptions.tenantId, masterTenantId))
      .limit(1);
    return row ?? null;
  }

  async createSubscription(data: typeof subscriptions.$inferInsert, tx: DbOrTx = this.db) {
    const [row] = await tx.insert(subscriptions).values(data).returning();
    return row!;
  }

  async updateSubscription(
    tenantId: string,
    data: Partial<typeof subscriptions.$inferInsert>,
    tx: DbOrTx = this.db,
  ) {
    const [row] = await tx
      .update(subscriptions)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(subscriptions.tenantId, tenantId))
      .returning();
    return row ?? null;
  }

  /** Every master tenant with its subscription (if any) and open request count. */
  async listSubscriptions() {
    const openRequests = this.db
      .select({ tenantId: subscriptionRequests.tenantId, n: count().as("n") })
      .from(subscriptionRequests)
      .where(inArray(subscriptionRequests.status, ["new", "contacted", "invoiced"]))
      .groupBy(subscriptionRequests.tenantId)
      .as("open_requests");

    return this.db
      .select({
        tenant: { id: tenants.id, name: tenants.name, slug: tenants.slug, city: tenants.city },
        subscription: subscriptions,
        plan: { id: plans.id, code: plans.code, name: plans.name },
        openRequests: sql<number>`coalesce(${openRequests.n}, 0)`.mapWith(Number),
      })
      .from(tenants)
      .leftJoin(subscriptions, eq(subscriptions.tenantId, tenants.id))
      .leftJoin(plans, eq(subscriptions.planId, plans.id))
      .leftJoin(openRequests, eq(openRequests.tenantId, tenants.id))
      .where(isNull(tenants.parentTenantId))
      .orderBy(asc(tenants.name));
  }

  // ─── Usage (for limits) ─────────────────────────────────────────────────

  /** Active branches only: a deactivated branch frees its place on the plan. */
  async countBranches(masterTenantId: string) {
    const [row] = await this.db
      .select({ n: count() })
      .from(tenants)
      .where(and(eq(tenants.parentTenantId, masterTenantId), eq(tenants.status, "active")));
    return row?.n ?? 0;
  }

  /** Users of the master tenant and all of its branches. */
  async countAccountUsers(masterTenantId: string) {
    const [row] = await this.db
      .select({ n: count() })
      .from(users)
      .innerJoin(tenants, eq(users.tenantId, tenants.id))
      .where(and(or(eq(tenants.id, masterTenantId), eq(tenants.parentTenantId, masterTenantId)), isNull(users.deletedAt)));
    return row?.n ?? 0;
  }

  async countTables(tenantId: string) {
    const [row] = await this.db.select({ n: count() }).from(tables).where(eq(tables.tenantId, tenantId));
    return row?.n ?? 0;
  }

  async countMenus(tenantId: string) {
    const [row] = await this.db
      .select({ n: count() })
      .from(menus)
      .where(and(eq(menus.tenantId, tenantId), isNull(menus.deletedAt)));
    return row?.n ?? 0;
  }

  // ─── Requests ───────────────────────────────────────────────────────────

  async createRequest(data: typeof subscriptionRequests.$inferInsert, tx: DbOrTx = this.db) {
    const [row] = await tx.insert(subscriptionRequests).values(data).returning();
    return row!;
  }

  async findRequests(filter: { id?: string; tenantId?: string; status?: string }) {
    return this.db
      .select({
        request: subscriptionRequests,
        tenant: { id: tenants.id, name: tenants.name, slug: tenants.slug },
        plan: { id: plans.id, code: plans.code, name: plans.name },
      })
      .from(subscriptionRequests)
      .innerJoin(tenants, eq(subscriptionRequests.tenantId, tenants.id))
      .innerJoin(plans, eq(subscriptionRequests.planId, plans.id))
      .where(
        and(
          filter.id ? eq(subscriptionRequests.id, filter.id) : undefined,
          filter.tenantId ? eq(subscriptionRequests.tenantId, filter.tenantId) : undefined,
          filter.status ? eq(subscriptionRequests.status, filter.status as "new") : undefined,
        ),
      )
      .orderBy(desc(subscriptionRequests.createdAt));
  }

  async updateRequest(id: string, data: Partial<typeof subscriptionRequests.$inferInsert>) {
    const [row] = await this.db
      .update(subscriptionRequests)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(subscriptionRequests.id, id))
      .returning();
    return row ?? null;
  }

  // ─── Invoices ───────────────────────────────────────────────────────────

  async findInvoices(tenantId: string) {
    return this.db
      .select()
      .from(subscriptionInvoices)
      .where(eq(subscriptionInvoices.tenantId, tenantId))
      .orderBy(desc(subscriptionInvoices.createdAt));
  }

  async findInvoiceById(id: string) {
    const [row] = await this.db
      .select()
      .from(subscriptionInvoices)
      .where(eq(subscriptionInvoices.id, id))
      .limit(1);
    return row ?? null;
  }

  async findInvoiceByNumber(invoiceNumber: string) {
    const [row] = await this.db
      .select({ id: subscriptionInvoices.id })
      .from(subscriptionInvoices)
      .where(eq(subscriptionInvoices.invoiceNumber, invoiceNumber))
      .limit(1);
    return row ?? null;
  }

  async createInvoice(data: typeof subscriptionInvoices.$inferInsert) {
    const [row] = await this.db.insert(subscriptionInvoices).values(data).returning();
    return row!;
  }

  async updateInvoice(
    id: string,
    data: Partial<typeof subscriptionInvoices.$inferInsert>,
    tx: DbOrTx = this.db,
  ) {
    const [row] = await tx
      .update(subscriptionInvoices)
      .set(data)
      .where(eq(subscriptionInvoices.id, id))
      .returning();
    return row ?? null;
  }

  /** The owner contact used for emails: the tenant's earliest user. */
  async findTenantOwner(tenantId: string) {
    const [row] = await this.db
      .select({ name: users.name, email: users.email, phone: users.phone })
      .from(users)
      .where(and(eq(users.tenantId, tenantId), isNull(users.deletedAt)))
      .orderBy(asc(users.createdAt))
      .limit(1);
    return row ?? null;
  }

  async findUserContact(userId: string) {
    const [row] = await this.db
      .select({ name: users.name, email: users.email, phone: users.phone })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return row ?? null;
  }

  async findTenant(tenantId: string) {
    const [row] = await this.db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
    return row ?? null;
  }

  transaction<T>(fn: (tx: DbOrTx) => Promise<T>) {
    return this.db.transaction(fn);
  }
}
