"use client"

import { useState } from "react"
import Link from "next/link"
import { PageHeader } from "@/components/page-header"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useAdminSubscriptions } from "../hooks/use-admin-subscriptions"
import { StateBadge } from "../components/state-badge"
import { formatDay } from "../types"

type Filter = "all" | "trial" | "active" | "grace" | "read_only" | "none"

/** GLOBAL: every master tenant with its plan and subscription state. */
export function AdminSubscriptionsPage() {
  const { data = [], isLoading } = useAdminSubscriptions()
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<Filter>("all")

  const rows = data.filter((row) => {
    const q = query.trim().toLowerCase()
    if (q && !`${row.tenant.name} ${row.tenant.slug} ${row.tenant.city ?? ""}`.toLowerCase().includes(q)) return false
    const sub = row.subscription
    if (filter === "all") return true
    if (filter === "none") return !sub
    if (filter === "trial") return sub?.status === "trial" && sub.state === "active"
    if (filter === "active") return sub?.status !== "trial" && sub?.state === "active"
    return sub?.state === filter
  })

  return (
    <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6">
      <PageHeader
        title="Subscriptions"
        description="Plans, end dates and custom terms for every tenant. Branches use their main outlet's subscription."
      />

      <div className="flex flex-wrap gap-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search tenant…"
          className="max-w-xs"
        />
        <Select value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All states</SelectItem>
            <SelectItem value="trial">Trial</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="grace">Grace period</SelectItem>
            <SelectItem value="read_only">Read-only</SelectItem>
            <SelectItem value="none">No subscription</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-x-auto rounded-2xl border bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50 text-left text-muted-foreground">
              <th className="px-4 py-2.5 font-medium">Tenant</th>
              <th className="px-4 py-2.5 font-medium">Plan</th>
              <th className="px-4 py-2.5 font-medium">State</th>
              <th className="px-4 py-2.5 font-medium">Ends</th>
              <th className="px-4 py-2.5 font-medium">Subdomain</th>
              <th className="px-4 py-2.5 text-right font-medium">Open requests</th>
            </tr>
          </thead>
          <tbody>
            {isLoading &&
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i} className="border-b last:border-0">
                  <td colSpan={6} className="px-4 py-3">
                    <Skeleton className="h-4 w-full" />
                  </td>
                </tr>
              ))}
            {!isLoading && rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                  No tenants match.
                </td>
              </tr>
            )}
            {rows.map(({ tenant, plan, subscription, openRequests }) => (
              <tr key={tenant.id} className="border-b last:border-0 hover:bg-muted/30">
                <td className="px-4 py-3">
                  <Link href={`/admin/subscriptions/${tenant.id}`} className="font-medium hover:underline">
                    {tenant.name}
                  </Link>
                  <span className="block text-xs text-muted-foreground">
                    {tenant.slug}
                    {tenant.city ? ` · ${tenant.city}` : ""}
                  </span>
                </td>
                <td className="px-4 py-3">{plan?.name ?? "—"}</td>
                <td className="px-4 py-3">
                  {subscription ? (
                    <StateBadge state={subscription.state} status={subscription.status} />
                  ) : (
                    <span className="text-muted-foreground">None</span>
                  )}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {subscription ? (subscription.endsAt ? formatDay(subscription.endsAt) : "No end date") : "—"}
                </td>
                <td className="px-4 py-3">{subscription?.subdomain ?? "—"}</td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {openRequests > 0 ? (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                      {openRequests}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">0</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
