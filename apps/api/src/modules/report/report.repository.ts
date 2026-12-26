import { Inject, Injectable } from "@nestjs/common";
import type { Db } from "@dio-sys-be/db";
import {
  attendanceSessions,
  categories,
  feedbacks,
  menus,
  orders,
  plans,
  subscriptionInvoices,
  subscriptionRequests,
  subscriptions,
  tables,
  tenants,
  transactions,
  users,
} from "@dio-sys-be/db/schema";
import { and, count, desc, eq, gte, inArray, isNotNull, isNull, lte, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { InvoiceReportQuery, OrderReportQuery, TransactionReportQuery } from "./report.schema";
import { DRIZZLE } from "../../database/database.module";

// A branch rolls up into its master tenant: one row per customer account.
const account = sql<string>`coalesce(${tenants.parentTenantId}, ${tenants.id})`;
// Sums of cents overflow int4, so they come back as bigint text.
const sumCents = (col: { getSQL(): unknown } & object) =>
  sql<number>`coalesce(sum(${col}), 0)::bigint`.mapWith(Number);
const parent = alias(tenants, "parent");
const accountName = sql<string>`coalesce(${parent.name}, ${tenants.name})`;

type Outlet = { tenantId?: string; branchId?: string };
// Callers join `tenants` as the outlet the row belongs to.
const outletWhere = (f: Outlet) =>
  and(
    f.tenantId ? sql`${account} = ${f.tenantId}` : undefined,
    f.branchId ? eq(tenants.id, f.branchId) : undefined,
  );
type Page = { page: number; limit: number };
const offsetOf = (p: Page) => (p.page - 1) * p.limit;

/**
 * Platform-wide totals for GLOBAL admins. Every query aggregates; no tenant
 * row-level data (orders, customers, menus, staff) leaves this repository.
 * Date ranges use the created_at and (tenant_id, created_at) indexes from migration 0019.
 */
@Injectable()
export class ReportRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  accounts() {
    return this.db
      .select({
        id: tenants.id,
        name: tenants.name,
        slug: tenants.slug,
        city: tenants.city,
        createdAt: tenants.createdAt,
        planId: plans.id,
        planName: plans.name,
        status: subscriptions.status,
        billingCycle: subscriptions.billingCycle,
        priceMonthly: plans.priceMonthly,
        priceYearly: plans.priceYearly,
        trialEndsAt: subscriptions.trialEndsAt,
        currentPeriodEnd: subscriptions.currentPeriodEnd,
      })
      .from(tenants)
      .leftJoin(subscriptions, eq(subscriptions.tenantId, tenants.id))
      .leftJoin(plans, eq(plans.id, subscriptions.planId))
      .where(isNull(tenants.parentTenantId));
  }

  branchCounts() {
    return this.db
      .select({ accountId: sql<string>`${tenants.parentTenantId}`, n: count() })
      .from(tenants)
      .where(isNotNull(tenants.parentTenantId))
      .groupBy(tenants.parentTenantId);
  }

  staffCounts() {
    return this.db
      .select({ accountId: account, n: count() })
      .from(users)
      .innerJoin(tenants, eq(tenants.id, users.tenantId))
      .where(isNull(users.deletedAt))
      .groupBy(account);
  }

  orderStats(from: string) {
    return this.db
      .select({
        accountId: account,
        orders: sql<number>`(count(*) filter (where ${orders.createdAt} >= ${from} and ${orders.status} <> 'CANCELED'))::int`,
        lastOrderAt: sql<string | null>`max(${orders.createdAt})::text`,
      })
      .from(orders)
      .innerJoin(tenants, eq(tenants.id, orders.tenantId))
      .groupBy(account);
  }

  gmvByAccount(from: string) {
    return this.db
      .select({ accountId: account, gmv: sumCents(transactions.totalAmount) })
      .from(transactions)
      .innerJoin(tenants, eq(tenants.id, transactions.tenantId))
      .where(gte(transactions.createdAt, from))
      .groupBy(account);
  }

  ordersPerDay(from: string) {
    return this.db
      .select({ date: sql<string>`${orders.createdAt}::text`, n: count() })
      .from(orders)
      .where(and(gte(orders.createdAt, from), ne(orders.status, "CANCELED")))
      .groupBy(orders.createdAt);
  }

  gmvPerDay(from: string) {
    return this.db
      .select({ date: sql<string>`${transactions.createdAt}::text`, gmv: sumCents(transactions.totalAmount) })
      .from(transactions)
      .where(gte(transactions.createdAt, from))
      .groupBy(transactions.createdAt);
  }

  signupsPerDay(from: string) {
    return this.db
      .select({ date: sql<string>`${tenants.createdAt}::text`, n: count() })
      .from(tenants)
      .where(and(isNull(tenants.parentTenantId), gte(tenants.createdAt, from)))
      .groupBy(tenants.createdAt);
  }

  /** Invoice amounts are whole rupiah. */
  async invoiceTotals(from: string) {
    const [row] = await this.db
      .select({
        outstandingCount: sql<number>`(count(*) filter (where ${subscriptionInvoices.status} = 'sent'))::int`,
        outstandingAmount: sql<number>`coalesce(sum(${subscriptionInvoices.amount}) filter (where ${subscriptionInvoices.status} = 'sent'), 0)::bigint`.mapWith(Number),
        paidAmount: sql<number>`coalesce(sum(${subscriptionInvoices.amount}) filter (where ${subscriptionInvoices.status} = 'paid' and ${subscriptionInvoices.paidAt} >= ${from}::date), 0)::bigint`.mapWith(Number),
      })
      .from(subscriptionInvoices);
    return row!;
  }

  async pendingRequestCount() {
    const [row] = await this.db
      .select({ n: count() })
      .from(subscriptionRequests)
      .where(eq(subscriptionRequests.status, "new"));
    return row!.n;
  }

  // ─── Transactions ───────────────────────────────────────────────────────

  private txWhere(f: Omit<TransactionReportQuery, "page" | "limit">) {
    return and(
      gte(transactions.createdAt, f.from),
      lte(transactions.createdAt, f.to),
      outletWhere(f),
      f.method ? eq(transactions.paymentMethod, f.method) : undefined,
    );
  }

  async transactionSummary(f: TransactionReportQuery) {
    const where = this.txWhere(f);
    const [[totals], byMethod, trend, methods] = await Promise.all([
      this.db
        .select({
          count: count(),
          subtotal: sumCents(transactions.subtotal),
          tax: sumCents(transactions.taxAmount),
          service: sumCents(transactions.serviceAmount),
          total: sumCents(transactions.totalAmount),
        })
        .from(transactions)
        .innerJoin(tenants, eq(tenants.id, transactions.tenantId))
        .where(where),
      this.db
        .select({ key: transactions.paymentMethod, count: count(), total: sumCents(transactions.totalAmount) })
        .from(transactions)
        .innerJoin(tenants, eq(tenants.id, transactions.tenantId))
        .where(where)
        .groupBy(transactions.paymentMethod),
      this.db
        .select({ date: sql<string>`${transactions.createdAt}::text`, count: count(), total: sumCents(transactions.totalAmount) })
        .from(transactions)
        .innerJoin(tenants, eq(tenants.id, transactions.tenantId))
        .where(where)
        .groupBy(transactions.createdAt),
      this.db.selectDistinct({ method: transactions.paymentMethod }).from(transactions),
    ]);
    return { totals: totals!, byMethod, trend, methods: methods.map((m) => m.method).sort() };
  }

  /** One row per transaction. No customer or ordered items. */
  transactionRows(f: TransactionReportQuery) {
    return this.db
      .select({
        id: transactions.id,
        date: sql<string>`${transactions.createdAt}::text`,
        restaurant: accountName,
        outlet: tenants.name,
        isBranch: sql<boolean>`${tenants.parentTenantId} is not null`,
        paymentMethod: transactions.paymentMethod,
        orderId: transactions.orderId,
        orderStatus: orders.status,
        subtotal: transactions.subtotal,
        tax: transactions.taxAmount,
        service: transactions.serviceAmount,
        total: transactions.totalAmount,
      })
      .from(transactions)
      .innerJoin(tenants, eq(tenants.id, transactions.tenantId))
      .leftJoin(parent, eq(parent.id, tenants.parentTenantId))
      .leftJoin(orders, eq(orders.id, transactions.orderId))
      .where(this.txWhere(f))
      .orderBy(desc(transactions.createdAt), desc(transactions.id))
      .limit(f.limit)
      .offset(offsetOf(f));
  }

  // ─── Orders ─────────────────────────────────────────────────────────────

  private orderWhere(f: Omit<OrderReportQuery, "page" | "limit">) {
    return and(
      gte(orders.createdAt, f.from),
      lte(orders.createdAt, f.to),
      outletWhere(f),
      f.status ? eq(orders.status, f.status) : undefined,
      f.source === "qr" ? isNotNull(orders.sessionId) : f.source === "pos" ? isNull(orders.sessionId) : undefined,
    );
  }

  async orderSummary(f: OrderReportQuery) {
    const where = this.orderWhere(f);
    const notCanceled = sql`${orders.status} <> 'CANCELED'`;
    const [[totals], byStatus, bySource, trend] = await Promise.all([
      this.db
        .select({
          count: count(),
          // Sales exclude cancelled orders; the count includes every order matched.
          total: sql<number>`coalesce(sum(${orders.totalPrice}) filter (where ${notCanceled}), 0)::bigint`.mapWith(Number),
        })
        .from(orders)
        .innerJoin(tenants, eq(tenants.id, orders.tenantId))
        .where(where),
      this.db
        .select({ key: sql<string>`${orders.status}::text`, count: count(), total: sumCents(orders.totalPrice) })
        .from(orders)
        .innerJoin(tenants, eq(tenants.id, orders.tenantId))
        .where(where)
        .groupBy(orders.status),
      this.db
        .select({
          key: sql<string>`case when ${orders.sessionId} is null then 'pos' else 'qr' end`,
          count: count(),
          total: sumCents(orders.totalPrice),
        })
        .from(orders)
        .innerJoin(tenants, eq(tenants.id, orders.tenantId))
        .where(where)
        .groupBy(sql`1`),
      this.db
        .select({
          date: sql<string>`${orders.createdAt}::text`,
          count: count(),
          total: sql<number>`coalesce(sum(${orders.totalPrice}) filter (where ${notCanceled}), 0)::bigint`.mapWith(Number),
        })
        .from(orders)
        .innerJoin(tenants, eq(tenants.id, orders.tenantId))
        .where(where)
        .groupBy(orders.createdAt),
    ]);
    return { totals: totals!, byStatus, bySource, trend };
  }

  /** One row per order. No customer, note or items. */
  orderRows(f: OrderReportQuery) {
    return this.db
      .select({
        id: orders.id,
        date: sql<string>`${orders.createdAt}::text`,
        restaurant: accountName,
        outlet: tenants.name,
        isBranch: sql<boolean>`${tenants.parentTenantId} is not null`,
        table: tables.name,
        source: sql<"qr" | "pos">`case when ${orders.sessionId} is null then 'pos' else 'qr' end`,
        status: orders.status,
        paymentMethod: orders.paymentMethod,
        total: orders.totalPrice,
      })
      .from(orders)
      .innerJoin(tenants, eq(tenants.id, orders.tenantId))
      .leftJoin(parent, eq(parent.id, tenants.parentTenantId))
      .leftJoin(tables, eq(tables.id, orders.tableId))
      .where(this.orderWhere(f))
      .orderBy(desc(orders.createdAt), desc(orders.id))
      .limit(f.limit)
      .offset(offsetOf(f));
  }

  // ─── Invoices ───────────────────────────────────────────────────────────

  private invoiceWhere(f: InvoiceReportQuery) {
    return and(
      gte(subscriptionInvoices.createdAt, sql`${f.from}::date`),
      sql`${subscriptionInvoices.createdAt} < ${f.to}::date + 1`,
      f.tenantId ? eq(subscriptionInvoices.tenantId, f.tenantId) : undefined,
      f.status ? eq(subscriptionInvoices.status, f.status) : undefined,
    );
  }

  /** Amounts are whole rupiah here. */
  async invoiceReport(f: InvoiceReportQuery) {
    const where = this.invoiceWhere(f);
    const [byStatus, rows] = await Promise.all([
      this.db
        .select({ key: subscriptionInvoices.status, count: count(), total: sumCents(subscriptionInvoices.amount) })
        .from(subscriptionInvoices)
        .where(where)
        .groupBy(subscriptionInvoices.status),
      this.db
        .select({
          id: subscriptionInvoices.id,
          invoiceNumber: subscriptionInvoices.invoiceNumber,
          tenantId: subscriptionInvoices.tenantId,
          restaurant: tenants.name,
          amount: subscriptionInvoices.amount,
          periodStart: subscriptionInvoices.periodStart,
          periodEnd: subscriptionInvoices.periodEnd,
          status: subscriptionInvoices.status,
          sentAt: subscriptionInvoices.sentAt,
          paidAt: subscriptionInvoices.paidAt,
          createdAt: subscriptionInvoices.createdAt,
        })
        .from(subscriptionInvoices)
        .innerJoin(tenants, eq(tenants.id, subscriptionInvoices.tenantId))
        .where(where)
        .orderBy(desc(subscriptionInvoices.createdAt))
        .limit(f.limit)
        .offset(offsetOf(f)),
    ]);
    return { byStatus, rows };
  }

  requestsByStatus() {
    return this.db
      .select({ key: subscriptionRequests.status, count: count() })
      .from(subscriptionRequests)
      .groupBy(subscriptionRequests.status);
  }

  // ─── Outlets (main restaurants and branches) ───────────────────────────

  /** Every outlet with its account's subscription. */
  outlets(ids?: string[]) {
    return this.db
      .select({
        id: tenants.id,
        name: tenants.name,
        slug: tenants.slug,
        parentTenantId: tenants.parentTenantId,
        parentName: parent.name,
        isOpen: tenants.isOpen,
        city: tenants.city,
        province: tenants.province,
        country: tenants.country,
        address: tenants.address,
        businessType: tenants.businessType,
        createdAt: tenants.createdAt,
        planId: plans.id,
        planName: plans.name,
        status: subscriptions.status,
      })
      .from(tenants)
      .leftJoin(parent, eq(parent.id, tenants.parentTenantId))
      .leftJoin(subscriptions, sql`${subscriptions.tenantId} = ${account}`)
      .leftJoin(plans, eq(plans.id, subscriptions.planId))
      .where(ids ? inArray(tenants.id, ids) : undefined);
  }

  /** Per-outlet counts: current catalog/staff size, plus activity between from and to. */
  async outletStats(from: string, to: string, ids?: string[]) {
    const scope = <T extends { getSQL(): unknown }>(col: T) => (ids ? inArray(col as never, ids) : undefined);
    const [staff, tableRows, menuRows, categoryRows, orderRows, gmvRows, attendanceRows, feedbackRows] = await Promise.all([
      this.db.select({ id: sql<string>`${users.tenantId}`, n: count() }).from(users).where(and(isNotNull(users.tenantId), isNull(users.deletedAt), scope(users.tenantId))).groupBy(users.tenantId),
      this.db.select({ id: tables.tenantId, n: count() }).from(tables).where(scope(tables.tenantId)).groupBy(tables.tenantId),
      this.db
        .select({ id: menus.tenantId, n: count(), available: sql<number>`(count(*) filter (where ${menus.isAvailable}))::int` })
        .from(menus)
        .where(scope(menus.tenantId))
        .groupBy(menus.tenantId),
      this.db.select({ id: categories.tenantId, n: count() }).from(categories).where(scope(categories.tenantId)).groupBy(categories.tenantId),
      this.db
        .select({
          id: orders.tenantId,
          n: sql<number>`(count(*) filter (where ${orders.createdAt} between ${from} and ${to} and ${orders.status} <> 'CANCELED'))::int`,
          last: sql<string | null>`max(${orders.createdAt})::text`,
        })
        .from(orders)
        .where(scope(orders.tenantId))
        .groupBy(orders.tenantId),
      this.db
        .select({ id: transactions.tenantId, gmv: sumCents(transactions.totalAmount) })
        .from(transactions)
        .where(and(gte(transactions.createdAt, from), lte(transactions.createdAt, to), scope(transactions.tenantId)))
        .groupBy(transactions.tenantId),
      this.db
        .select({
          id: attendanceSessions.tenantId,
          n: count(),
          workMinutes: sql<number>`coalesce(sum(${attendanceSessions.workMinutes}), 0)::int`,
          late: sql<number>`(count(*) filter (where ${attendanceSessions.lateMinutes} > 0))::int`,
        })
        .from(attendanceSessions)
        .where(and(gte(attendanceSessions.workDate, from), lte(attendanceSessions.workDate, to), scope(attendanceSessions.tenantId)))
        .groupBy(attendanceSessions.tenantId),
      this.db
        .select({ id: feedbacks.tenantId, n: count(), avg: sql<number | null>`round(avg(${feedbacks.overallRating}), 2)::float8` })
        .from(feedbacks)
        .where(and(gte(feedbacks.createdAt, sql`${from}::date`), sql`${feedbacks.createdAt} < ${to}::date + 1`, scope(feedbacks.tenantId)))
        .groupBy(feedbacks.tenantId),
    ]);
    const by = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]));
    return {
      staff: by(staff),
      tables: by(tableRows),
      menus: by(menuRows),
      categories: by(categoryRows),
      orders: by(orderRows),
      gmv: by(gmvRows),
      attendance: by(attendanceRows),
      feedback: by(feedbackRows),
    };
  }

  async branchIdsOf(accountId: string) {
    const rows = await this.db
      .select({ id: tenants.id })
      .from(tenants)
      .where(sql`${account} = ${accountId}`);
    return rows.map((r) => r.id);
  }
}
