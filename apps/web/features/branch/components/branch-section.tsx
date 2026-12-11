"use client"

import { useState } from "react"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { toastApiError } from "@/lib/api-error"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { ConfirmationModal } from "@/components/confirmation-modals"
import { PermissionGuard } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { useHasPermission } from "@/features/auth/hooks/use-permissions"

import { type Branch, useBranches, useDeleteBranch, useUpdateBranch } from "../hooks/use-branches"
import { BranchFormDialog } from "./branch-form-dialog"

export function BranchSection() {
  const { data: branches = [], isLoading, error } = useBranches()
  const { mutate: deleteBranch, isPending: deleting } = useDeleteBranch()
  const { mutate: updateBranch } = useUpdateBranch()
  const { hasPermission: canManage } = useHasPermission(PERMISSIONS.BRANCH_MANAGE)

  const [formOpen, setFormOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<Branch | undefined>()
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)

  if (error) {
    return <p className="text-sm text-muted-foreground">{error.message}</p>
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        <PermissionGuard permissions={PERMISSIONS.BRANCH_MANAGE}>
          <Button size="sm" onClick={() => { setEditTarget(undefined); setFormOpen(true) }}>
            <Plus />
            Add Branch
          </Button>
        </PermissionGuard>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Name</th>
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Slug</th>
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">City</th>
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Guest orders</th>
              <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading &&
              Array.from({ length: 2 }).map((_, i) => (
                <tr key={i} className="border-b last:border-0">
                  <td className="px-4 py-3"><Skeleton className="h-4 w-40" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-4 w-28" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-4 w-24" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-4 w-16" /></td>
                  <td className="px-4 py-3 text-right"><Skeleton className="ml-auto h-7 w-16" /></td>
                </tr>
              ))}

            {!isLoading && branches.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                  No branches yet. Add one to start managing another outlet.
                </td>
              </tr>
            )}

            {branches.map((branch) => (
              <tr key={branch.id} className="border-b last:border-0 hover:bg-muted/30">
                <td className="px-4 py-3 font-medium">{branch.name}</td>
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{branch.slug}</td>
                <td className="px-4 py-3 text-muted-foreground">{branch.city ?? "—"}</td>
                <td className="px-4 py-3">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      role="switch"
                      className="size-4"
                      checked={branch.isOpen}
                      disabled={!canManage}
                      aria-label={`Accept guest orders at ${branch.name}`}
                      onChange={(e) =>
                        updateBranch(
                          { id: branch.id, name: branch.name, isOpen: e.target.checked },
                          { onError: (err) => toastApiError(err) },
                        )
                      }
                    />
                    <span className={branch.isOpen ? "text-emerald-600" : "text-muted-foreground"}>
                      {branch.isOpen ? "Open" : "Closed"}
                    </span>
                  </label>
                </td>
                <td className="px-4 py-3">
                  <PermissionGuard permissions={PERMISSIONS.BRANCH_MANAGE}>
                    <div className="flex justify-end gap-1">
                      <Button size="icon-sm" variant="ghost" onClick={() => { setEditTarget(branch); setFormOpen(true) }}>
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
            ))}
          </tbody>
        </table>
      </div>

      <BranchFormDialog open={formOpen} onOpenChange={setFormOpen} editTarget={editTarget} />

      <ConfirmationModal
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete branch"
        description="Only a branch with no staff, tables or orders can be deleted. Its roles and copied menu are removed with it."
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
