"use client"

import Link from "next/link"
import { DateRangeFilter, FilterBar, FilterSelect, OutletFilter } from "../components/report-filters"
import { ReportPage } from "../components/report-page"
import { type Column, Pagination, ReportTable } from "../components/report-table"
import { defaultRange, useFilters, useReport } from "../hooks/use-report"
import type { AuditReport, AuditRow } from "../types"

export const AUDIT_ACTIONS: Record<string, string> = {
  tenant: "Tenants & branches",
  subscription: "Subscriptions",
  invoice: "Invoices",
  request: "Plan requests",
  plan: "Plans",
  user: "Accounts",
  role_preset: "Default roles",
  permission: "Permissions",
}

const when = (iso: string) => new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso))

/** Short, readable list of what changed; ids and empty values are left out. */
const summary = (details: Record<string, unknown>) =>
  Object.entries(details)
    .filter(([k, v]) => v !== null && v !== undefined && v !== "" && !/id$/i.test(k))
    .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
    .join(" · ")

export const auditColumns: Column<AuditRow>[] = [
  { header: "When", cell: (r) => when(r.createdAt), className: "whitespace-nowrap" },
  { header: "Who", cell: (r) => r.actorEmail ?? "Deleted user" },
  { header: "Action", cell: (r) => <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{r.action}</code> },
  {
    header: "Restaurant",
    wrap: true,
    cell: (r) =>
      r.tenantId ? (
        <Link href={`/admin/subscriptions/${r.tenantId}`} className="hover:underline">
          {r.tenantName}
        </Link>
      ) : (
        "—"
      ),
  },
  { wrap: true, header: "Details", cell: (r) => <span className="line-clamp-2 max-w-md text-xs text-muted-foreground">{summary(r.details) || "—"}</span> },
]

type Filters = { from: string; to: string; tenantId?: string; action?: string; page: number; limit: number }

export function AuditLogPage() {
  const [f, set] = useFilters<Filters>({ ...defaultRange(30), page: 1, limit: 50 })
  const { data, isFetching, error } = useReport<AuditReport>("/admin/audit-logs", f)

  return (
    <ReportPage
      title="Activity log"
      description="Every change a platform admin made to tenants, branches, subscriptions, invoices, plans, accounts and roles."
      error={error}
      filters={
        <FilterBar>
          <DateRangeFilter label="Between" from={f.from} to={f.to} onChange={set} />
          <OutletFilter tenantId={f.tenantId} withBranch={false} onChange={({ tenantId }) => set({ tenantId })} />
          <FilterSelect
            label="Area"
            value={f.action}
            allLabel="Everything"
            options={Object.entries(AUDIT_ACTIONS).map(([value, label]) => ({ value: `${value}.`, label }))}
            onChange={(action) => set({ action })}
          />
        </FilterBar>
      }
    >
      <ReportTable columns={auditColumns} rows={data?.rows ?? []} rowKey={(r) => r.id} loading={isFetching} empty="No admin changes in this range." />
      {data && <Pagination page={f.page} limit={f.limit} total={data.total} onPage={(page) => set({ page })} />}
    </ReportPage>
  )
}
