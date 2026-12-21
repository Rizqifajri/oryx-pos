"use client"

import { useState } from "react"
import Link from "next/link"
import { toastApiError } from "@/lib/api-error"
import { PageHeader } from "@/components/page-header"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { OutletFilter } from "@/features/report/components/report-filters"
import { useAdminRequests, useUpdateRequest } from "../hooks/use-admin-subscriptions"
import { formatDay, type RequestStatus } from "../types"
import { RequestStatusSelect } from "./admin-subscription-detail-page"

/** GLOBAL: the inbox of plan requests (the same ones emailed to the Oryx team). */
export function AdminRequestsPage() {
  const [status, setStatus] = useState<RequestStatus | "all">("new")
  const [tenantId, setTenantId] = useState<string | undefined>()
  const { data: all = [], isLoading } = useAdminRequests(status === "all" ? undefined : status)
  const data = tenantId ? all.filter((r) => r.tenantId === tenantId) : all
  const update = useUpdateRequest()

  return (
    <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6">
      <PageHeader
        title="Plan Requests"
        description="Sign-ups, upgrades and renewals. Contact the client, send the official invoice, then record it on the tenant's subscription."
        actions={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-end">
            <OutletFilter tenantId={tenantId} withBranch={false} onChange={(v) => setTenantId(v.tenantId)} />
            <Select value={status} onValueChange={(v) => setStatus(v as RequestStatus | "all")}>
              <SelectTrigger className="w-40 capitalize" aria-label="Status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {(["new", "contacted", "invoiced", "done", "rejected"] as const).map((s) => (
                  <SelectItem key={s} value={s} className="capitalize">
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />

      <div className="overflow-x-auto rounded-2xl border bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50 text-left text-muted-foreground">
              <th className="px-4 py-2.5 font-medium">Date</th>
              <th className="px-4 py-2.5 font-medium">Tenant</th>
              <th className="px-4 py-2.5 font-medium">Request</th>
              <th className="px-4 py-2.5 font-medium">Contact</th>
              <th className="px-4 py-2.5 font-medium">Message</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {isLoading &&
              Array.from({ length: 3 }).map((_, i) => (
                <tr key={i} className="border-b last:border-0">
                  <td colSpan={6} className="px-4 py-3">
                    <Skeleton className="h-4 w-full" />
                  </td>
                </tr>
              ))}
            {!isLoading && data.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                  No requests here.
                </td>
              </tr>
            )}
            {data.map((r) => (
              <tr key={r.id} className="border-b align-top last:border-0">
                <td className="px-4 py-3 whitespace-nowrap">{formatDay(r.createdAt)}</td>
                <td className="px-4 py-3">
                  {r.tenant ? (
                    <Link href={`/admin/subscriptions/${r.tenant.id}`} className="font-medium hover:underline">
                      {r.tenant.name}
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3">
                  {r.kind === "new" ? "Sign-up" : r.kind === "upgrade" ? "Upgrade" : "Renewal"}
                  <span className="block text-xs text-muted-foreground">
                    {r.plan.name} · {r.billingCycle === "yearly" ? "Yearly" : "Monthly"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {r.contactName}
                  <span className="block text-xs text-muted-foreground">
                    <a href={`mailto:${r.contactEmail}`} className="hover:underline">
                      {r.contactEmail}
                    </a>
                    {r.contactPhone && (
                      <>
                        {" · "}
                        <a href={`tel:${r.contactPhone}`} className="hover:underline">
                          {r.contactPhone}
                        </a>
                      </>
                    )}
                  </span>
                </td>
                <td className="max-w-xs px-4 py-3 text-xs whitespace-pre-line">{r.message ?? "—"}</td>
                <td className="px-4 py-3">
                  <RequestStatusSelect
                    value={r.status}
                    onChange={(next) =>
                      update.mutate({ id: r.id, status: next }, { onError: (err) => toastApiError(err) })
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
