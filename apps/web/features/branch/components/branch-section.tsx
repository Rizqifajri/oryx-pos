"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { toastApiError } from "@/lib/api-error"

import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { ConfirmationModal } from "@/components/confirmation-modals"
import { PermissionGuard } from "@/components/guards"
import { SearchBar } from "@/components/search-bar"
import { PERMISSIONS } from "@/constants/permissions"
import { useMe } from "@/features/auth/hooks/use-me"
import { useHasPermission } from "@/features/auth/hooks/use-permissions"
import { useBranchSummary } from "@/features/dashboard/hooks/use-branch-summary"
import { formatIdr } from "@/lib/format"
import { cn } from "@/lib/utils"

import { type Branch, useBranches, useDeleteBranch, useUpdateBranch } from "../hooks/use-branches"
import { BranchFormDialog } from "./branch-form-dialog"

type StatusFilter = "all" | "open" | "closed" | "deactivated"

export const branchState = (b: Pick<Branch, "status" | "isOpen">): Exclude<StatusFilter, "all"> =>
  b.status === "deactivated" ? "deactivated" : b.isOpen ? "open" : "closed"

export const BRANCH_STATE_BADGE: Record<Exclude<StatusFilter, "all">, { label: string; className: string }> = {
  open: { label: "Open", className: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  closed: { label: "Closed", className: "bg-amber-50 text-amber-700 ring-amber-600/20" },
  deactivated: { label: "Deactivated", className: "bg-muted text-muted-foreground ring-foreground/10" },
}

export function BranchSection() {
  const { data: me } = useMe()
  const { data: branches = [], isLoading, error } = useBranches()
  const { data: summary = [] } = useBranchSummary()
  const { mutate: deleteBranch, isPending: deleting } = useDeleteBranch()
  const { mutate: updateBranch } = useUpdateBranch()
  const { hasPermission: canManage } = useHasPermission(PERMISSIONS.BRANCH_MANAGE)

  const [formOpen, setFormOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<Branch | undefined>()
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState<StatusFilter>("all")

  // Deactivated branches don't count toward the plan (the API counts the same way).
  const limit = me?.subscription?.limits.maxBranches ?? null
  const active = branches.filter((b) => b.status === "active").length
  const atLimit = limit !== null && active >= limit
  const stats = useMemo(() => new Map(summary.map((r) => [r.tenantId, r])), [summary])

  const rows = useMemo(() => {
    const q = search.toLowerCase()
    return branches.filter(
      (b) =>
        (!q || `${b.name} ${b.slug} ${b.city ?? ""}`.toLowerCase().includes(q)) &&
        (status === "all" || branchState(b) === status),
    )
  }, [branches, search, status])

  if (error) {
    return <p className="text-sm text-muted-foreground">{error.message}</p>
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 rounded-2xl border bg-white px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-semibold">{active}</span>
          {limit !== null ? ` of ${limit}` : ""} active branch{active === 1 ? "" : "es"}
          {limit !== null ? " on your plan" : " (no limit on your plan)"}
          {branches.length > active && (
            <span className="text-muted-foreground"> · {branches.length - active} deactivated</span>
          )}
        </p>
        {atLimit && (
          <Link href="/subscription" className="text-xs font-medium underline-offset-4 hover:underline">
            Upgrade for more branches →
          </Link>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchBar value={search} onSearch={setSearch} placeholder="Search name, slug or city" />
        <Select value={status} onValueChange={(v) => setStatus(v as StatusFilter)}>
          <SelectTrigger className="w-full sm:w-40" aria-label="Status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="closed">Closed</SelectItem>
            <SelectItem value="deactivated">Deactivated</SelectItem>
          </SelectContent>
        </Select>
        <PermissionGuard permissions={PERMISSIONS.BRANCH_MANAGE}>
          <Button
            size="sm"
            className="sm:ml-auto"
            disabled={atLimit}
            title={atLimit ? "Your plan's branch limit is reached" : undefined}
            onClick={() => {
              setEditTarget(undefined)
              setFormOpen(true)
            }}
          >
            <Plus />
            Add Branch
          </Button>
        </PermissionGuard>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[880px] text-sm">
          <thead>
            <tr className="border-b bg-muted/50 text-left text-muted-foreground">
              <th className="px-4 py-2.5 font-medium">Branch</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 text-right font-medium">Staff</th>
              <th className="px-4 py-2.5 text-right font-medium">Tables in use</th>
              <th className="px-4 py-2.5 text-right font-medium">Orders today</th>
              <th className="px-4 py-2.5 text-right font-medium">Revenue today</th>
              <th className="px-4 py-2.5 font-medium">Guest orders</th>
              <th className="px-4 py-2.5 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading &&
              Array.from({ length: 2 }).map((_, i) => (
                <tr key={i} className="border-b last:border-0">
                  <td colSpan={8} className="px-4 py-3">
                    <Skeleton className="h-4 w-full" />
                  </td>
                </tr>
              ))}

            {!isLoading && rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                  {branches.length === 0 ? "No branches yet. Add one to start managing another outlet." : "No branches match."}
                </td>
              </tr>
            )}

            {rows.map((branch) => {
              const s = stats.get(branch.id)
              const state = branchState(branch)
              const deactivated = branch.status === "deactivated"
              return (
                <tr key={branch.id} className={cn("border-b last:border-0 hover:bg-muted/30", deactivated && "text-muted-foreground")}>
                  <td className="px-4 py-3">
                    <Link href={`/branches/${branch.id}`} className="font-medium hover:underline">
                      {branch.name}
                    </Link>
                    <div className="text-xs text-muted-foreground">{[branch.city, branch.slug].filter(Boolean).join(" · ")}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", BRANCH_STATE_BADGE[state].className)}>
                      {BRANCH_STATE_BADGE[state].label}
                    </span>
                  </td>
                  {/* The summary only covers active outlets you can enter. */}
                  <td className="px-4 py-3 text-right tabular-nums">{s ? s.staffCount : "—"}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{s ? `${s.occupiedTables} / ${s.totalTables}` : "—"}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{s ? s.ordersToday : "—"}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{s ? formatIdr(s.revenueToday) : "—"}</td>
                  <td className="px-4 py-3">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        role="switch"
                        className="size-4"
                        checked={branch.isOpen}
                        disabled={!canManage || deactivated}
                        aria-label={`Accept guest orders at ${branch.name}`}
                        onChange={(e) =>
                          updateBranch({ id: branch.id, isOpen: e.target.checked }, { onError: (err) => toastApiError(err) })
                        }
                      />
                      <span className={branch.isOpen && !deactivated ? "text-emerald-600" : "text-muted-foreground"}>
                        {branch.isOpen && !deactivated ? "Open" : "Closed"}
                      </span>
                    </label>
                  </td>
                  <td className="px-4 py-3">
                    <PermissionGuard permissions={PERMISSIONS.BRANCH_MANAGE}>
                      <div className="flex justify-end gap-1">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => {
                            setEditTarget(branch)
                            setFormOpen(true)
                          }}
                        >
                          <Pencil />
                          <span className="sr-only">Edit</span>
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteTarget(branch.id)}
                        >
                          <Trash2 />
                          <span className="sr-only">Delete</span>
                        </Button>
                      </div>
                    </PermissionGuard>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <BranchFormDialog open={formOpen} onOpenChange={setFormOpen} editTarget={editTarget} />

      <ConfirmationModal
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete branch"
        description="Only a branch with no staff, tables or orders can be deleted. Its roles and copied menu are removed with it. To close a branch that has history, open it and deactivate it instead."
        confirmLabel="Delete"
        isPending={deleting}
        onConfirm={() => {
          if (deleteTarget) {
            deleteBranch(deleteTarget, {
              onSuccess: () => setDeleteTarget(null),
              onError: (e) => toastApiError(e),
            })
          }
        }}
      />
    </div>
  )
}
