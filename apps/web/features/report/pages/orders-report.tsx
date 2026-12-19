"use client"

import { ShoppingBag, Wallet, QrCode, XCircle } from "lucide-react"
import { StatCard } from "@/features/dashboard/components/stat-card"
import { PlatformTrendChart } from "@/features/dashboard/components/platform-trend-chart"
import { formatIdr } from "@/lib/format"
import { BreakdownCard } from "../components/breakdown-card"
import { DateRangeFilter, ExportButton, FilterBar, FilterSelect, OutletFilter } from "../components/report-filters"
import { card, formatDay, ORDER_STATUS_LABELS, ReportPage, SOURCE_LABELS } from "../components/report-page"
import { type Column, Pagination, ReportTable } from "../components/report-table"
import { defaultRange, useFilters, useReport } from "../hooks/use-report"
import type { OrderReport, OrderRow, OrderStatus } from "../types"

const columns: Column<OrderRow>[] = [
  { header: "Date", cell: (r) => formatDay(r.date), className: "whitespace-nowrap" },
  { wrap: true, header: "Restaurant", cell: (r) => <span className="font-medium">{r.restaurant}</span> },
  { header: "Outlet", cell: (r) => (r.isBranch ? r.outlet : "Main") },
  { header: "Table", cell: (r) => r.table ?? "—" },
  { header: "Source", cell: (r) => SOURCE_LABELS[r.source] },
  { header: "Status", cell: (r) => ORDER_STATUS_LABELS[r.status] ?? r.status },
  { header: "Method", cell: (r) => (r.paymentMethod ? <span className="uppercase">{r.paymentMethod}</span> : "—") },
  { header: "Total", align: "right", cell: (r) => <span className="font-medium">{formatIdr(r.total)}</span> },
]

type Filters = {
  from: string
  to: string
  tenantId?: string
  branchId?: string
  status?: OrderStatus
  source?: "qr" | "pos"
  page: number
  limit: number
}

export function OrdersReportPage() {
  const [f, set] = useFilters<Filters>({ ...defaultRange(30), page: 1, limit: 50 })
  const { data, isLoading, isFetching, error } = useReport<OrderReport>("orders", f)
  const count = (key: string, list = data?.byStatus) => list?.find((s) => s.key === key)?.count ?? 0

  return (
    <ReportPage
      title="Orders"
      description="Every order across all restaurants. No customer, note or item details are included."
      error={error}
      filters={
        <FilterBar>
          <DateRangeFilter from={f.from} to={f.to} onChange={set} />
          <OutletFilter tenantId={f.tenantId} branchId={f.branchId} onChange={set} />
          <FilterSelect
            label="Status"
            value={f.status}
            allLabel="All statuses"
            options={Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => ({ value, label }))}
            onChange={(status) => set({ status: status as OrderStatus | undefined })}
          />
          <FilterSelect
            label="Source"
            value={f.source}
            allLabel="All sources"
            options={Object.entries(SOURCE_LABELS).map(([value, label]) => ({ value, label }))}
            onChange={(source) => set({ source: source as "qr" | "pos" | undefined })}
          />
          <ExportButton path="orders" params={f} />
        </FilterBar>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Orders" value={(data?.totals.count ?? 0).toLocaleString("id-ID")} description="All statuses in range" icon={ShoppingBag} loading={isLoading} tone="lime" />
        <StatCard title="Order value" value={formatIdr(data?.totals.total ?? 0)} description="Excluding cancelled orders" icon={Wallet} loading={isLoading} />
        <StatCard title="QR orders" value={count("qr", data?.bySource).toLocaleString("id-ID")} description="Placed by guests at the table" icon={QrCode} loading={isLoading} tone="mint" />
        <StatCard title="Cancelled" value={count("CANCELED").toLocaleString("id-ID")} description="Orders cancelled in range" icon={XCircle} loading={isLoading} tone={count("CANCELED") ? "coral" : "white"} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className={`${card} xl:col-span-2`}>
          <PlatformTrendChart
            title="Per day"
            trend={data?.trend ?? []}
            metrics={{ count: { label: "Orders" }, total: { label: "Order value", money: true } }}
          />
        </div>
        <div className="grid min-w-0 gap-6 sm:grid-cols-2 xl:grid-cols-1">
          <BreakdownCard
            title="By status"
            valueLabel="orders"
            loading={isLoading}
            items={(data?.byStatus ?? []).map((s) => ({ ...s, label: ORDER_STATUS_LABELS[s.key] ?? s.key }))}
          />
          <BreakdownCard
            title="By source"
            valueLabel="orders"
            loading={isLoading}
            items={(data?.bySource ?? []).map((s) => ({ ...s, label: SOURCE_LABELS[s.key] ?? s.key }))}
          />
        </div>
      </div>

      <ReportTable columns={columns} rows={data?.rows ?? []} rowKey={(r) => r.id} loading={isFetching} />
      {data && <Pagination page={f.page} limit={f.limit} total={data.total} onPage={(page) => set({ page })} />}
    </ReportPage>
  )
}
