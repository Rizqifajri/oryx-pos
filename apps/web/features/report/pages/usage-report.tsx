"use client"

import { BookOpen, CalendarCheck, LayoutGrid, MessageSquareHeart, Users } from "lucide-react"
import { StatCard } from "@/features/dashboard/components/stat-card"
import { DateRangeFilter, ExportButton, FilterBar, OutletFilter, SearchFilter } from "../components/report-filters"
import { ReportPage } from "../components/report-page"
import { type Column, Pagination, ReportTable } from "../components/report-table"
import { defaultRange, useFilters, useReport } from "../hooks/use-report"
import type { OutletRow, UsageReport } from "../types"

const columns: Column<OutletRow>[] = [
  {
    header: "Outlet",
    wrap: true,
    cell: (r) => (
      <div>
        <span className="font-medium">{r.name}</span>
        <span className="block text-xs text-muted-foreground">{r.kind === "branch" ? `Branch of ${r.parentName}` : "Main restaurant"}</span>
      </div>
    ),
  },
  { header: "Categories", align: "right", cell: (r) => r.categories },
  { header: "Menu items", align: "right", cell: (r) => `${r.availableMenus} / ${r.menus}` },
  { header: "Tables", align: "right", cell: (r) => r.tables },
  { header: "Staff", align: "right", cell: (r) => r.staff },
  { header: "Attendance", align: "right", cell: (r) => r.attendanceSessions },
  { header: "Hours worked", align: "right", cell: (r) => r.workHours.toLocaleString("id-ID") },
  { header: "Late", align: "right", cell: (r) => r.lateSessions },
  { header: "Feedback", align: "right", cell: (r) => r.feedbackCount },
  { header: "Avg rating", align: "right", cell: (r) => (r.avgRating === null ? "—" : `${r.avgRating.toFixed(1)} ★`) },
]

type Filters = { from: string; to: string; tenantId?: string; search?: string; page: number; limit: number }

export function UsageReportPage() {
  const [f, set] = useFilters<Filters>({ ...defaultRange(30), page: 1, limit: 25 })
  const { data, isLoading, isFetching, error } = useReport<UsageReport>("usage", f)
  const t = data?.totals

  return (
    <ReportPage
      title="Usage"
      description="How each outlet uses Oryx: catalog size, tables, staff, attendance and guest feedback. Counts only, no names."
      error={error}
      filters={
        <FilterBar>
          <DateRangeFilter label="Attendance & feedback between" from={f.from} to={f.to} onChange={set} />
          <OutletFilter tenantId={f.tenantId} withBranch={false} onChange={({ tenantId }) => set({ tenantId })} />
          <SearchFilter value={f.search} onChange={(search) => set({ search })} placeholder="Outlet name…" />
          <ExportButton path="usage" params={f} />
        </FilterBar>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <StatCard title="Menu items" value={t?.menus ?? 0} description={`${t?.categories ?? 0} categories`} icon={BookOpen} loading={isLoading} tone="lime" />
        <StatCard title="Tables" value={t?.tables ?? 0} description={`Across ${t?.outlets ?? 0} outlets`} icon={LayoutGrid} loading={isLoading} />
        <StatCard title="Staff" value={t?.staff ?? 0} description="Accounts at outlets" icon={Users} loading={isLoading} />
        <StatCard title="Attendance" value={t?.attendanceSessions ?? 0} description={`${t?.workHours ?? 0} hours worked`} icon={CalendarCheck} loading={isLoading} />
        <StatCard
          title="Guest feedback"
          value={t?.feedbackCount ?? 0}
          description={t?.avgRating ? `Average ${t.avgRating.toFixed(1)} ★` : "No ratings in range"}
          icon={MessageSquareHeart}
          loading={isLoading}
          tone="mint"
        />
      </div>

      <ReportTable columns={columns} rows={data?.rows ?? []} rowKey={(r) => r.id} loading={isFetching} minWidth={1000} />
      {data && <Pagination page={f.page} limit={f.limit} total={data.total} onPage={(page) => set({ page })} />}
    </ReportPage>
  )
}
