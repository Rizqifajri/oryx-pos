"use client"

import Link from "next/link"
import { useMe } from "@/features/auth/hooks/use-me"
import type { FeatureKey } from "@/features/subscription/types"
import {
  ArrowUpRight,
  BellRing,
  BookOpen,
  ChefHat,
  Clock,
  LayoutGrid,
  MessageSquareHeart,
  Monitor,
  ReceiptText,
  ShoppingCart,
  Store,
  Users,
  UtensilsCrossed,
  Wallet,
} from "lucide-react"
import { PageHeader } from "@/components/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { formatIdr } from "@/lib/format"
import {
  useActiveSessions,
  useServiceRequests,
} from "@/features/table/hooks/use-table-sessions"
import { useTables } from "@/features/table/hooks/use-tables"
import { useFeedbacks } from "@/features/feedback/hooks/use-feedbacks"
import { useTenantDashboardStats } from "../hooks/use-tenant-dashboard-stats"
import { OrdersDonutChart } from "../components/orders-donut-chart"
import { StackedBarChart } from "../components/stacked-bar-chart"

const EMOJI_BY_RATING: Record<number, string> = {
  1: "😡",
  2: "🙁",
  3: "😐",
  4: "🙂",
  5: "😍",
}

const QUICK_ACTIONS: {
  href: string
  label: string
  icon: typeof Monitor
  perms: string[]
  feature?: FeatureKey
}[] = [
  { href: "/pos", label: "POS Cashier", icon: Monitor, perms: ["order:create", "order:manage"] },
  { href: "/tables", label: "Tables & QR", icon: LayoutGrid, perms: ["table:list"] },
  { href: "/order", label: "Orders", icon: ShoppingCart, perms: ["order:list"] },
  { href: "/kitchen", label: "Kitchen TV", icon: ChefHat, perms: ["order:list"], feature: "kitchen_display" },
  { href: "/payments", label: "Payments", icon: Wallet, perms: ["transaction:list"] },
  { href: "/menu", label: "Menu", icon: BookOpen, perms: ["menu:list"] },
]

export function TenantDashboardPage({
  tenantId,
  permissions,
}: {
  tenantId: string
  permissions: string[]
}) {
  const can = (p: string) => permissions.includes(p)
  const { stats, isLoading, isError } = useTenantDashboardStats(tenantId, can)
  const { data: me } = useMe()
  const actions = QUICK_ACTIONS.filter(
    (a) =>
      a.perms.some(can) &&
      (!a.feature || !me?.subscription || me.subscription.features.includes(a.feature)),
  )

  return (
    <div className="space-y-6 px-4 pb-8 pt-9 sm:px-6">
      <PageHeader
        title="My Activity"
        description={`${stats.tenantName} — live overview of your restaurant floor, orders, and team.`}
        actions={
          <div className="flex items-center gap-2">
            {can("order:list") && (
              <Link
                href="/order"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E2EBEE] bg-white px-4 text-xs font-semibold text-[#0F171A] shadow-2xs transition hover:bg-[#F5F8FA]"
              >
                <ShoppingCart className="size-3.5" />
                Orders
              </Link>
            )}
            {can("menu:list") && (
              <Link
                href="/menu"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0F171A] px-4 text-xs font-semibold text-white shadow-2xs transition hover:opacity-90"
              >
                <BookOpen className="size-3.5" />
                Manage Menu
              </Link>
            )}
          </div>
        }
      />

      {isError && (
        <div className="rounded-2xl border border-destructive/30 bg-white px-4 py-3 text-sm text-destructive">
          Some restaurant data failed to load. Check your connection and try again.
        </div>
      )}

      {/* ─── Two-column Reference Workspace ─────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_290px]">
        {/* Main Left Column */}
        <div className="min-w-0 space-y-6">
          {/* 1. Hero Outlet Summary Card */}
          <section className="rounded-3xl border border-[#E2EBEE] bg-white p-6 shadow-2xs">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-[#DCF29B] text-xl font-extrabold text-[#2B4208]">
                  <Store className="size-7" />
                </div>
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-[#0F171A]">
                    {stats.tenantName}
                  </h2>
                  <p className="mt-0.5 text-sm text-[#64748B]">
                    Active Outlet · {stats.availableMenuCount} available products across {stats.categoryCount} categories
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {actions.slice(0, 3).map(({ href, label, icon: Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    title={label}
                    className="grid size-9 place-items-center rounded-full bg-[#F5F8FA] text-[#0F171A] transition hover:bg-[#DCF29B] hover:text-[#2B4208]"
                  >
                    <Icon className="size-4" />
                  </Link>
                ))}
              </div>
            </div>

            {/* 3-Column Bottom Metric Strip with Pastel Accent Bars */}
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-3">
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#64748B]">Total Orders</p>
                {isLoading ? (
                  <Skeleton className="h-7 w-16" />
                ) : (
                  <p className="text-2xl font-bold tracking-tight text-[#0F171A] tabular-nums">
                    {can("order:list") ? stats.orderCount : "—"}
                  </p>
                )}
                <div className="h-1.5 w-full rounded-full bg-[#F3AEAE]" />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#64748B]">Products</p>
                {isLoading ? (
                  <Skeleton className="h-7 w-16" />
                ) : (
                  <p className="text-2xl font-bold tracking-tight text-[#0F171A] tabular-nums">
                    {can("menu:list") ? stats.menuCount : "—"}
                  </p>
                )}
                <div className="h-1.5 w-full rounded-full bg-[#9CD8CB]" />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#64748B]">Team Members</p>
                {isLoading ? (
                  <Skeleton className="h-7 w-16" />
                ) : (
                  <p className="text-2xl font-bold tracking-tight text-[#0F171A] tabular-nums">
                    {can("user:list") ? stats.userCount : "—"}
                  </p>
                )}
                <div className="h-1.5 w-full rounded-full bg-[#DCF29B]" />
              </div>
            </div>
          </section>

          {/* 2. My Summary — 3 Pastel KPI Cards */}
          <SummaryPastelSection
            stats={stats}
            isLoading={isLoading}
            canTables={can("table:list")}
            canOrders={can("order:list")}
          />

          {/* 3. Analytics & Quick Shortcuts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {can("order:list") && (
              <div className="rounded-3xl border border-[#E2EBEE] bg-white p-6 shadow-2xs">
                {isLoading ? (
                  <Skeleton className="h-[220px] w-full rounded-2xl" />
                ) : (
                  <StackedBarChart
                    title="Orders by status"
                    segments={stats.orderStatusSegments}
                    emptyMessage="No orders yet"
                  />
                )}
              </div>
            )}

            {can("menu:list") && can("category:list") && (
              <div className="rounded-3xl border border-[#E2EBEE] bg-white p-6 shadow-2xs">
                {isLoading ? (
                  <Skeleton className="h-[220px] w-full rounded-2xl" />
                ) : (
                  <OrdersDonutChart
                    title="Products by category"
                    segments={stats.menusByCategorySegments}
                    centerLabel="Products"
                  />
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Live Feed Rail */}
        <aside className="space-y-4">
          <LiveFeedRail
            canTables={can("table:list")}
            canOrders={can("order:list")}
            canFeedback={can("feedback:list")}
          />
        </aside>
      </div>
    </div>
  )
}

function SummaryPastelSection({
  stats,
  isLoading,
  canTables,
  canOrders,
}: {
  stats: ReturnType<typeof useTenantDashboardStats>["stats"]
  isLoading: boolean
  canTables: boolean
  canOrders: boolean
}) {
  const { data: sessions = [], isLoading: sessionsLoading } = useActiveSessions()
  const { data: tables = [] } = useTables()

  const payingCount = sessions.filter((s) => s.status === "billing").length
  const openBillValue = sessions.reduce((sum, s) => sum + s.bill.totalAmount, 0)

  return (
    <section className="rounded-3xl border border-[#E2EBEE] bg-white p-6 shadow-2xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold tracking-tight text-[#0F171A]">My Summary</h2>
        <span className="rounded-full border border-[#E2EBEE] bg-[#F5F8FA] px-3 py-1 text-xs font-semibold text-[#334155]">
          Live · Today
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {/* Pastel Lime Card */}
        <Link
          href={canOrders ? "/order" : "/dashboard"}
          className="group flex min-h-[144px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl bg-[#DCF29B] p-4 text-[#2B4208] transition hover:-translate-y-0.5"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="min-w-0 text-sm font-bold leading-snug">
              Orders
              <br />
              Today
            </span>
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/75 text-[#0F171A] transition group-hover:bg-white">
              <ArrowUpRight className="size-3.5" />
            </span>
          </div>
          <div className="mt-4 flex items-end justify-between gap-2">
            <span className="truncate text-[11px] font-medium opacity-75">
              {stats.activeOrders} in kitchen
            </span>
            <span className="grid h-8 min-w-8 shrink-0 place-items-center rounded-full border border-[#2B4208]/20 bg-white/60 px-2 text-xs font-extrabold tabular-nums">
              {isLoading ? "…" : stats.ordersToday}
            </span>
          </div>
        </Link>

        {/* Pastel Mint Card */}
        <Link
          href={canTables ? "/tables" : "/dashboard"}
          className="group flex min-h-[144px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl bg-[#9CD8CB] p-4 text-[#0F3D36] transition hover:-translate-y-0.5"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="min-w-0 text-sm font-bold leading-snug">
              Occupied
              <br />
              Tables
            </span>
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/75 text-[#0F171A] transition group-hover:bg-white">
              <ArrowUpRight className="size-3.5" />
            </span>
          </div>
          <div className="mt-4 flex items-end justify-between gap-2">
            <span className="truncate text-[11px] font-medium opacity-80">
              {canTables ? formatIdr(openBillValue) : "Floor status"}
            </span>
            <span className="grid h-8 min-w-8 shrink-0 place-items-center rounded-full border border-[#0F3D36]/20 bg-white/60 px-2 text-xs font-extrabold tabular-nums">
              {sessionsLoading ? "…" : `${sessions.length}/${tables.length}`}
            </span>
          </div>
        </Link>

        {/* Pastel Coral Card */}
        <Link
          href={canTables ? "/tables" : "/order"}
          className="group flex min-h-[144px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl bg-[#F3AEAE] p-4 text-[#5C1919] transition hover:-translate-y-0.5"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="min-w-0 text-sm font-bold leading-snug">
              Awaiting
              <br />
              Payment
            </span>
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/75 text-[#0F171A] transition group-hover:bg-white">
              <ArrowUpRight className="size-3.5" />
            </span>
          </div>
          <div className="mt-4 flex items-end justify-between gap-2">
            <span className="truncate text-[11px] font-medium opacity-80">
              {payingCount > 0 ? "Tables ready to pay" : "All settled"}
            </span>
            <span className="grid h-8 min-w-8 shrink-0 place-items-center rounded-full border border-[#5C1919]/20 bg-white/60 px-2 text-xs font-extrabold tabular-nums">
              {sessionsLoading ? "…" : payingCount}
            </span>
          </div>
        </Link>
      </div>
    </section>
  )
}

function LiveFeedRail({
  canTables,
  canOrders,
  canFeedback,
}: {
  canTables: boolean
  canOrders: boolean
  canFeedback: boolean
}) {
  const { data: sessions = [] } = useActiveSessions()
  const { data: requests = [] } = useServiceRequests()
  const { data: feedbacksData } = useFeedbacks({ limit: 3 }, canFeedback)
  const feedbacks = feedbacksData?.items ?? []

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1">
        <span className="text-sm font-semibold text-[#0F171A]">
          Now active{" "}
          <span className="text-[#64748B] font-normal">({sessions.length})</span>
        </span>
        <div className="flex -space-x-2">
          {sessions.slice(0, 3).map((s) => (
            <span
              key={s.id}
              title={s.tableName}
              className="grid size-8 place-items-center rounded-full border-2 border-[#EFF5F7] bg-[#DCF29B] text-[11px] font-bold text-[#2B4208]"
            >
              {s.tableName.slice(0, 2).toUpperCase()}
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border border-[#E2EBEE] bg-white p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#0F171A]">Live Feed</h3>
          <Link
            href={canOrders ? "/order" : "/tables"}
            className="grid size-8 place-items-center rounded-full bg-[#F5F8FA] text-[#0F171A] hover:bg-[#EFF5F7]"
            title="View all activity"
          >
            <ArrowUpRight className="size-4" />
          </Link>
        </div>

        <div className="space-y-3">
          {/* Pending Service Requests */}
          {canOrders &&
            requests.slice(0, 3).map((req) => (
              <div
                key={req.id}
                className="flex items-start gap-3 rounded-2xl bg-[#FEF3C7]/60 p-3"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-[#92400E] shadow-2xs">
                  <BellRing className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#0F171A]">
                    {req.tableName} · {req.type.replace(/_/g, " ")}
                  </p>
                  {req.note && (
                    <p className="mt-0.5 truncate text-[11px] text-[#64748B]">
                      “{req.note}”
                    </p>
                  )}
                  <span className="mt-1.5 inline-flex rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#92400E]">
                    Pending request
                  </span>
                </div>
              </div>
            ))}

          {/* Active Table Sessions */}
          {canTables &&
            sessions.slice(0, 4).map((s) => (
              <Link
                key={s.id}
                href="/tables"
                className="flex items-start gap-3 rounded-2xl border border-[#E2EBEE] bg-[#F5F8FA]/60 p-3 transition hover:bg-[#F5F8FA]"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-[#0F171A] shadow-2xs">
                  <ReceiptText className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-bold text-[#0F171A]">
                      {s.tableName}
                    </p>
                    <span className="text-[11px] font-semibold tabular-nums text-[#0F171A]">
                      {formatIdr(s.bill.totalAmount)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">
                    {s.orderCount} order(s)
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span
                      className={
                        s.status === "billing"
                          ? "rounded-full bg-[#F3AEAE] px-2 py-0.5 text-[10px] font-semibold text-[#5C1919]"
                          : "rounded-full bg-[#DCF29B] px-2 py-0.5 text-[10px] font-semibold text-[#2B4208]"
                      }
                    >
                      {s.status === "billing" ? "Paying" : "Open"}
                    </span>
                  </div>
                </div>
              </Link>
            ))}

          {/* Latest Customer Feedbacks */}
          {feedbacks.map((fb) => (
            <Link
              key={fb.id}
              href="/feedbacks"
              className="flex items-start gap-3 rounded-2xl border border-[#E2EBEE] bg-white p-3 transition hover:bg-[#F5F8FA]"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#EFF5F7] text-base">
                {EMOJI_BY_RATING[fb.overallRating] ?? "🙂"}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-[#0F171A]">
                  {fb.customerName || "Guest"} {fb.tableName ? `· ${fb.tableName}` : ""}
                </p>
                {fb.comment && (
                  <p className="mt-0.5 truncate text-[11px] text-[#64748B]">
                    “{fb.comment}”
                  </p>
                )}
                <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#F5F8FA] px-2 py-0.5 text-[10px] font-semibold text-[#334155]">
                  <MessageSquareHeart className="size-3" />
                  Feedback {fb.overallRating}/5
                </span>
              </div>
            </Link>
          ))}

          {requests.length === 0 && sessions.length === 0 && feedbacks.length === 0 && (
            <div className="py-8 text-center text-xs text-[#64748B]">
              <Clock className="mx-auto mb-2 size-6 opacity-40" />
              No live table activity yet.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
