"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Loader2, QrCode, ShoppingBag, Store, Wallet } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ConfirmationModal } from "@/components/confirmation-modals"
import { StatCard } from "@/features/dashboard/components/stat-card"
import { PlatformTrendChart } from "@/features/dashboard/components/platform-trend-chart"
import { tenantKeys } from "@/features/tenant/hooks/use-tenants"
import { api, type ApiError } from "@/lib/api"
import { toastApiError } from "@/lib/api-error"
import { formatIdr } from "@/lib/format"
import { cn } from "@/lib/utils"
import { auditColumns } from "../pages/audit-log"
import { BreakdownCard } from "./breakdown-card"
import { DateRangeFilter } from "./report-filters"
import { card, formatDay, SOURCE_LABELS } from "./report-page"
import { type Column, Pagination, ReportTable } from "./report-table"
import { defaultRange, useFilters, useReport } from "../hooks/use-report"
import type { AuditReport, OutletRow, TenantHubReport } from "../types"

type OutletPatch = Partial<Pick<OutletRow, "name" | "slug" | "isOpen" | "address" | "city" | "province" | "country" | "businessType">>

/** PATCH/DELETE /tenants/:id work on a main restaurant or a branch (GLOBAL only). */
function useOutletMutations() {
  const qc = useQueryClient()
  // Reports, subscription detail and the tenant picker all show outlet names.
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["admin"] }), qc.invalidateQueries({ queryKey: tenantKeys.all() })])
  const update = useMutation<unknown, ApiError, { id: string; patch: OutletPatch }>({
    mutationFn: ({ id, patch }) => api.patch(`/tenants/${id}`, patch),
    onSuccess: refresh,
  })
  const remove = useMutation<unknown, ApiError, string>({
    mutationFn: (id) => api.delete(`/tenants/${id}`),
    onSuccess: refresh,
  })
  return { update, remove }
}

/** Tenant hub: report, profile, outlets and admin history for one main restaurant. */
export function TenantHub({ tenantId }: { tenantId: string }) {
  const [range, setRange] = useState(defaultRange(30))
  const { data, isLoading, error } = useReport<TenantHubReport>(`tenants/${tenantId}`, range)
  const main = data?.outlets.find((o) => o.id === tenantId)
  const t = data?.totals
  const qr = data?.bySource.find((s) => s.key === "qr")?.count ?? 0

  return (
    <div className="space-y-6">
      <section className={cn(card, "space-y-6")}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F171A]">Report</h2>
            <p className="text-sm text-muted-foreground">This restaurant and all its branches.</p>
          </div>
          <DateRangeFilter from={range.from} to={range.to} onChange={setRange} />
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard title="Sales" value={formatIdr(t?.total ?? 0)} description={`${t?.count ?? 0} transactions`} icon={Wallet} loading={isLoading} tone="lime" />
          <StatCard title="Orders" value={(t?.orders ?? 0).toLocaleString("id-ID")} description={`${formatIdr(t?.orderSales ?? 0)} excl. cancelled`} icon={ShoppingBag} loading={isLoading} />
          <StatCard title="QR orders" value={qr} description={SOURCE_LABELS.qr} icon={QrCode} loading={isLoading} tone="mint" />
          <StatCard title="Outlets" value={data?.outlets.length ?? 0} description={`${data?.outlets.filter((o) => o.isOpen).length ?? 0} open now`} icon={Store} loading={isLoading} />
        </div>
        <div className="grid gap-6 xl:grid-cols-3">
          <div className="min-w-0 rounded-3xl border border-[#E2EBEE] p-4 sm:p-6 xl:col-span-2">
            <PlatformTrendChart
              title="Per day"
              trend={data?.trend ?? []}
              metrics={{ gmv: { label: "Sales", money: true }, orders: { label: "Orders" } }}
            />
          </div>
          <BreakdownCard
            title="By payment method"
            valueLabel="payments"
            loading={isLoading}
            items={(data?.byMethod ?? []).map((m) => ({ ...m, label: m.key.toUpperCase() }))}
          />
        </div>
      </section>

      {main && <ProfilePanel tenant={main} />}
      <OutletsPanel outlets={data?.outlets ?? []} loading={isLoading} tenantId={tenantId} />
      <ActivityPanel tenantId={tenantId} />
    </div>
  )
}

const PROFILE_FIELDS: { key: keyof OutletPatch; label: string; placeholder?: string }[] = [
  { key: "name", label: "Name" },
  { key: "slug", label: "Slug (in every QR code)" },
  { key: "businessType", label: "Business type" },
  { key: "address", label: "Address" },
  { key: "city", label: "City" },
  { key: "province", label: "Province" },
  { key: "country", label: "Country (ISO-2)", placeholder: "ID" },
]

function ProfilePanel({ tenant }: { tenant: OutletRow }) {
  const { update } = useOutletMutations()
  const [draft, setDraft] = useState<OutletPatch>({})
  const value = (k: keyof OutletPatch) => String(draft[k] ?? tenant[k] ?? "")
  const dirty = Object.keys(draft).length > 0

  function save() {
    // Empty optional fields are cleared; name and slug are required by the API.
    const patch = Object.fromEntries(
      Object.entries(draft).map(([k, v]) => [k, v === "" && k !== "name" && k !== "slug" ? null : v]),
    ) as OutletPatch
    update.mutate(
      { id: tenant.id, patch },
      {
        onSuccess: () => {
          setDraft({})
          toast.success("Profile saved")
        },
        onError: (err) => toastApiError(err),
      },
    )
  }

  return (
    <section className={cn(card, "space-y-4")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#0F171A]">Profile</h2>
          <p className="text-sm text-muted-foreground">Changing the slug changes the URL in every printed QR code.</p>
        </div>
        <Button onClick={save} disabled={!dirty || update.isPending}>
          {update.isPending && <Loader2 className="size-4 animate-spin" />}
          Save profile
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PROFILE_FIELDS.map((f) => (
          <div key={f.key} className="flex flex-col gap-1">
            <label htmlFor={`profile-${f.key}`} className="text-xs font-medium text-muted-foreground">
              {f.label}
            </label>
            <Input
              id={`profile-${f.key}`}
              value={value(f.key)}
              placeholder={f.placeholder}
              onChange={(e) => setDraft({ ...draft, [f.key]: f.key === "country" ? e.target.value.toUpperCase() : e.target.value })}
            />
          </div>
        ))}
      </div>
    </section>
  )
}

function OutletsPanel({ outlets, loading, tenantId }: { outlets: OutletRow[]; loading: boolean; tenantId: string }) {
  const router = useRouter()
  const { update, remove } = useOutletMutations()
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)
  const [deleting, setDeleting] = useState<OutletRow | null>(null)

  function rename() {
    if (!editing) return
    update.mutate(
      { id: editing.id, patch: { name: editing.name.trim() } },
      { onSuccess: () => setEditing(null), onError: (err) => toastApiError(err) },
    )
  }

  function toggleOpen(o: OutletRow) {
    update.mutate(
      { id: o.id, patch: { isOpen: !o.isOpen } },
      {
        onSuccess: () => toast.success(o.isOpen ? `${o.name} closed to guest orders` : `${o.name} open for guest orders`),
        onError: (err) => toastApiError(err),
      },
    )
  }

  function confirmDelete() {
    if (!deleting) return
    const isMain = deleting.id === tenantId
    remove.mutate(deleting.id, {
      onSuccess: () => {
        toast.success(`${deleting.name} deleted`)
        setDeleting(null)
        if (isMain) router.push("/tenants")
      },
      // A branch with staff, tables or orders can't be deleted (409); say so plainly.
      onError: (err) => toastApiError(err, "Could not delete. Outlets with staff, tables or orders must be emptied first."),
    })
  }

  const columns: Column<OutletRow>[] = [
    {
      header: "Outlet",
      wrap: true,
      cell: (o) =>
        editing?.id === o.id ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              rename()
            }}
          >
            <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} aria-label="Outlet name" className="h-8 w-48" autoFocus />
            <Button size="sm" type="submit" disabled={editing.name.trim().length < 2 || update.isPending}>
              Save
            </Button>
            <Button size="sm" type="button" variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
          </form>
        ) : (
          <div>
            <span className="font-medium">{o.name}</span>
            <span className="block text-xs text-muted-foreground">
              {o.kind === "main" ? "Main restaurant" : "Branch"} · {[o.city, o.province].filter(Boolean).join(", ") || o.slug}
            </span>
          </div>
        ),
    },
    {
      header: "Guest orders",
      cell: (o) => (
        <Button size="sm" variant="outline" onClick={() => toggleOpen(o)} disabled={update.isPending} aria-pressed={o.isOpen}>
          <span className={cn("size-2 rounded-full", o.isOpen ? "bg-emerald-500" : "bg-slate-400")} />
          {o.isOpen ? "Open" : "Closed"}
        </Button>
      ),
    },
    { header: "Staff", align: "right", cell: (o) => o.staff },
    { header: "Tables", align: "right", cell: (o) => o.tables },
    { header: "Menu items", align: "right", cell: (o) => `${o.availableMenus} / ${o.menus}` },
    { header: "Orders", align: "right", cell: (o) => o.orders.toLocaleString("id-ID") },
    { header: "Sales", align: "right", cell: (o) => formatIdr(o.gmv) },
    { header: "Last order", cell: (o) => formatDay(o.lastOrderAt), className: "whitespace-nowrap" },
    {
      header: "Actions",
      cell: (o) => (
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={() => setEditing({ id: o.id, name: o.name })}>
            Rename
          </Button>
          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDeleting(o)}>
            Delete
          </Button>
        </div>
      ),
    },
  ]

  return (
    <section className={cn(card, "space-y-4")}>
      <div>
        <h2 className="text-base font-bold text-[#0F171A]">Outlets</h2>
        <p className="text-sm text-muted-foreground">The main restaurant and its branches. Orders and sales cover the report range above.</p>
      </div>
      <ReportTable columns={columns} rows={outlets} rowKey={(o) => o.id} loading={loading} minWidth={1000} empty="No outlets." />
      <ConfirmationModal
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        onConfirm={confirmDelete}
        isPending={remove.isPending}
        variant="destructive"
        title={deleting?.id === tenantId ? `Delete ${deleting?.name} and its account?` : `Delete branch ${deleting?.name}?`}
        description={
          deleting?.id === tenantId
            ? "This removes the whole restaurant account. It only works once every branch, user, table and order is gone. This cannot be undone."
            : "This removes the branch, its default roles and its copied menu. It only works when the branch has no staff, tables or orders. This cannot be undone."
        }
        confirmLabel="Delete"
      />
    </section>
  )
}

function ActivityPanel({ tenantId }: { tenantId: string }) {
  const [f, set] = useFilters({ ...defaultRange(30), tenantId, page: 1, limit: 10 })
  const { data, isFetching } = useReport<AuditReport>("/admin/audit-logs", f)
  return (
    <section className={cn(card, "space-y-4")}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-base font-bold text-[#0F171A]">Admin history</h2>
          <p className="text-sm text-muted-foreground">Changes platform admins made to this restaurant in the chosen range.</p>
        </div>
        <DateRangeFilter from={f.from} to={f.to} onChange={set} label="Changed between" />
      </div>
      <ReportTable columns={auditColumns.filter((c) => c.header !== "Restaurant")} rows={data?.rows ?? []} rowKey={(r) => r.id} loading={isFetching} empty="No admin changes yet." minWidth={640} />
      {data && data.total > f.limit && <Pagination page={f.page} limit={f.limit} total={data.total} onPage={(page) => set({ page })} />}
    </section>
  )
}
