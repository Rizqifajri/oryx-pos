import { Injectable } from "@nestjs/common";
import { AppError } from "../../common/errors/app-error";
import { attentionFor, type CsvColumn, fillDays, isoDaysAgo, mrrCents, rupiah, toCsv } from "./report.lib";
import { ReportRepository } from "./report.repository";
import type {
  InvoiceReportQuery,
  OrderReportQuery,
  SubscriptionReportQuery,
  TenantReportQuery,
  TransactionReportQuery,
  UsageReportQuery,
} from "./report.schema";

/** Rows per CSV download. shortcut: built in memory, stream it if exports need more. */
export const EXPORT_LIMIT = 10_000;

const countBy = (rows: { accountId: string; n: number }[]) =>
  new Map(rows.map((r) => [r.accountId, r.n]));

const sum = <T>(rows: T[], pick: (r: T) => number) => rows.reduce((s, r) => s + pick(r), 0);

/** One page of rows already filtered in memory; totals are computed over all of them by the caller. */
const pageOf = <T>(rows: T[], q: { page: number; limit: number }) => ({
  rows: rows.slice((q.page - 1) * q.limit, q.page * q.limit),
  page: q.page,
  limit: q.limit,
  total: rows.length,
});

const includes = (haystack: string | null | undefined, needle?: string) =>
  !needle || (haystack ?? "").toLowerCase().includes(needle.toLowerCase());

export type CsvFile = { filename: string; csv: string; truncated: boolean };

/**
 * GLOBAL reports. All money leaves here in cents, like transactions (plan and
 * invoice prices are whole rupiah in the DB and are converted). Row-level
 * reports carry no customer data, notes or ordered items.
 */
@Injectable()
export class ReportService {
  constructor(private readonly repo: ReportRepository) {}

  // ─── Overview ───────────────────────────────────────────────────────────

  /** One row per customer account (main restaurant + its branches). */
  private async accountRows(from: string, now: Date) {
    const [accounts, branches, staff, orderStats, gmv] = await Promise.all([
      this.repo.accounts(),
      this.repo.branchCounts(),
      this.repo.staffCounts(),
      this.repo.orderStats(from),
      this.repo.gmvByAccount(from),
    ]);
    const branchesBy = countBy(branches);
    const staffBy = countBy(staff);
    const ordersBy = new Map(orderStats.map((r) => [r.accountId, r]));
    const gmvBy = new Map(gmv.map((r) => [r.accountId, r.gmv]));

    return accounts
      .map((a) => {
        const subscription = a.status
          ? { status: a.status, trialEndsAt: a.trialEndsAt, currentPeriodEnd: a.currentPeriodEnd }
          : null;
        const lastOrderAt = ordersBy.get(a.id)?.lastOrderAt ?? null;
        return {
          id: a.id,
          name: a.name,
          slug: a.slug,
          city: a.city,
          createdAt: a.createdAt,
          planId: a.planId,
          plan: a.planName,
          status: a.status,
          billingCycle: a.billingCycle,
          endsAt: subscription ? (a.status === "trial" ? a.trialEndsAt : a.currentPeriodEnd) : null,
          branches: branchesBy.get(a.id) ?? 0,
          staff: staffBy.get(a.id) ?? 0,
          orders: ordersBy.get(a.id)?.orders ?? 0,
          gmv: gmvBy.get(a.id) ?? 0,
          mrr:
            a.status && a.billingCycle
              ? mrrCents({ status: a.status, billingCycle: a.billingCycle, priceMonthly: a.priceMonthly ?? 0, priceYearly: a.priceYearly ?? 0 })
              : 0,
          lastOrderAt,
          attention: attentionFor({ subscription, lastOrderAt, createdAt: a.createdAt }, now),
        };
      })
      .sort((a, b) => b.gmv - a.gmv || a.name.localeCompare(b.name));
  }

  /** Platform dashboard for the last `days` days. */
  async overview(days: number) {
    const now = new Date();
    const to = isoDaysAgo(now, 0);
    const from = isoDaysAgo(now, days - 1);

    const [tenants, branches, ordersPerDay, gmvPerDay, signupsPerDay, invoices, pendingRequests] = await Promise.all([
      this.accountRows(from, now),
      this.repo.branchCounts(),
      this.repo.ordersPerDay(from),
      this.repo.gmvPerDay(from),
      this.repo.signupsPerDay(from),
      this.repo.invoiceTotals(from),
      this.repo.pendingRequestCount(),
    ]);

    const statusCounts: Record<string, number> = {};
    for (const t of tenants) statusCounts[t.status ?? "none"] = (statusCounts[t.status ?? "none"] ?? 0) + 1;

    const ordersOn = new Map(ordersPerDay.map((r) => [r.date, r.n]));
    const gmvOn = new Map(gmvPerDay.map((r) => [r.date, r.gmv]));
    const signupsOn = new Map(signupsPerDay.map((r) => [r.date, r.n]));
    const trend = fillDays(from, to, [], (date) => ({
      date,
      orders: ordersOn.get(date) ?? 0,
      gmv: gmvOn.get(date) ?? 0,
      signups: signupsOn.get(date) ?? 0,
    }));

    return {
      period: { days, from, to },
      totals: {
        tenants: tenants.length,
        branches: sum(branches, (r) => r.n),
        newTenants: sum(trend, (d) => d.signups),
        activeTenants: tenants.filter((t) => t.orders > 0).length,
        mrr: sum(tenants, (t) => t.mrr),
        gmv: sum(trend, (d) => d.gmv),
        orders: sum(trend, (d) => d.orders),
        outstandingInvoices: { count: invoices.outstandingCount, amount: invoices.outstandingAmount * 100 },
        paidInvoices: invoices.paidAmount * 100,
        pendingRequests,
        needsAttention: tenants.filter((t) => t.attention.length > 0).length,
      },
      subscriptionsByStatus: statusCounts,
      trend,
      tenants,
    };
  }

  // ─── Transactions ───────────────────────────────────────────────────────

  async transactions(q: TransactionReportQuery) {
    const [summary, rows] = await Promise.all([this.repo.transactionSummary(q), this.repo.transactionRows(q)]);
    const byDay = new Map(summary.trend.map((r) => [r.date, r]));
    return {
      period: { from: q.from, to: q.to },
      totals: summary.totals,
      byMethod: summary.byMethod.sort((a, b) => b.total - a.total),
      methods: summary.methods,
      trend: fillDays(q.from, q.to, [], (date) => ({ date, count: byDay.get(date)?.count ?? 0, total: byDay.get(date)?.total ?? 0 })),
      rows,
      page: q.page,
      limit: q.limit,
      total: summary.totals.count,
    };
  }

  async transactionsCsv(q: TransactionReportQuery): Promise<CsvFile> {
    const rows = await this.repo.transactionRows({ ...q, page: 1, limit: EXPORT_LIMIT + 1 });
    type Row = (typeof rows)[number];
    const columns: CsvColumn<Row>[] = [
      ["Date", (r) => r.date],
      ["Restaurant", (r) => r.restaurant],
      ["Outlet", (r) => r.outlet],
      ["Payment method", (r) => r.paymentMethod],
      ["Order status", (r) => r.orderStatus],
      ["Subtotal (Rp)", (r) => rupiah(r.subtotal)],
      ["Tax (Rp)", (r) => rupiah(r.tax)],
      ["Service (Rp)", (r) => rupiah(r.service)],
      ["Total (Rp)", (r) => rupiah(r.total)],
      ["Transaction ID", (r) => r.id],
      ["Order ID", (r) => r.orderId],
    ];
    return this.csv(`transactions_${q.from}_${q.to}`, rows, columns);
  }

  // ─── Orders ─────────────────────────────────────────────────────────────

  async orders(q: OrderReportQuery) {
    const [summary, rows] = await Promise.all([this.repo.orderSummary(q), this.repo.orderRows(q)]);
    const byDay = new Map(summary.trend.map((r) => [r.date, r]));
    return {
      period: { from: q.from, to: q.to },
      totals: summary.totals,
      byStatus: summary.byStatus,
      bySource: summary.bySource,
      trend: fillDays(q.from, q.to, [], (date) => ({ date, count: byDay.get(date)?.count ?? 0, total: byDay.get(date)?.total ?? 0 })),
      rows,
      page: q.page,
      limit: q.limit,
      total: summary.totals.count,
    };
  }

  async ordersCsv(q: OrderReportQuery): Promise<CsvFile> {
    const rows = await this.repo.orderRows({ ...q, page: 1, limit: EXPORT_LIMIT + 1 });
    type Row = (typeof rows)[number];
    const columns: CsvColumn<Row>[] = [
      ["Date", (r) => r.date],
      ["Restaurant", (r) => r.restaurant],
      ["Outlet", (r) => r.outlet],
      ["Table", (r) => r.table],
      ["Source", (r) => (r.source === "qr" ? "QR" : "POS")],
      ["Status", (r) => r.status],
      ["Payment method", (r) => r.paymentMethod],
      ["Total (Rp)", (r) => rupiah(r.total)],
      ["Order ID", (r) => r.id],
    ];
    return this.csv(`orders_${q.from}_${q.to}`, rows, columns);
  }

  // ─── Restaurants & branches ────────────────────────────────────────────

  private async outletRows(from: string, to: string, ids?: string[]) {
    const [outlets, stats] = await Promise.all([this.repo.outlets(ids), this.repo.outletStats(from, to, ids)]);
    return outlets
      .map((o) => {
        const att = stats.attendance.get(o.id);
        const fb = stats.feedback.get(o.id);
        return {
          ...o,
          kind: o.parentTenantId ? ("branch" as const) : ("main" as const),
          restaurant: o.parentName ?? o.name,
          staff: stats.staff.get(o.id)?.n ?? 0,
          tables: stats.tables.get(o.id)?.n ?? 0,
          menus: stats.menus.get(o.id)?.n ?? 0,
          availableMenus: stats.menus.get(o.id)?.available ?? 0,
          categories: stats.categories.get(o.id)?.n ?? 0,
          orders: stats.orders.get(o.id)?.n ?? 0,
          lastOrderAt: stats.orders.get(o.id)?.last ?? null,
          gmv: stats.gmv.get(o.id)?.gmv ?? 0,
          attendanceSessions: att?.n ?? 0,
          workHours: Math.round((att?.workMinutes ?? 0) / 6) / 10,
          lateSessions: att?.late ?? 0,
          feedbackCount: fb?.n ?? 0,
          avgRating: fb?.avg ?? null,
        };
      })
      // Each main restaurant followed by its branches.
      .sort((a, b) => a.restaurant.localeCompare(b.restaurant) || (a.kind === "main" ? -1 : b.kind === "main" ? 1 : a.name.localeCompare(b.name)));
  }

  /** shortcut: filters run in memory over every outlet, move them to SQL past a few thousand tenants. */
  private async filteredOutlets(q: TenantReportQuery) {
    const all = await this.outletRows(q.from, q.to);
    const rows = all.filter(
      (r) =>
        (!q.tenantId || r.id === q.tenantId || r.parentTenantId === q.tenantId) &&
        (!q.kind || r.kind === q.kind) &&
        (!q.status || (r.status ?? "none") === q.status) &&
        (!q.planId || r.planId === q.planId) &&
        (!q.city || (r.city ?? "").toLowerCase() === q.city.toLowerCase()) &&
        (!q.businessType || r.businessType === q.businessType) &&
        (includes(r.name, q.search) || includes(r.slug, q.search) || includes(r.restaurant, q.search)) &&
        (!q.signupFrom || r.createdAt >= q.signupFrom) &&
        (!q.signupTo || r.createdAt <= q.signupTo),
    );
    return { all, rows };
  }

  async tenants(q: TenantReportQuery) {
    const { all, rows } = await this.filteredOutlets(q);
    const distinct = (pick: (r: (typeof all)[number]) => string | null) =>
      [...new Set(all.map(pick).filter((v): v is string => !!v))].sort();
    return {
      period: { from: q.from, to: q.to },
      totals: {
        outlets: rows.length,
        mains: rows.filter((r) => r.kind === "main").length,
        branches: rows.filter((r) => r.kind === "branch").length,
        open: rows.filter((r) => r.isOpen).length,
        staff: sum(rows, (r) => r.staff),
        orders: sum(rows, (r) => r.orders),
        gmv: sum(rows, (r) => r.gmv),
      },
      options: { cities: distinct((r) => r.city), businessTypes: distinct((r) => r.businessType) },
      ...pageOf(rows, q),
    };
  }

  async tenantsCsv(q: TenantReportQuery): Promise<CsvFile> {
    const { rows } = await this.filteredOutlets(q);
    type Row = (typeof rows)[number];
    const columns: CsvColumn<Row>[] = [
      ["Restaurant", (r) => r.restaurant],
      ["Outlet", (r) => r.name],
      ["Type", (r) => (r.kind === "main" ? "Main" : "Branch")],
      ["Plan", (r) => r.planName],
      ["Subscription", (r) => r.status],
      ["Open", (r) => (r.isOpen ? "yes" : "no")],
      ["City", (r) => r.city],
      ["Province", (r) => r.province],
      ["Country", (r) => r.country],
      ["Business type", (r) => r.businessType],
      ["Signed up", (r) => r.createdAt],
      ["Staff", (r) => r.staff],
      ["Tables", (r) => r.tables],
      ["Menu items", (r) => r.menus],
      [`Orders ${q.from}..${q.to}`, (r) => r.orders],
      [`Sales ${q.from}..${q.to} (Rp)`, (r) => rupiah(r.gmv)],
      ["Last order", (r) => r.lastOrderAt],
    ];
    return this.csv(`restaurants_${q.from}_${q.to}`, rows, columns);
  }

  /** One main restaurant with every outlet, for the tenant hub. */
  async tenantHub(id: string, from: string, to: string) {
    const ids = await this.repo.branchIdsOf(id);
    const outlets = await this.outletRows(from, to, ids);
    const main = outlets.find((o) => o.id === id);
    if (!main || main.kind !== "main") throw new AppError("Tenant not found", 404);

    const range = { from, to, tenantId: id, page: 1, limit: 1 };
    const [tx, ord] = await Promise.all([this.repo.transactionSummary(range), this.repo.orderSummary(range)]);
    const gmvOn = new Map(tx.trend.map((r) => [r.date, r.total]));
    const ordersOn = new Map(ord.trend.map((r) => [r.date, r.count]));
    return {
      period: { from, to },
      outlets,
      totals: { ...tx.totals, orders: ord.totals.count, orderSales: ord.totals.total },
      byMethod: tx.byMethod,
      byStatus: ord.byStatus,
      bySource: ord.bySource,
      trend: fillDays(from, to, [], (date) => ({ date, gmv: gmvOn.get(date) ?? 0, orders: ordersOn.get(date) ?? 0, signups: 0 })),
    };
  }

  // ─── Usage ──────────────────────────────────────────────────────────────

  private async usageRows(q: UsageReportQuery) {
    const ids = q.tenantId ? await this.repo.branchIdsOf(q.tenantId) : undefined;
    return (await this.outletRows(q.from, q.to, ids)).filter(
      (r) => includes(r.name, q.search) || includes(r.restaurant, q.search),
    );
  }

  async usage(q: UsageReportQuery) {
    const rows = await this.usageRows(q);
    const rated = rows.filter((r) => r.avgRating !== null);
    return {
      period: { from: q.from, to: q.to },
      totals: {
        outlets: rows.length,
        menus: sum(rows, (r) => r.menus),
        categories: sum(rows, (r) => r.categories),
        tables: sum(rows, (r) => r.tables),
        staff: sum(rows, (r) => r.staff),
        attendanceSessions: sum(rows, (r) => r.attendanceSessions),
        workHours: Math.round(sum(rows, (r) => r.workHours)),
        feedbackCount: sum(rows, (r) => r.feedbackCount),
        // Weighted by how many reviews each outlet got.
        avgRating: rated.length
          ? Math.round((sum(rated, (r) => r.avgRating! * r.feedbackCount) / sum(rated, (r) => r.feedbackCount)) * 100) / 100
          : null,
      },
      ...pageOf(rows, q),
    };
  }

  async usageCsv(q: UsageReportQuery): Promise<CsvFile> {
    const rows = await this.usageRows(q);
    type Row = (typeof rows)[number];
    const columns: CsvColumn<Row>[] = [
      ["Restaurant", (r) => r.restaurant],
      ["Outlet", (r) => r.name],
      ["Type", (r) => (r.kind === "main" ? "Main" : "Branch")],
      ["Categories", (r) => r.categories],
      ["Menu items", (r) => r.menus],
      ["Available items", (r) => r.availableMenus],
      ["Tables", (r) => r.tables],
      ["Staff", (r) => r.staff],
      ["Attendance sessions", (r) => r.attendanceSessions],
      ["Hours worked", (r) => r.workHours],
      ["Late sessions", (r) => r.lateSessions],
      ["Feedback", (r) => r.feedbackCount],
      ["Average rating", (r) => r.avgRating],
    ];
    return this.csv(`usage_${q.from}_${q.to}`, rows, columns);
  }

  // ─── Subscriptions & invoices ──────────────────────────────────────────

  private async subscriptionRows(q: SubscriptionReportQuery) {
    const now = new Date();
    const all = await this.accountRows(isoDaysAgo(now, 29), now);
    return all.filter(
      (r) =>
        (!q.tenantId || r.id === q.tenantId) &&
        (!q.status || r.status === q.status) &&
        (!q.planId || r.planId === q.planId) &&
        (!q.attention || r.attention.includes(q.attention)),
    );
  }

  async subscriptions(q: SubscriptionReportQuery) {
    const [rows, requests] = await Promise.all([this.subscriptionRows(q), this.repo.requestsByStatus()]);
    const group = <K extends string>(key: (r: (typeof rows)[number]) => K) => {
      const out = new Map<K, { key: K; count: number; mrr: number }>();
      for (const r of rows) {
        const k = key(r);
        const g = out.get(k) ?? { key: k, count: 0, mrr: 0 };
        g.count += 1;
        g.mrr += r.mrr;
        out.set(k, g);
      }
      return [...out.values()].sort((a, b) => b.count - a.count);
    };
    const attention: Record<string, number> = {};
    for (const r of rows) for (const a of r.attention) attention[a] = (attention[a] ?? 0) + 1;
    return {
      totals: {
        accounts: rows.length,
        mrr: sum(rows, (r) => r.mrr),
        arr: sum(rows, (r) => r.mrr) * 12,
        paying: rows.filter((r) => r.status === "active").length,
        trials: rows.filter((r) => r.status === "trial").length,
      },
      byPlan: group((r) => r.plan ?? "No plan"),
      byStatus: group((r) => r.status ?? "none"),
      byCycle: group((r) => r.billingCycle ?? "none"),
      attention,
      requests: Object.fromEntries(requests.map((r) => [r.key, r.count])),
      ...pageOf(rows, q),
    };
  }

  async subscriptionsCsv(q: SubscriptionReportQuery): Promise<CsvFile> {
    const rows = await this.subscriptionRows(q);
    type Row = (typeof rows)[number];
    const columns: CsvColumn<Row>[] = [
      ["Restaurant", (r) => r.name],
      ["Plan", (r) => r.plan],
      ["Status", (r) => r.status],
      ["Billing", (r) => r.billingCycle],
      ["MRR (Rp)", (r) => rupiah(r.mrr)],
      ["Ends", (r) => r.endsAt?.toISOString().slice(0, 10)],
      ["Branches", (r) => r.branches],
      ["Staff", (r) => r.staff],
      ["Last order", (r) => r.lastOrderAt],
      ["Needs attention", (r) => r.attention.join(" ")],
      ["Signed up", (r) => r.createdAt],
    ];
    return this.csv(`subscriptions_${isoDaysAgo(new Date(), 0)}`, rows, columns);
  }

  async invoices(q: InvoiceReportQuery) {
    const { byStatus, rows } = await this.repo.invoiceReport(q);
    return {
      period: { from: q.from, to: q.to },
      // Invoice amounts are whole rupiah in the DB.
      byStatus: byStatus.map((s) => ({ ...s, total: s.total * 100 })),
      rows: rows.map((r) => ({ ...r, amount: r.amount * 100 })),
      page: q.page,
      limit: q.limit,
      total: sum(byStatus, (s) => s.count),
    };
  }

  async invoicesCsv(q: InvoiceReportQuery): Promise<CsvFile> {
    const { rows } = await this.repo.invoiceReport({ ...q, page: 1, limit: EXPORT_LIMIT + 1 });
    type Row = (typeof rows)[number];
    const columns: CsvColumn<Row>[] = [
      ["Invoice", (r) => r.invoiceNumber],
      ["Restaurant", (r) => r.restaurant],
      ["Amount (Rp)", (r) => r.amount],
      ["Period start", (r) => r.periodStart],
      ["Period end", (r) => r.periodEnd],
      ["Status", (r) => r.status],
      ["Sent", (r) => r.sentAt?.toISOString()],
      ["Paid", (r) => r.paidAt?.toISOString()],
      ["Created", (r) => r.createdAt.toISOString()],
    ];
    return this.csv(`invoices_${q.from}_${q.to}`, rows, columns);
  }

  private csv<T>(name: string, rows: T[], columns: CsvColumn<T>[]): CsvFile {
    const truncated = rows.length > EXPORT_LIMIT;
    return { filename: `${name}.csv`, csv: toCsv(rows.slice(0, EXPORT_LIMIT), columns), truncated };
  }
}
