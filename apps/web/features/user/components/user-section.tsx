"use client"

import { useState } from "react"
import { toast } from "sonner"
import { ArrowRightLeft, Mail, Pencil, Plus, Store, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { ConfirmationModal } from "@/components/confirmation-modals"
import { PermissionGuard } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { cn } from "@/lib/utils"
import type { ApiError } from "@/lib/api"
import { toastApiError } from "@/lib/api-error"
import { useRoles } from "@/features/role/hooks/use-roles"
import { withinOwnAccess } from "@/features/role/lib/access"
import { useMe } from "@/features/auth/hooks/use-me"
import { BranchAccessDialog } from "@/features/branch/components/branch-access-dialog"
import { MoveUserDialog } from "@/features/branch/components/move-user-dialog"

import { useUsers, useDeleteUser, useResendInvite } from "../hooks/use-users"
import { UserFormDialog } from "./user-form-dialog"
import type { User } from "../types"

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(iso))
}

interface UserSectionProps {
  tenantId?: string | null
}

export function UserSection({ tenantId }: UserSectionProps = {}) {
  const { data: users = [], isLoading, isError, error } = useUsers(tenantId)
  const { data: roles = [] } = useRoles(tenantId)
  const { mutate: deleteUser, isPending: deleting } = useDeleteUser()
  const { mutate: resendInvite, isPending: isResending } = useResendInvite()

  const [formOpen, setFormOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<User | undefined>()
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [accessTarget, setAccessTarget] = useState<User | null>(null)
  const [moveTarget, setMoveTarget] = useState<User | null>(null)

  // Master users see staff of every outlet; name each row's outlet.
  const { data: me } = useMe()
  const branches = me?.branches ?? []
  const showOutlet = me?.scope === "TENANT" && branches.length > 0
  const outletName = (tenantId: string) =>
    branches.find((b) => b.id === tenantId)?.name ?? "Main outlet"

  const apiError = error as ApiError | null

  function openAdd() {
    setEditTarget(undefined)
    setFormOpen(true)
  }

  function openEdit(user: User) {
    setEditTarget(user)
    setFormOpen(true)
  }

  function roleOf(roleId: string) {
    return roles.find((r) => r.id === roleId)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        <PermissionGuard permissions={PERMISSIONS.USER_MANAGE}>
          <Button size="sm" onClick={openAdd}>
            <Plus />
            Add User
          </Button>
        </PermissionGuard>
      </div>

      <div className="rounded-lg border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Name</th>
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Email</th>
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Role</th>
              {showOutlet && (
                <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Outlet</th>
              )}
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Created</th>
              <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading &&
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i} className="border-b last:border-0">
                  <td className="px-4 py-3"><Skeleton className="h-4 w-32" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-4 w-44" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-5 w-20 rounded-full" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-4 w-24" /></td>
                  <td className="px-4 py-3 text-right"><Skeleton className="ml-auto h-7 w-16" /></td>
                </tr>
              ))}

            {!isLoading && isError && (
              <tr>
                <td colSpan={showOutlet ? 6 : 5} className="px-4 py-8 text-center">
                  <p className="text-sm font-medium text-destructive">
                    {apiError?.statusCode === 403
                      ? "You don't have permission to view users."
                      : (apiError?.message ?? "Failed to load users.")}
                  </p>
                </td>
              </tr>
            )}

            {!isLoading && !isError && users.length === 0 && (
              <tr>
                <td colSpan={showOutlet ? 6 : 5} className="px-4 py-8 text-center text-muted-foreground">
                  No users found.
                </td>
              </tr>
            )}

            {users.map((user) => {
              const role = roleOf(user.roleId)
              // Same rule as the API: no managing someone with more access, nor deleting yourself.
              const canEdit = !role || withinOwnAccess(role, me)
              const canDelete = canEdit && user.id !== me?.id
              return (
                <tr key={user.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-3 font-medium">
                    <div className="flex items-center gap-2">
                      <span>{user.name}</span>
                      {user.emailVerifiedAt === null && (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">
                          Invited
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{user.email}</td>
                  <td className="px-4 py-3">
                    {role ? (
                      <span className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
                        role.scope === "GLOBAL"
                          ? "bg-purple-50 text-purple-700 ring-purple-600/20"
                          : "bg-blue-50 text-blue-700 ring-blue-600/20",
                      )}>
                        {role.name}
                        <span className="opacity-60">
                          {role.scope === "GLOBAL" ? "· Global" : "· Tenant"}
                        </span>
                      </span>
                    ) : user.roleName ? (
                      <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-600/20">
                        {user.roleName}
                      </span>
                    ) : (
                      <span className="text-muted-foreground text-xs font-mono">{user.roleId.slice(-8)}</span>
                    )}
                  </td>
                  {showOutlet && (
                    <td className="px-4 py-3 text-muted-foreground">{outletName(user.tenantId)}</td>
                  )}
                  <td className="px-4 py-3 text-muted-foreground text-xs">{formatDate(user.createdAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      {showOutlet &&
                        user.tenantId === me?.homeTenantId &&
                        role?.permissions?.some((p) => p.name === "branch:list") &&
                        !role.permissions.some((p) => p.name === "branch:manage") && (
                        <PermissionGuard permissions={PERMISSIONS.BRANCH_MANAGE}>
                          <Button size="icon-sm" variant="ghost" onClick={() => setAccessTarget(user)}>
                            <Store />
                            <span className="sr-only">Branch access</span>
                          </Button>
                        </PermissionGuard>
                      )}
                      {showOutlet && canDelete && (
                        <PermissionGuard permissions={PERMISSIONS.BRANCH_MANAGE}>
                          <Button size="icon-sm" variant="ghost" onClick={() => setMoveTarget(user)}>
                            <ArrowRightLeft />
                            <span className="sr-only">Move to another outlet</span>
                          </Button>
                        </PermissionGuard>
                      )}
                      {canEdit && user.emailVerifiedAt === null && (
                        <PermissionGuard permissions={PERMISSIONS.USER_MANAGE}>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            title="Resend invitation email"
                            disabled={isResending}
                            onClick={() =>
                              resendInvite(user.id, {
                                onSuccess: (res) => {
                                  if (res.emailSent) {
                                    toast.success(`Invitation resent to ${user.email}`)
                                  } else if (res.inviteUrl) {
                                    navigator.clipboard?.writeText(res.inviteUrl).catch(() => {})
                                    toast.success("Invite link copied to clipboard", {
                                      description: "Share this activation link with the staff member.",
                                      action: {
                                        label: "Copy Link",
                                        onClick: () => {
                                          navigator.clipboard?.writeText(res.inviteUrl!).catch(() => {})
                                        },
                                      },
                                      duration: 10000,
                                    })
                                  }
                                },
                                onError: (err) => toastApiError(err, "Failed to resend invite"),
                              })
                            }
                          >
                            <Mail />
                            <span className="sr-only">Resend invite</span>
                          </Button>
                        </PermissionGuard>
                      )}
                      {canEdit && (
                      <PermissionGuard permissions={PERMISSIONS.USER_MANAGE}>
                        <Button size="icon-sm" variant="ghost" onClick={() => openEdit(user)}>
                          <Pencil />
                          <span className="sr-only">Edit</span>
                        </Button>
                      </PermissionGuard>
                      )}
                      {canDelete && (
                      <PermissionGuard permissions={PERMISSIONS.USER_MANAGE}>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteTarget(user.id)}
                        >
                          <Trash2 />
                          <span className="sr-only">Delete</span>
                        </Button>
                      </PermissionGuard>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <UserFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editTarget={editTarget}
        // Editing loads the roles of the user's own outlet.
        filterTenantId={editTarget?.tenantId ?? tenantId}
      />

      <BranchAccessDialog user={accessTarget} onOpenChange={(open) => !open && setAccessTarget(null)} />
      <MoveUserDialog user={moveTarget} onOpenChange={(open) => !open && setMoveTarget(null)} />

      <ConfirmationModal
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete user"
        description="This will permanently delete the user account."
        confirmLabel="Delete"
        isPending={deleting}
        onConfirm={() => {
          if (deleteTarget) {
            deleteUser(deleteTarget, { onSuccess: () => setDeleteTarget(null), onError: (e) => toastApiError(e) })
          }
        }}
      />
    </div>
  )
}
