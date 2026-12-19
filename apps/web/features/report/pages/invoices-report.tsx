"use client"

import Link from "next/link"
import { CheckCircle2, FileText, Receipt, Send } from "lucide-react"
import { StatCard } from "@/features/dashboard/components/stat-card"
import { formatIdr } from "@/lib/format"
import { DateRangeFilter, ExportButton, FilterBar, FilterSelect, OutletFilter } from "../components/report-filters"
import { formatDay, ReportPage } from "../components/report-page"
import { type Column, Pagination, ReportTable } from "../components/report-table"
import { defaultRange, useFilters, useReport } from "../hooks/use-report"
import type { InvoiceReport, InvoiceRow, InvoiceStatus } from "../types"

const STATUS_LABELS: Record<InvoiceStatus, string> = { draft: "Draft", sent: "Sent", paid: "Paid", void: "Void" }

const columns: Column<InvoiceRow>[] = [
  { header: "Invoice", cell: (r) => <span className="font-medium">{r.invoiceNumber}</span> },
  {
    header: "Restaurant",
    wrap: true,
    cell: (r) => (
      <Link href={`/admin/subscriptions/${r.tenantId}`} className="hover:underline">
        {r.restaurant}
      </Link>
    ),
  },
  { header: "Period", cell: (r) => `${formatDay(r.periodStart)} – ${formatDay(r.periodEnd)}`, className: "whitespace-nowrap" },
  { header: "Status", cell: (r) => STATUS_LABELS[r.status] },
  { header: "Amount", align: "right", cell: (r) => formatIdr(r.amount) },
  { header: "Sent", cell: (r) => formatDay(r.sentAt), className: "whitespace-nowrap" },
  { header: "Paid", cell: (r) => formatDay(r.paidAt), className: "whitespace-nowrap" },
  { header: "Created", cell: (r) => formatDay(r.createdAt), className: "whitespace-nowrap" },
]

type Filters = { from: string; to: string; tenantId?: string; status?: InvoiceStatus; page: number; limit: number }

export function InvoicesReportPage() {
  const [f, set] = useFilters<Filters>({ ...defaultRange(366), page: 1, limit: 50 })
  const { data, isLoading, isFetching, error } = useReport<InvoiceReport>("invoices", f)
  const of = (status: InvoiceStatus) => data?.byStatus.find((s) => s.key === status)

  return (
    <ReportPage
      title="Invoices"
      description="Official invoices sent to restaurants, by the date they were created."
      error={error}
      filters={
        <FilterBar>
          <DateRangeFilter from={f.from} to={f.to} onChange={set} />
          <OutletFilter tenantId={f.tenantId} withBranch={false} onChange={({ tenantId }) => set({ tenantId })} />
          <FilterSelect
            label="Status"
            value={f.status}
            allLabel="All statuses"
            options={Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))}
            onChange={(status) => set({ status: status as InvoiceStatus | undefined })}
          />
          <ExportButton path="invoices" params={f} />
        </FilterBar>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Paid" value={formatIdr(of("paid")?.total ?? 0)} description={`${of("paid")?.count ?? 0} invoices`} icon={CheckCircle2} loading={isLoading} tone="lime" />
        <StatCard title="Sent, unpaid" value={formatIdr(of("sent")?.total ?? 0)} description={`${of("sent")?.count ?? 0} invoices`} icon={Send} loading={isLoading} tone={of("sent")?.count ? "coral" : "white"} />
        <StatCard title="Drafts" value={formatIdr(of("draft")?.total ?? 0)} description={`${of("draft")?.count ?? 0} invoices`} icon={FileText} loading={isLoading} />
        <StatCard title="Void" value={formatIdr(of("void")?.total ?? 0)} description={`${of("void")?.count ?? 0} invoices`} icon={Receipt} loading={isLoading} />
      </div>

      <ReportTable columns={columns} rows={data?.rows ?? []} rowKey={(r) => r.id} loading={isFetching} empty="No invoices in this range." />
      {data && <Pagination page={f.page} limit={f.limit} total={data.total} onPage={(page) => set({ page })} />}
    </ReportPage>
  )
}
