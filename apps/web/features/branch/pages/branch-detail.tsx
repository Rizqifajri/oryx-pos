"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Tabs } from "radix-ui"
import { ArrowLeft, Ban, LogIn, Pencil, Play, Receipt, ShoppingCart, Table2, Trash2, Users, Wallet } from "lucide-react"
import { toast } from "sonner"

import { ConfirmationModal } from "@/components/confirmation-modals"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { PERMISSIONS } from "@/constants/permissions"
import { useHasPermission } from "@/features/auth/hooks/use-permissions"
import { StatCard } from "@/features/dashboard/components/stat-card"
import { STATUS_BADGE, statusOf } from "@/features/user/components/user-section"
import { switchActiveTenant, type ApiError } from "@/lib/api"
import { toastApiError } from "@/lib/api-error"
import { formatIdr } from "@/lib/format"
import { formatRate } from "@/lib/pricing"
import { cn } from "@/lib/utils"

import { BranchFormDialog } from "../components/branch-form-dialog"
import { BRANCH_STATE_BADGE, branchState } from "../components/branch-section"
import { describeDay, OutletSettingsForm, WEEKDAYS } from "../components/outlet-settings-form"
import { PushMenuButton } from "../components/push-menu-dialog"
import { useBranch, useBranchStatus, useDeleteBranch, useUpdateBranch } from "../hooks/use-branches"

const tabClass =
  "rounded-full px-4 py-1.5 text-sm font-medium text-muted-foreground data-[state=active]:bg-[#0F171A] data-[state=active]:text-white"

const formatDateTime = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : "Never"

const CONFIRM = {
  deactivate: {
    title: "Deactivate branch",
    description:
      "The branch closes for good but keeps its sales and staff history. Its staff are signed out and can't sign in, guests can't order, and it leaves the branch switcher. It no longer counts toward your plan. You can reactivate it later.",
    label: "Deactivate",
  },
  delete: {
    title: "Delete branch",
    description:
      "Permanently deletes the branch with its roles and copied menu. Only possible while it has no staff, tables or orders: deactivate it instead to keep its history.",
    label: "Delete",
  },
} as const

/** One branch: today's numbers, staff, menu sync and its own settings. */
export function BranchDetailPage({ id }: { id: string }) {
  const router = useRouter()
  const { data: branch, isLoading, error } = useBranch(id)
  const { hasPermission: canManage } = useHasPermission(PERMISSIONS.BRANCH_MANAGE)
  const status = useBranchStatus(id)
  const update = useUpdateBranch()
  const remove = useDeleteBranch()
  const [editing, setEditing] = useState(false)
  const [confirm, setConfirm] = useState<keyof typeof CONFIRM | null>(null)

  if (isLoading) return <div className="p-6"><Skeleton className="h-64 w-full rounded-2xl" /></div>
  if (error || !branch) {
    return (
      <div className="p-6 text-sm text-destructive">
        {(error as ApiError | null)?.message ?? "Branch not found."}{" "}
        <Link href="/branches" className="underline">Back to branches</Link>
      </div>
    )
  }

  const deactivated = branch.status === "deactivated"
  const state = BRANCH_STATE_BADGE[branchState(branch)]
  const s = branch.stats
  const busy = branch.openWork.openSessions + branch.openWork.activeOrders > 0

  function reactivate() {
    status.mutate("reactivate", {
      onSuccess: () => toast.success("Branch reactivated"),
      onError: (e) => toastApiError(e),
    })
  }

  return (
    <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6">
      <Link href="/branches" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Branches
      </Link>
      <PageHeader
        title={branch.name}
        description={[branch.address, branch.city, branch.province].filter(Boolean).join(", ") || branch.slug}
        actions={
          <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset", state.className)}>
            {state.label}
          </span>
        }
      />

      {deactivated && (
        <div className="rounded-2xl border bg-muted/40 px-4 py-3 text-sm">
          Deactivated on {formatDateTime(branch.deactivatedAt)}. Its staff can&apos;t sign in and guests can&apos;t order.
          {canManage && " Reactivate it to open it again (it counts toward your plan again)."}
        </div>
      )}

      {canManage && (
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {!deactivated && (
            <Button variant="outline" onClick={() => switchActiveTenant(branch.id)}>
              <LogIn /> Work in this branch
            </Button>
          )}
          <Button variant="outline" onClick={() => setEditing(true)}>
            <Pencil /> Edit details
          </Button>
          {!deactivated && (
            <Button
              variant="outline"
              disabled={update.isPending}
              onClick={() =>
                update.mutate(
                  { id: branch.id, isOpen: !branch.isOpen },
                  { onError: (e) => toastApiError(e) },
                )
              }
            >
              {branch.isOpen ? "Stop guest orders" : "Accept guest orders"}
            </Button>
          )}
          {deactivated ? (
            <Button variant="outline" disabled={status.isPending} onClick={reactivate}>
              <Play /> Reactivate
            </Button>
          ) : (
            <Button
              variant="outline"
              disabled={busy}
              title={busy ? "Close its open tables and orders first" : undefined}
              onClick={() => setConfirm("deactivate")}
            >
              <Ban /> Deactivate
            </Button>
          )}
          <Button variant="outline" className="text-destructive hover:text-destructive sm:ml-auto" onClick={() => setConfirm("delete")}>
            <Trash2 /> Delete
          </Button>
        </div>
      )}
      {canManage && !deactivated && busy && (
        <p className="-mt-3 text-xs text-muted-foreground">
          {branch.openWork.openSessions} open table{branch.openWork.openSessions === 1 ? "" : "s"} and{" "}
          {branch.openWork.activeOrders} unfinished order{branch.openWork.activeOrders === 1 ? "" : "s"}: finish them before
          deactivating.
        </p>
      )}

      {s && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard title="Revenue today" value={formatIdr(s.revenueToday)} description="Paid transactions" icon={Wallet} tone="lime" />
          <StatCard title="Revenue this month" value={formatIdr(s.revenueMonth)} description="Since the 1st" icon={Receipt} />
          <StatCard title="Orders today" value={s.ordersToday} description={`${s.activeOrders} still in progress`} icon={ShoppingCart} />
          <StatCard title="Tables in use" value={`${s.occupiedTables} / ${s.totalTables}`} description="Occupied now" icon={Table2} />
          <StatCard title="Staff" value={s.staffCount} description="Accounts in this branch" icon={Users} />
        </div>
      )}

      <Tabs.Root defaultValue="overview" className="space-y-4">
        <Tabs.List className="inline-flex flex-wrap gap-1 rounded-full bg-white p-1 shadow-2xs" aria-label="Branch sections">
          <Tabs.Trigger value="overview" className={tabClass}>Overview</Tabs.Trigger>
          {branch.staff && <Tabs.Trigger value="staff" className={tabClass}>Staff</Tabs.Trigger>}
          <Tabs.Trigger value="menu" className={tabClass}>Menu</Tabs.Trigger>
          {canManage && <Tabs.Trigger value="settings" className={tabClass}>Settings</Tabs.Trigger>}
        </Tabs.List>

        <Tabs.Content value="overview">
          <div className="grid gap-4 lg:grid-cols-2">
            <dl className="grid gap-4 rounded-2xl border bg-white p-4 sm:grid-cols-2 sm:p-6">
              <Info label="Phone">{branch.phone ?? "Not set"}</Info>
              <Info label="Slug">{branch.slug}</Info>
              <Info label="Tax on new orders">
                {formatRate(branch.rates.taxBps)}
                {branch.taxBps === null && <span className="text-muted-foreground"> (main outlet)</span>}
              </Info>
              <Info label="Service on new orders">
                {formatRate(branch.rates.serviceBps)}
                {branch.serviceBps === null && <span className="text-muted-foreground"> (main outlet)</span>}
              </Info>
              <Info label="Address">{[branch.address, branch.city, branch.province].filter(Boolean).join(", ") || "Not set"}</Info>
              <Info label="Created">{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(branch.createdAt))}</Info>
            </dl>
            <div className="rounded-2xl border bg-white p-4 sm:p-6">
              <h3 className="text-sm font-semibold">Opening hours</h3>
              <ul className="mt-2 divide-y text-sm">
                {WEEKDAYS.map((d) => (
                  <li key={d.key} className="flex justify-between py-1.5">
                    <span>{d.label}</span>
                    <span className="tabular-nums text-muted-foreground">{describeDay(branch.openingHours, d.key)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Tabs.Content>

        {branch.staff && (
          <Tabs.Content value="staff">
            <div className="overflow-x-auto rounded-2xl border bg-white">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b bg-muted/50 text-left text-muted-foreground">
                    <th className="px-4 py-2.5 font-medium">Name</th>
                    <th className="px-4 py-2.5 font-medium">Role</th>
                    <th className="px-4 py-2.5 font-medium">Last sign-in</th>
                  </tr>
                </thead>
                <tbody>
                  {branch.staff.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">
                        No staff in this branch yet. Add them from Users while working in this branch.
                      </td>
                    </tr>
                  )}
                  {branch.staff.map((u) => {
                    const badge = STATUS_BADGE[statusOf(u)]
                    return (
                      <tr key={u.id} className="border-b last:border-0">
                        <td className="px-4 py-3">
                          <Link href={`/users/${u.id}`} className="font-medium hover:underline">{u.name}</Link>
                          {badge && (
                            <span className={cn("ml-2 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset", badge.className)}>
                              {badge.label}
                            </span>
                          )}
                          <div className="text-xs text-muted-foreground">{u.email}</div>
                        </td>
                        <td className="px-4 py-3">{u.roleName}</td>
                        <td className="px-4 py-3 text-muted-foreground">{formatDateTime(u.lastLoginAt)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Tabs.Content>
        )}

        <Tabs.Content value="menu">
          <div className="space-y-4 rounded-2xl border bg-white p-4 sm:p-6">
            <dl className="grid gap-4 sm:grid-cols-4">
              <Info label="Items in this branch">{branch.menu.branchItems}</Info>
              <Info label="Copied from main">{branch.menu.fromMain}</Info>
              <Info label="Branch-only items">{branch.menu.branchItems - branch.menu.fromMain}</Info>
              <Info label="Main items not here">
                <span className={branch.menu.missingFromMain > 0 ? "text-amber-700" : undefined}>
                  {branch.menu.missingFromMain} of {branch.menu.mainItems}
                </span>
              </Info>
            </dl>
            <p className="text-sm text-muted-foreground">
              Pushing copies main menu items into branches and updates copies already there; each branch keeps its own
              availability.
            </p>
            {!deactivated && <PushMenuButton />}
          </div>
        </Tabs.Content>

        {canManage && (
          <Tabs.Content value="settings">
            <div className="rounded-2xl border bg-white p-4 sm:p-6">
              <OutletSettingsForm
                key={`${branch.id}-${branch.taxBps}-${branch.serviceBps}-${branch.phone}`}
                value={branch}
                // Shown for empty rates: what the branch gets from the main outlet.
                inherited={branch.rates}
                inheritedFrom="main outlet's rate"
                isPending={update.isPending}
                onSave={(settings) =>
                  update.mutate(
                    { id: branch.id, ...settings },
                    {
                      onSuccess: () => toast.success("Branch settings saved"),
                      onError: (e) => toastApiError(e, "Failed to save branch settings"),
                    },
                  )
                }
              />
            </div>
          </Tabs.Content>
        )}
      </Tabs.Root>

      <BranchFormDialog open={editing} onOpenChange={setEditing} editTarget={branch} />

      {confirm && (
        <ConfirmationModal
          open
          onOpenChange={(open) => !open && setConfirm(null)}
          title={CONFIRM[confirm].title}
          description={CONFIRM[confirm].description}
          confirmLabel={CONFIRM[confirm].label}
          variant="destructive"
          isPending={status.isPending || remove.isPending}
          onConfirm={() =>
            confirm === "delete"
              ? remove.mutate(branch.id, {
                  onSuccess: () => {
                    toast.success("Branch deleted")
                    router.push("/branches")
                  },
                  onError: (e) => {
                    setConfirm(null)
                    toastApiError(e)
                  },
                })
              : status.mutate("deactivate", {
                  onSuccess: () => {
                    setConfirm(null)
                    toast.success("Branch deactivated")
                  },
                  onError: (e) => {
                    setConfirm(null)
                    toastApiError(e)
                  },
                })
          }
        />
      )}
    </div>
  )
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="truncate text-sm font-medium">{children}</dd>
    </div>
  )
}
