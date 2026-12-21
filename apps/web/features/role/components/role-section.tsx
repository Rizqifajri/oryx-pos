"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { toastApiError } from "@/lib/api-error"
import { Copy, Pencil, Plus, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ConfirmationModal } from "@/components/confirmation-modals"
import { PERMISSIONS } from "@/constants/permissions"
import { useHasAnyPermission } from "@/features/auth/hooks/use-permissions"
import { useMe } from "@/features/auth/hooks/use-me"

import type { ApiError } from "@/lib/api"

import { useRoles, useDeleteRole, useDuplicateRole, useRoleUsers } from "../hooks/use-roles"
import { RoleFormDialog } from "./role-form-dialog"
import { sortRoles, withinOwnAccess } from "../lib/access"
import type { RoleRecord } from "../types"

interface RoleSectionProps {
  tenantId?: string | null
}

export function RoleSection({ tenantId }: RoleSectionProps = {}) {
  const { data: rawRoles = [], isLoading, isError, error } = useRoles(tenantId)
  const roles = sortRoles(rawRoles)
  const { data: me } = useMe()
  const apiError = error as ApiError | null
  const { mutate: deleteRole, isPending: deleting } = useDeleteRole()
  const { hasPermission: canManage } = useHasAnyPermission(PERMISSIONS.ROLE_CREATE, PERMISSIONS.ROLE_MANAGE)

  const [formOpen, setFormOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<RoleRecord | undefined>()
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [usersOf, setUsersOf] = useState<RoleRecord | null>(null)
  const { mutate: duplicateRole, isPending: duplicating } = useDuplicateRole()

  function duplicate(role: RoleRecord) {
    duplicateRole(role.id, {
      onSuccess: (copy) => toast.success(`Created "${copy.name}". Edit it to rename or change permissions.`),
      onError: (e) => toastApiError(e, "Failed to duplicate role"),
    })
  }

  function openAdd() {
    setEditTarget(undefined)
    setFormOpen(true)
  }

  function openEdit(role: RoleRecord) {
    setEditTarget(role)
    setFormOpen(true)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        {canManage && (
          <Button size="sm" onClick={openAdd}>
            <Plus />
            Add Role
          </Button>
        )}
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Name</th>
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Scope</th>
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Permissions</th>
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Users</th>
              {canManage && (
                <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Actions</th>
              )}
            </tr>
          </thead>
          <tbody>
            {isLoading &&
              Array.from({ length: 3 }).map((_, i) => (
                <tr key={i} className="border-b last:border-0">
                  <td className="px-4 py-3"><Skeleton className="h-4 w-32" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-5 w-16 rounded-full" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-4 w-20" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-4 w-24" /></td>
                  {canManage && (
                    <td className="px-4 py-3 text-right"><Skeleton className="ml-auto h-7 w-16" /></td>
                  )}
                </tr>
              ))}

            {!isLoading && isError && (
              <tr>
                <td colSpan={canManage ? 5 : 4} className="px-4 py-8 text-center">
                  <p className="text-sm font-medium text-destructive">
                    {apiError?.statusCode === 403
                      ? "You don't have permission to view roles."
                      : (apiError?.message ?? "Failed to load roles.")}
                  </p>
                </td>
              </tr>
            )}

            {!isLoading && !isError && roles.length === 0 && (
              <tr>
                <td colSpan={canManage ? 5 : 4} className="px-4 py-8 text-center text-muted-foreground">
                  No roles found.
                </td>
              </tr>
            )}

            {roles.map((role) => (
              <tr key={role.id} className="border-b last:border-0 hover:bg-muted/30">
                <td className="px-4 py-3 font-medium">
                  {role.name}
                  {role.presetKey && (
                    <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                      Default
                    </span>
                  )}
                  {role.presetKey && role.presetDescription && (
                    <p className="mt-0.5 text-xs font-normal text-muted-foreground">
                      {role.presetDescription}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span className={
                    "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset " +
                    (role.scope === "GLOBAL"
                      ? "bg-purple-50 text-purple-700 ring-purple-600/20"
                      : "bg-blue-50 text-blue-700 ring-blue-600/20")
                  }>
                    {role.scope === "GLOBAL" ? "Global" : "Tenant"}
                  </span>
                </td>
                <td className="px-4 py-3 text-muted-foreground text-xs">
                  {role.permissions?.length ?? 0} granted
                </td>
                <td className="px-4 py-3 text-xs">
                  {role.userCount ? (
                    <button type="button" className="text-foreground underline-offset-4 hover:underline" onClick={() => setUsersOf(role)}>
                      {role.userCount} user{role.userCount === 1 ? "" : "s"}
                    </button>
                  ) : (
                    <span className="text-muted-foreground">None</span>
                  )}
                </td>
                {canManage && (
                  <td className="px-4 py-3">
                    {!withinOwnAccess(role, me) ? (
                      <p className="text-right text-xs text-muted-foreground">Above your access</p>
                    ) : (
                    <div className="flex items-center justify-end gap-1">
                      <Button size="icon-sm" variant="ghost" disabled={duplicating} onClick={() => duplicate(role)} title="Duplicate as a new role">
                        <Copy />
                        <span className="sr-only">Duplicate</span>
                      </Button>
                      {role.presetKey ? (
                        <span className="pl-1 text-xs text-muted-foreground">Managed by system</span>
                      ) : (
                      <>
                      <Button size="icon-sm" variant="ghost" onClick={() => openEdit(role)}>
                        <Pencil />
                        <span className="sr-only">Edit</span>
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleteTarget(role.id)}
                      >
                        <Trash2 />
                        <span className="sr-only">Delete</span>
                      </Button>
                      </>
                      )}
                    </div>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <RoleUsersDialog role={usersOf} onClose={() => setUsersOf(null)} />

      <RoleFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editTarget={editTarget}
        filterTenantId={tenantId}
      />

      <ConfirmationModal
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete role"
        description="This will permanently delete the role. Users assigned this role may lose access."
        confirmLabel="Delete"
        isPending={deleting}
        onConfirm={() => {
          if (deleteTarget) {
            deleteRole(deleteTarget, { onSuccess: () => setDeleteTarget(null), onError: (e) => toastApiError(e) })
          }
        }}
      />
    </div>
  )
}

function RoleUsersDialog({ role, onClose }: { role: RoleRecord | null; onClose: () => void }) {
  const { data: users = [], isLoading } = useRoleUsers(role?.id ?? null)
  return (
    <Dialog open={!!role} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Who has {role?.name}</DialogTitle>
          <DialogDescription>Open a user to give or remove single permissions for that person only.</DialogDescription>
        </DialogHeader>
        {isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <ul className="max-h-80 divide-y overflow-y-auto">
            {users.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <Link href={`/users/${u.id}`} className="min-w-0 truncate font-medium hover:underline">
                  {u.name}
                  <span className="ml-2 font-normal text-muted-foreground">{u.email}</span>
                </Link>
                {u.overrideCount > 0 && (
                  <span className="shrink-0 text-xs text-violet-700">{u.overrideCount} exception{u.overrideCount === 1 ? "" : "s"}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}
