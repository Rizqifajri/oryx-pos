"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { ArrowRightLeft, Mail, Pencil, Plus, Store, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Pagination } from "@/features/report/components/report-table"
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

const PAGE_SIZE = 25

type StatusFilter = "all" | "active" | "invited" | "suspended"

export const statusOf = (u: User): Exclude<StatusFilter, "all"> =>
  u.status === "suspended" ? "suspended" : u.emailVerifiedAt ? "active" : "invited"

export const STATUS_BADGE: Record<Exclude<StatusFilter, "all">, { label: string; className: string } | null> = {
  active: null,
  invited: { label: "Invited", className: "bg-amber-50 text-amber-700 ring-amber-600/20" },
  suspended: { label: "Suspended", className: "bg-red-50 text-red-700 ring-red-600/20" },
}

/** "Main restaurant · Branch", or the Oryx team for platform accounts. */
export const outletLabel = (u: User) =>
  u.tenantName ? [u.parentTenantName, u.tenantName].filter(Boolean).join(" · ") : "Oryx team"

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
  const isMaster = me?.scope === "TENANT" && branches.length > 0
  // Platform admins see every tenant's staff at once; name each row's restaurant.
  const allTenants = me?.scope === "GLOBAL" && !tenantId
  const showOutlet = isMaster || allTenants
  const outletName = (user: User) =>
    allTenants ? outletLabel(user) : (branches.find((b) => b.id === user.tenantId)?.name ?? "Main outlet")

  const apiError = error as ApiError | null

  // shortcut: filters and paging run in the browser over the full list; move them to GET /users if a tenant passes a few hundred staff.
  const [search, setSearch] = useState("")
  const [roleFilter, setRoleFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [page, setPage] = useState(1)
  const roleNames = useMemo(() => [...new Set(users.map((u) => u.roleName))].sort(), [users])
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return users.filter(
      (u) =>
        (!q || `${u.name} ${u.email} ${allTenants ? outletLabel(u) : ""}`.toLowerCase().includes(q)) &&
        (roleFilter === "all" || u.roleName === roleFilter) &&
        (statusFilter === "all" || statusOf(u) === statusFilter),
    )
  }, [users, search, roleFilter, statusFilter, allTenants])
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  // Any filter change goes back to the first page.
  const filter = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setPage(1)
  }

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
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          value={search}
          onChange={(e) => filter(setSearch)(e.target.value)}
          placeholder={allTenants ? "Search name, email or restaurant" : "Search name or email"}
          aria-label="Search users"
          className="sm:max-w-64"
        />
        <Select value={roleFilter} onValueChange={filter(setRoleFilter)}>
          <SelectTrigger className="w-full sm:w-44" aria-label="Role">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            {roleNames.map((name) => (
              <SelectItem key={name} value={name}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={(v) => filter(setStatusFilter)(v as StatusFilter)}>
          <SelectTrigger className="w-full sm:w-36" aria-label="Status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="invited">Invited</SelectItem>
            <SelectItem value="suspended">Suspended</SelectItem>
          </SelectContent>
        </Select>
        <PermissionGuard permissions={PERMISSIONS.USER_MANAGE}>
          <Button size="sm" onClick={openAdd} className="sm:ml-auto">
            <Plus />
            Add User
          </Button>
        </PermissionGuard>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Name</th>
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Email</th>
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Role</th>
              {showOutlet && (
                <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">{allTenants ? "Restaurant" : "Outlet"}</th>
              )}
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Last sign-in</th>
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

            {!isLoading && !isError && filtered.length === 0 && (
              <tr>
                <td colSpan={showOutlet ? 6 : 5} className="px-4 py-8 text-center text-muted-foreground">
                  {users.length === 0 ? "No users found." : "No users match these filters."}
                </td>
              </tr>
            )}

            {pageRows.map((user) => {
              const role = roleOf(user.roleId)
              // Same rule as the API: no managing someone with more access, nor deleting yourself.
              const canEdit = !role || withinOwnAccess(role, me)
              const canDelete = canEdit && user.id !== me?.id
              return (
                <tr key={user.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-3 font-medium">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/users/${user.id}`} className="hover:underline">
                        {user.name}
                      </Link>
                      {STATUS_BADGE[statusOf(user)] && (
                        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset", STATUS_BADGE[statusOf(user)]!.className)}>
                          {STATUS_BADGE[statusOf(user)]!.label}
                        </span>
                      )}
                      {user.overrideCount > 0 && (
                        <span
                          className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-700 ring-1 ring-inset ring-violet-600/20"
                          title="Has personal permission exceptions on top of the role"
                        >
                          {user.overrideCount} exception{user.overrideCount === 1 ? "" : "s"}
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
                    <td className="px-4 py-3 text-muted-foreground">{outletName(user)}</td>
                  )}
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {user.lastLoginAt ? formatDate(user.lastLoginAt) : "Never"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      {isMaster &&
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
                      {isMaster && canDelete && (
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
      {filtered.length > PAGE_SIZE && (
        <Pagination page={page} limit={PAGE_SIZE} total={filtered.length} onPage={setPage} />
      )}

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
        description="This permanently deletes the account. Users with attendance records can't be deleted: open the user and suspend them instead."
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
