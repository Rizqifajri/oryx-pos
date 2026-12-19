"use client"

import { Receipt, Wallet, Percent, HandCoins } from "lucide-react"
import { StatCard } from "@/features/dashboard/components/stat-card"
import { PlatformTrendChart } from "@/features/dashboard/components/platform-trend-chart"
import { formatIdr } from "@/lib/format"
import { BreakdownCard } from "../components/breakdown-card"
import { DateRangeFilter, ExportButton, FilterBar, FilterSelect, OutletFilter } from "../components/report-filters"
import { card, formatDay, ORDER_STATUS_LABELS, ReportPage } from "../components/report-page"
import { type Column, Pagination, ReportTable } from "../components/report-table"
import { defaultRange, useFilters, useReport } from "../hooks/use-report"
import type { TransactionReport, TransactionRow } from "../types"

const columns: Column<TransactionRow>[] = [
  { header: "Date", cell: (r) => formatDay(r.date), className: "whitespace-nowrap" },
  { wrap: true, header: "Restaurant", cell: (r) => <span className="font-medium">{r.restaurant}</span> },
  { header: "Outlet", cell: (r) => (r.isBranch ? r.outlet : "Main") },
  { header: "Method", cell: (r) => <span className="uppercase">{r.paymentMethod}</span> },
  { header: "Order", cell: (r) => (r.orderStatus ? ORDER_STATUS_LABELS[r.orderStatus] ?? r.orderStatus : "—") },
  { header: "Subtotal", align: "right", cell: (r) => formatIdr(r.subtotal) },
  { header: "Tax", align: "right", cell: (r) => formatIdr(r.tax) },
  { header: "Service", align: "right", cell: (r) => formatIdr(r.service) },
  { header: "Total", align: "right", cell: (r) => <span className="font-medium">{formatIdr(r.total)}</span> },
]

type Filters = { from: string; to: string; tenantId?: string; branchId?: string; method?: string; page: number; limit: number }

export function TransactionsReportPage() {
  const [f, set] = useFilters<Filters>({ ...defaultRange(30), page: 1, limit: 50 })
  const { data, isLoading, isFetching, error } = useReport<TransactionReport>("transactions", f)
  const t = data?.totals

  return (
    <ReportPage
      title="Transactions"
      description="Every payment across all restaurants. No customer details are included."
      error={error}
      filters={
        <FilterBar>
          <DateRangeFilter from={f.from} to={f.to} onChange={set} />
          <OutletFilter tenantId={f.tenantId} branchId={f.branchId} onChange={set} />
          <FilterSelect
            label="Payment method"
            value={f.method}
            allLabel="All methods"
            options={(data?.methods ?? []).map((m) => ({ value: m, label: m.toUpperCase() }))}
            onChange={(method) => set({ method })}
          />
          <ExportButton path="transactions" params={f} />
        </FilterBar>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total paid" value={formatIdr(t?.total ?? 0)} description={`${(t?.count ?? 0).toLocaleString("id-ID")} transactions`} icon={Wallet} loading={isLoading} tone="lime" />
        <StatCard title="Subtotal" value={formatIdr(t?.subtotal ?? 0)} description="Menu value before charges" icon={Receipt} loading={isLoading} />
        <StatCard title="Tax" value={formatIdr(t?.tax ?? 0)} description="Collected by restaurants" icon={Percent} loading={isLoading} />
        <StatCard title="Service charge" value={formatIdr(t?.service ?? 0)} description="Collected by restaurants" icon={HandCoins} loading={isLoading} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className={`${card} xl:col-span-2`}>
          <PlatformTrendChart
            title="Per day"
            trend={data?.trend ?? []}
            metrics={{ total: { label: "Total paid", money: true }, count: { label: "Transactions" } }}
          />
        </div>
        <BreakdownCard
          title="By payment method"
          valueLabel="payments"
          loading={isLoading}
          items={(data?.byMethod ?? []).map((m) => ({ ...m, label: m.key.toUpperCase() }))}
        />
      </div>

      <ReportTable columns={columns} rows={data?.rows ?? []} rowKey={(r) => r.id} loading={isFetching} />
      {data && <Pagination page={f.page} limit={f.limit} total={data.total} onPage={(page) => set({ page })} />}
    </ReportPage>
  )
}
