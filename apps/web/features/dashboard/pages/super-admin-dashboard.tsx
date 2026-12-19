"use client"

import { useState } from "react"
import Link from "next/link"
import {
  AlertTriangle,
  Building2,
  Inbox,
  Receipt,
  ShoppingBag,
  Store,
  TrendingUp,
  UserPlus,
  Wallet,
} from "lucide-react"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { formatIdr } from "@/lib/format"
import { cn } from "@/lib/utils"
import { usePlatformReport } from "../hooks/use-platform-report"
import { OrdersDonutChart } from "../components/orders-donut-chart"
import { PlatformTrendChart } from "../components/platform-trend-chart"
import { StatCard } from "../components/stat-card"
import type { AttentionReason, PlatformTenantRow, StatSegment, SubscriptionStatus } from "../types"

const PERIODS = [
  { days: 7, label: "7 days", short: "7d" },
  { days: 30, label: "30 days", short: "30d" },
  { days: 90, label: "90 days", short: "90d" },
  { days: 365, label: "12 months", short: "12m" },
]

const STATUS: Record<SubscriptionStatus | "none", { label: string; color: string; badge: string }> = {
  active: { label: "Active", color: "var(--chart-2)", badge: "bg-[#DCF29B] text-[#2B4208]" },
  trial: { label: "Trial", color: "var(--chart-1)", badge: "bg-[#E4F1FF] text-[#123A66]" },
  suspended: { label: "Suspended", color: "var(--chart-4)", badge: "bg-[#F3AEAE] text-[#5C1919]" },
  cancelled: { label: "Cancelled", color: "var(--chart-5)", badge: "bg-[#E2EBEE] text-[#334155]" },
  none: { label: "No plan", color: "var(--chart-3)", badge: "bg-[#E2EBEE] text-[#334155]" },
}

const ATTENTION: Record<AttentionReason, string> = {
  read_only: "Read-only",
  grace: "Payment overdue",
  ending_soon: "Ends within 7 days",
  inactive: "No orders in 14 days",
}

const formatDate = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(iso)) : "—"

// The dashboard previews the top of each list; the reports page through all of it.
const ATTENTION_PREVIEW = 8
const TOP_RESTAURANTS = 10

/** "See all" link in a card header. */
function SeeAll({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="ml-auto shrink-0 text-xs font-medium text-[#0F171A] underline-offset-4 hover:underline">
      {label} →
    </Link>
  )
}

const card = "min-w-0 rounded-3xl border border-[#E2EBEE] bg-white p-4 shadow-2xs sm:p-6"

export function SuperAdminDashboardPage() {
  const [days, setDays] = useState(30)
  const { data, isLoading, isError } = usePlatformReport(days)
  const t = data?.totals
  const period = PERIODS.find((p) => p.days === days)!.label.toLowerCase()

  const statusSegments: StatSegment[] = data
    ? (Object.keys(STATUS) as (keyof typeof STATUS)[])
        .filter((k) => data.subscriptionsByStatus[k])
        .map((k) => ({ key: k, label: STATUS[k].label, value: data.subscriptionsByStatus[k]!, color: STATUS[k].color }))
    : []
  const attention = data?.tenants.filter((row) => row.attention.length > 0) ?? []

  return (
    <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6">
      <PageHeader
        title="Platform"
        description="Totals across every restaurant on Oryx. No tenant's own records are shown here."
        actions={
          <div className="grid w-full grid-cols-4 gap-1 rounded-full bg-white p-1 shadow-2xs sm:flex sm:w-auto" role="group" aria-label="Period">
            {PERIODS.map((p) => (
              <Button
                key={p.days}
                size="sm"
                variant={p.days === days ? "default" : "ghost"}
                aria-pressed={p.days === days}
                onClick={() => setDays(p.days)}
              >
                <span className="sm:hidden" aria-hidden>
                  {p.short}
                </span>
                <span className="sr-only sm:not-sr-only">{p.label}</span>
              </Button>
            ))}
          </div>
        }
      />

      {isError && (
        <div className="rounded-2xl border border-destructive/30 bg-white px-4 py-3 text-sm text-destructive">
          Failed to load platform report. Check your connection and try again.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Active restaurants"
          value={t ? `${t.activeTenants} / ${t.tenants}` : 0}
          description={`Took orders in the last ${period}`}
          icon={Building2}
          loading={isLoading}
          href="/tenants"
          tone="lime"
        />
        <StatCard
          title="Recurring revenue"
          value={formatIdr(t?.mrr ?? 0)}
          description="MRR from active subscriptions"
          icon={TrendingUp}
          loading={isLoading}
          href="/admin/subscriptions"
          tone="mint"
        />
        <StatCard
          title="Platform sales"
          value={formatIdr(t?.gmv ?? 0)}
          description={`Paid by guests, last ${period}`}
          icon={Wallet}
          loading={isLoading}
        />
        <StatCard
          title="Orders"
          value={(t?.orders ?? 0).toLocaleString("id-ID")}
          description={`Excluding cancelled, last ${period}`}
          icon={ShoppingBag}
          loading={isLoading}
        />
        <StatCard
          title="New restaurants"
          value={t?.newTenants ?? 0}
          description={`Signed up in the last ${period}`}
          icon={UserPlus}
          loading={isLoading}
          href="/tenants"
        />
        <StatCard
          title="Branches"
          value={t?.branches ?? 0}
          description="Outlets under a main restaurant"
          icon={Store}
          loading={isLoading}
        />
        <StatCard
          title="Unpaid invoices"
          value={formatIdr(t?.outstandingInvoices.amount ?? 0)}
          description={`${t?.outstandingInvoices.count ?? 0} sent · ${formatIdr(t?.paidInvoices ?? 0)} paid this period`}
          icon={Receipt}
          loading={isLoading}
          href="/admin/subscriptions"
          tone={t?.outstandingInvoices.count ? "coral" : "white"}
        />
        <StatCard
          title="Plan requests"
          value={t?.pendingRequests ?? 0}
          description="Waiting for the Oryx team"
          icon={Inbox}
          loading={isLoading}
          href="/admin/subscription-requests"
          tone={t?.pendingRequests ? "coral" : "white"}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className={cn(card, "xl:col-span-2")}>
          {isLoading || !data ? <Skeleton className="h-[280px] w-full rounded-2xl" /> : <PlatformTrendChart trend={data.trend} />}
        </div>
        <div className={card}>
          {isLoading ? (
            <Skeleton className="h-[280px] w-full rounded-2xl" />
          ) : (
            <OrdersDonutChart
              title="Subscriptions"
              segments={statusSegments}
              centerLabel="Tenants"
              emptyMessage="No restaurants yet"
            />
          )}
        </div>
      </div>

      <div className={card}>
        <div className="flex items-center gap-2">
          <AlertTriangle className="size-4 text-[#B45309]" />
          <h3 className="text-sm font-semibold">Needs attention</h3>
          {!isLoading && <span className="text-xs text-muted-foreground">({attention.length})</span>}
          {attention.length > ATTENTION_PREVIEW && <SeeAll href="/admin/reports/subscriptions" label={`See all ${attention.length}`} />}
        </div>
        {isLoading ? (
          <Skeleton className="mt-4 h-24 w-full rounded-2xl" />
        ) : attention.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Every restaurant is paid up and taking orders.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#E2EBEE]">
            {attention.slice(0, ATTENTION_PREVIEW).map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <Link href={`/admin/subscriptions/${row.id}`} className="min-w-0 font-medium hover:underline">
                  {row.name}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {row.plan ?? "No plan"} · ends {formatDate(row.endsAt)}
                  </span>
                </Link>
                <div className="flex flex-wrap gap-1">
                  {row.attention.map((reason) => (
                    <span key={reason} className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-xs font-medium text-[#92400E]">
                      {ATTENTION[reason]}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={card}>
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h3 className="text-sm font-semibold">Top restaurants</h3>
          {(data?.tenants.length ?? 0) > TOP_RESTAURANTS && (
            <SeeAll href="/admin/reports/restaurants" label={`See all ${data!.tenants.length}`} />
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          The {TOP_RESTAURANTS} main restaurants (with their branches) with the most sales in the last {period}.
        </p>
        {isLoading ? (
          <Skeleton className="mt-4 h-48 w-full rounded-2xl" />
        ) : (
          <TenantTable rows={(data?.tenants ?? []).slice(0, TOP_RESTAURANTS)} />
        )}
      </div>
    </div>
  )
}

function TenantTable({ rows }: { rows: PlatformTenantRow[] }) {
  if (rows.length === 0) return <p className="mt-4 text-sm text-muted-foreground">No restaurants yet.</p>
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="text-left text-xs text-muted-foreground">
          <tr className="border-b border-[#E2EBEE]">
            <th className="py-2 pr-3 font-medium">Restaurant</th>
            <th className="py-2 pr-3 font-medium">Plan</th>
            <th className="py-2 pr-3 text-right font-medium">Branches</th>
            <th className="py-2 pr-3 text-right font-medium">Staff</th>
            <th className="py-2 pr-3 text-right font-medium">Orders</th>
            <th className="py-2 pr-3 text-right font-medium">Sales</th>
            <th className="py-2 font-medium">Last order</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E2EBEE]">
          {rows.map((row) => {
            const status = STATUS[row.status ?? "none"]
            return (
              <tr key={row.id}>
                <td className="min-w-[200px] py-3 pr-3">
                  <Link href={`/admin/subscriptions/${row.id}`} className="font-medium hover:underline">
                    {row.name}
                  </Link>
                  <div className="text-xs text-muted-foreground">
                    {[row.city, `since ${formatDate(row.createdAt)}`].filter(Boolean).join(" · ")}
                  </div>
                </td>
                <td className="py-3 pr-3">
                  <span className="mr-2">{row.plan ?? "—"}</span>
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", status.badge)}>{status.label}</span>
                </td>
                <td className="py-3 pr-3 text-right tabular-nums">{row.branches}</td>
                <td className="py-3 pr-3 text-right tabular-nums">{row.staff}</td>
                <td className="py-3 pr-3 text-right tabular-nums">{row.orders.toLocaleString("id-ID")}</td>
                <td className="py-3 pr-3 text-right tabular-nums">{formatIdr(row.gmv)}</td>
                <td className="py-3">{formatDate(row.lastOrderAt)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
