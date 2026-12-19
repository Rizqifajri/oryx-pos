"use client"

import Link from "next/link"
import { Building2, ShoppingBag, Store, Users, Wallet } from "lucide-react"
import { StatCard } from "@/features/dashboard/components/stat-card"
import { useAdminPlans } from "@/features/subscription/hooks/use-admin-subscriptions"
import { formatIdr } from "@/lib/format"
import { cn } from "@/lib/utils"
import { DateRangeFilter, ExportButton, FilterBar, FilterSelect, OutletFilter, SearchFilter } from "../components/report-filters"
import { formatDay, ReportPage, SUBSCRIPTION_LABELS } from "../components/report-page"
import { type Column, Pagination, ReportTable } from "../components/report-table"
import { defaultRange, useFilters, useReport } from "../hooks/use-report"
import type { OutletRow, TenantReport } from "../types"

const hubOf = (r: OutletRow) => `/admin/subscriptions/${r.parentTenantId ?? r.id}`

const columns: Column<OutletRow>[] = [
  {
    header: "Outlet",
    wrap: true,
    cell: (r) => (
      <div className={cn(r.kind === "branch" && "pl-4")}>
        <Link href={hubOf(r)} className="font-medium hover:underline">
          {r.name}
        </Link>
        <span className="block text-xs text-muted-foreground">
          {r.kind === "branch" ? `Branch of ${r.parentName}` : "Main restaurant"} · {r.slug}
        </span>
      </div>
    ),
  },
  { header: "Plan", cell: (r) => `${r.planName ?? "—"} · ${SUBSCRIPTION_LABELS[r.status ?? "none"]}` },
  {
    header: "Open",
    cell: (r) => (
      <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", r.isOpen ? "bg-[#DCF29B] text-[#2B4208]" : "bg-[#E2EBEE] text-[#334155]")}>
        {r.isOpen ? "Open" : "Closed"}
      </span>
    ),
  },
  { header: "Location", cell: (r) => [r.city, r.province].filter(Boolean).join(", ") || "—" },
  { header: "Business", cell: (r) => r.businessType ?? "—" },
  { header: "Staff", align: "right", cell: (r) => r.staff },
  { header: "Tables", align: "right", cell: (r) => r.tables },
  { header: "Menu items", align: "right", cell: (r) => r.menus },
  { header: "Orders", align: "right", cell: (r) => r.orders.toLocaleString("id-ID") },
  { header: "Sales", align: "right", cell: (r) => formatIdr(r.gmv) },
  { header: "Last order", cell: (r) => formatDay(r.lastOrderAt), className: "whitespace-nowrap" },
  { header: "Signed up", cell: (r) => formatDay(r.createdAt), className: "whitespace-nowrap" },
]

type Filters = {
  from: string
  to: string
  tenantId?: string
  kind?: "main" | "branch"
  status?: string
  planId?: string
  city?: string
  businessType?: string
  search?: string
  signupFrom?: string
  signupTo?: string
  page: number
  limit: number
}

export function RestaurantsReportPage() {
  const [f, set] = useFilters<Filters>({ ...defaultRange(30), page: 1, limit: 25 })
  const { data, isLoading, isFetching, error } = useReport<TenantReport>("tenants", f)
  const { data: plans = [] } = useAdminPlans()
  const t = data?.totals

  return (
    <ReportPage
      title="Restaurants & branches"
      description="Every outlet on the platform. Sales and orders cover the selected range; the other counts are current."
      error={error}
      filters={
        <FilterBar>
          <DateRangeFilter label="Sales between" from={f.from} to={f.to} onChange={set} />
          <OutletFilter tenantId={f.tenantId} withBranch={false} onChange={({ tenantId }) => set({ tenantId })} />
          <SearchFilter value={f.search} onChange={(search) => set({ search })} placeholder="Name or slug…" />
          <FilterSelect
            label="Type"
            value={f.kind}
            allLabel="Main & branches"
            options={[{ value: "main", label: "Main restaurants" }, { value: "branch", label: "Branches" }]}
            onChange={(kind) => set({ kind: kind as Filters["kind"] })}
          />
          <FilterSelect
            label="Subscription"
            value={f.status}
            allLabel="All statuses"
            options={Object.entries(SUBSCRIPTION_LABELS).map(([value, label]) => ({ value, label }))}
            onChange={(status) => set({ status })}
          />
          <FilterSelect label="Plan" value={f.planId} allLabel="All plans" options={plans.map((p) => ({ value: p.id, label: p.name }))} onChange={(planId) => set({ planId })} />
          <FilterSelect label="City" value={f.city} allLabel="All cities" options={(data?.options.cities ?? []).map((c) => ({ value: c, label: c }))} onChange={(city) => set({ city })} />
          <FilterSelect
            label="Business type"
            value={f.businessType}
            allLabel="All types"
            options={(data?.options.businessTypes ?? []).map((b) => ({ value: b, label: b }))}
            onChange={(businessType) => set({ businessType })}
          />
          <ExportButton path="tenants" params={f} />
        </FilterBar>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <StatCard title="Main restaurants" value={t?.mains ?? 0} description={`${t?.open ?? 0} of ${t?.outlets ?? 0} outlets open`} icon={Building2} loading={isLoading} tone="lime" />
        <StatCard title="Branches" value={t?.branches ?? 0} description="Outlets under a main restaurant" icon={Store} loading={isLoading} />
        <StatCard title="Staff" value={t?.staff ?? 0} description="Accounts across these outlets" icon={Users} loading={isLoading} />
        <StatCard title="Orders" value={(t?.orders ?? 0).toLocaleString("id-ID")} description="Excluding cancelled, in range" icon={ShoppingBag} loading={isLoading} />
        <StatCard title="Sales" value={formatIdr(t?.gmv ?? 0)} description="Paid in range" icon={Wallet} loading={isLoading} tone="mint" />
      </div>

      <ReportTable columns={columns} rows={data?.rows ?? []} rowKey={(r) => r.id} loading={isFetching} minWidth={1200} />
      {data && <Pagination page={f.page} limit={f.limit} total={data.total} onPage={(page) => set({ page })} />}
    </ReportPage>
  )
}
