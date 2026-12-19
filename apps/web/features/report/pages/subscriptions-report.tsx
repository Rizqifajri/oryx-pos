"use client"

import Link from "next/link"
import { AlertTriangle, CreditCard, Inbox, TrendingUp } from "lucide-react"
import { StatCard } from "@/features/dashboard/components/stat-card"
import { useAdminPlans } from "@/features/subscription/hooks/use-admin-subscriptions"
import { formatIdr } from "@/lib/format"
import { BreakdownCard } from "../components/breakdown-card"
import { ExportButton, FilterBar, FilterSelect, OutletFilter } from "../components/report-filters"
import { ATTENTION_LABELS, formatDay, ReportPage, SUBSCRIPTION_LABELS } from "../components/report-page"
import { type Column, Pagination, ReportTable } from "../components/report-table"
import { useFilters, useReport } from "../hooks/use-report"
import type { SubscriptionReport, SubscriptionReportRow } from "../types"

const columns: Column<SubscriptionReportRow>[] = [
  {
    header: "Restaurant",
    wrap: true,
    cell: (r) => (
      <Link href={`/admin/subscriptions/${r.id}`} className="font-medium hover:underline">
        {r.name}
      </Link>
    ),
  },
  { header: "Plan", cell: (r) => r.plan ?? "—" },
  { header: "Status", cell: (r) => SUBSCRIPTION_LABELS[r.status ?? "none"] },
  { header: "Billing", cell: (r) => (r.billingCycle === "yearly" ? "Yearly" : r.billingCycle === "monthly" ? "Monthly" : "—") },
  { header: "MRR", align: "right", cell: (r) => formatIdr(r.mrr) },
  { header: "Ends", cell: (r) => (r.endsAt ? formatDay(r.endsAt) : "No end date"), className: "whitespace-nowrap" },
  { header: "Branches", align: "right", cell: (r) => r.branches },
  { header: "Last order", cell: (r) => formatDay(r.lastOrderAt), className: "whitespace-nowrap" },
  {
    header: "Attention",
    wrap: true,
    cell: (r) => (
      <div className="flex flex-wrap gap-1">
        {r.attention.map((a) => (
          <span key={a} className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-xs font-medium text-[#92400E]">
            {ATTENTION_LABELS[a]}
          </span>
        ))}
      </div>
    ),
  },
]

type Filters = { tenantId?: string; status?: string; planId?: string; attention?: string; page: number; limit: number }

export function SubscriptionsReportPage() {
  const [f, set] = useFilters<Filters>({ page: 1, limit: 25 })
  const { data, isLoading, isFetching, error } = useReport<SubscriptionReport>("subscriptions", f)
  const { data: plans = [] } = useAdminPlans()
  const t = data?.totals
  const attentionTotal = Object.values(data?.attention ?? {}).reduce((s, n) => s + (n ?? 0), 0)

  return (
    <ReportPage
      title="Subscriptions"
      description="Recurring revenue, plan mix and accounts that need follow-up. Current state, so no date range."
      error={error}
      filters={
        <FilterBar>
          <OutletFilter tenantId={f.tenantId} withBranch={false} onChange={({ tenantId }) => set({ tenantId })} />
          <FilterSelect
            label="Status"
            value={f.status}
            allLabel="All statuses"
            options={Object.entries(SUBSCRIPTION_LABELS)
              .filter(([k]) => k !== "none")
              .map(([value, label]) => ({ value, label }))}
            onChange={(status) => set({ status })}
          />
          <FilterSelect label="Plan" value={f.planId} allLabel="All plans" options={plans.map((p) => ({ value: p.id, label: p.name }))} onChange={(planId) => set({ planId })} />
          <FilterSelect
            label="Needs attention"
            value={f.attention}
            allLabel="Any"
            options={Object.entries(ATTENTION_LABELS).map(([value, label]) => ({ value, label }))}
            onChange={(attention) => set({ attention })}
          />
          <ExportButton path="subscriptions" params={f} />
        </FilterBar>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="MRR" value={formatIdr(t?.mrr ?? 0)} description={`ARR ${formatIdr(t?.arr ?? 0)}`} icon={TrendingUp} loading={isLoading} tone="lime" />
        <StatCard title="Paying accounts" value={t?.paying ?? 0} description={`${t?.trials ?? 0} on trial · ${t?.accounts ?? 0} total`} icon={CreditCard} loading={isLoading} tone="mint" />
        <StatCard title="Need attention" value={attentionTotal} description="Overdue, ending soon, read-only or quiet" icon={AlertTriangle} loading={isLoading} tone={attentionTotal ? "coral" : "white"} />
        <StatCard
          title="Plan requests"
          value={(data?.requests.new ?? 0) + (data?.requests.contacted ?? 0)}
          description={`${data?.requests.new ?? 0} new · ${data?.requests.contacted ?? 0} contacted`}
          icon={Inbox}
          loading={isLoading}
          href="/admin/subscription-requests"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <BreakdownCard title="By plan" valueLabel="accounts" loading={isLoading} items={(data?.byPlan ?? []).map((g) => ({ key: g.key, count: g.count, total: g.mrr }))} />
        <BreakdownCard
          title="By status"
          valueLabel="accounts"
          loading={isLoading}
          items={(data?.byStatus ?? []).map((g) => ({ key: g.key, label: SUBSCRIPTION_LABELS[g.key] ?? g.key, count: g.count, total: g.mrr }))}
        />
        <BreakdownCard
          title="Needs attention"
          valueLabel="accounts"
          loading={isLoading}
          items={Object.entries(data?.attention ?? {}).map(([key, count]) => ({ key, label: ATTENTION_LABELS[key], count: count ?? 0 }))}
        />
      </div>

      <ReportTable columns={columns} rows={data?.rows ?? []} rowKey={(r) => r.id} loading={isFetching} minWidth={1000} />
      {data && <Pagination page={f.page} limit={f.limit} total={data.total} onPage={(page) => set({ page })} />}
    </ReportPage>
  )
}
