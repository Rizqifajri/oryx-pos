"use client"

import { Building2, ReceiptText, ShoppingCart, Wallet } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatIdr } from "@/lib/format"
import { switchActiveTenant } from "@/lib/api"
import { useBranchSummary } from "../hooks/use-branch-summary"
import { StatCard } from "./stat-card"

/** Totals across every outlet plus a side-by-side comparison, for master tenants. */
export function BranchesOverview() {
  const { data: rows = [], isLoading, isError } = useBranchSummary()

  const sum = (key: "revenueToday" | "revenueMonth" | "ordersToday" | "activeOrders") =>
    rows.reduce((total, r) => total + r[key], 0)
  const openCount = rows.filter((r) => r.isOpen).length
  // Main first, then branches by today's revenue.
  const sorted = [...rows].sort(
    (a, b) => Number(b.isMain) - Number(a.isMain) || b.revenueToday - a.revenueToday,
  )
  const maxRevenue = Math.max(1, ...rows.map((r) => r.revenueToday))

  return (
    <section className="space-y-4" aria-label="All outlets">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title="Revenue today" value={formatIdr(sum("revenueToday"))} description="All outlets" icon={Wallet} loading={isLoading} />
        <StatCard title="Revenue this month" value={formatIdr(sum("revenueMonth"))} description="All outlets" icon={ReceiptText} loading={isLoading} />
        <StatCard title="Orders today" value={sum("ordersToday")} description={`${sum("activeOrders")} still in progress`} icon={ShoppingCart} loading={isLoading} />
        <StatCard title="Outlets open" value={`${openCount}/${rows.length}`} description="Accepting guest orders" icon={Building2} loading={isLoading} />
      </div>

      <Card size="sm" className="shadow-sm">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Outlet comparison</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {isError ? (
            <p className="text-sm text-destructive">Outlet numbers failed to load.</p>
          ) : (
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Outlet</th>
                  <th className="py-2 pr-4 font-medium">Revenue today</th>
                  <th className="py-2 pr-4 text-right font-medium">This month</th>
                  <th className="py-2 pr-4 text-right font-medium">Orders today</th>
                  <th className="py-2 pr-4 text-right font-medium">Tables in use</th>
                  <th className="py-2 pr-4 text-right font-medium">Staff</th>
                  <th className="py-2 text-right font-medium"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {isLoading &&
                  Array.from({ length: 2 }).map((_, i) => (
                    <tr key={i} className="border-b last:border-0">
                      <td colSpan={7} className="py-3"><Skeleton className="h-4 w-full" /></td>
                    </tr>
                  ))}
                {sorted.map((r) => (
                  <tr key={r.tenantId} className="border-b last:border-0">
                    <td className="py-3 pr-4">
                      <div className="font-medium">{r.isMain ? `${r.name} (main)` : r.name}</div>
                      <div className={r.isOpen ? "text-xs text-muted-foreground" : "text-xs text-destructive"}>
                        {r.isOpen ? "Open" : "Closed to guest orders"}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      {/* Inline bar: today's revenue relative to the best outlet; the number carries the value. */}
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 rounded-full bg-muted" aria-hidden>
                          <div
                            className="h-2 rounded-full"
                            style={{ width: `${(r.revenueToday / maxRevenue) * 100}%`, background: "var(--chart-1)" }}
                          />
                        </div>
                        <span className="tabular-nums">{formatIdr(r.revenueToday)}</span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-right tabular-nums">{formatIdr(r.revenueMonth)}</td>
                    <td className="py-3 pr-4 text-right tabular-nums">
                      {r.ordersToday}
                      {r.activeOrders > 0 && <span className="text-muted-foreground"> · {r.activeOrders} active</span>}
                    </td>
                    <td className="py-3 pr-4 text-right tabular-nums">{r.occupiedTables}/{r.totalTables}</td>
                    <td className="py-3 pr-4 text-right tabular-nums">{r.staffCount}</td>
                    <td className="py-3 text-right">
                      {!r.isMain && (
                        <Button size="sm" variant="outline" onClick={() => switchActiveTenant(r.tenantId)}>
                          Open
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
