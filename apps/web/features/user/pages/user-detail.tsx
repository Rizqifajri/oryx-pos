"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Tabs } from "radix-ui"
import { ArrowLeft, LogOut, Mail, Pencil, Play, Ban, Store, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { ConfirmationModal } from "@/components/confirmation-modals"
import { PermissionGuard } from "@/components/guards"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { PERMISSIONS } from "@/constants/permissions"
import { useMe } from "@/features/auth/hooks/use-me"
import { useHasAnyPermission } from "@/features/auth/hooks/use-permissions"
import { BranchAccessDialog } from "@/features/branch/components/branch-access-dialog"
import { useUserBranchAccess } from "@/features/branch/hooks/use-branches"
import { withinOwnPermissions } from "@/features/role/lib/access"
import type { ApiError } from "@/lib/api"
import { toastApiError } from "@/lib/api-error"
import { cn } from "@/lib/utils"

import { UserAccessPanel } from "../components/user-access-panel"
import { outletLabel, STATUS_BADGE, statusOf } from "../components/user-section"
import { UserFormDialog } from "../components/user-form-dialog"
import { useDeleteUser, useResendInvite, useUser, useUserAccess, useUserAction } from "../hooks/use-users"

const formatDateTime = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : "Never"

const CONFIRM = {
  suspend: {
    title: "Suspend user",
    description: "They are signed out everywhere and can't sign in until reactivated. Their orders and attendance history are kept.",
    label: "Suspend",
  },
  "sign-out": {
    title: "Sign out everywhere",
    description: "Ends every session on every device. They can sign in again straight away.",
    label: "Sign out",
  },
  delete: {
    title: "Delete user",
    description: "Permanently deletes the account. Users with attendance records can't be deleted: suspend them instead.",
    label: "Delete",
  },
} as const

const tabClass =
  "rounded-full px-4 py-1.5 text-sm font-medium text-muted-foreground data-[state=active]:bg-[#0F171A] data-[state=active]:text-white"

export function UserDetailPage({ id }: { id: string }) {
  const router = useRouter()
  const { data: me } = useMe()
  const { data: user, isLoading, error } = useUser(id)
  const { data: access } = useUserAccess(id)
  const { hasPermission: canManageUsers } = useHasAnyPermission(PERMISSIONS.USER_UPDATE)
  const { hasPermission: canDeleteUsers } = useHasAnyPermission(PERMISSIONS.USER_DELETE)
  const { mutate: act, isPending: acting } = useUserAction(id)
  const { mutate: remove, isPending: deleting } = useDeleteUser()
  const { mutate: resendInvite, isPending: resending } = useResendInvite()
  const [confirm, setConfirm] = useState<keyof typeof CONFIRM | null>(null)
  const [editing, setEditing] = useState(false)
  const [branchesOpen, setBranchesOpen] = useState(false)

  if (isLoading || !me) return <div className="p-6"><Skeleton className="h-64 w-full rounded-2xl" /></div>
  if (error || !user) {
    return (
      <div className="p-6 text-sm text-destructive">
        {(error as ApiError | null)?.message ?? "User not found."}{" "}
        <Link href="/users" className="underline">Back to users</Link>
      </div>
    )
  }

  const isSelf = user.id === me.id
  const status = statusOf(user)
  const badge = STATUS_BADGE[status]
  // Same rule as the API: no managing someone with more access (role + exceptions) than you.
  const aboveMe = access ? !withinOwnPermissions(access.permissions, access.scope, me) : false
  const canManage = canManageUsers && !aboveMe
  const readOnlyReason = isSelf
    ? "You can't change your own access."
    : aboveMe
      ? "This user has access you don't have, so you can only look."
      : "You need user management permission to change access."

  const outletName = outletLabel(user)
  const showBranches = me.scope === "TENANT" && me.branches.length > 0 && user.tenantId === me.homeTenantId

  function run(action: "suspend" | "reactivate" | "sign-out") {
    act(action, {
      onSuccess: () => {
        setConfirm(null)
        toast.success(action === "suspend" ? "User suspended" : action === "reactivate" ? "User reactivated" : "User signed out everywhere")
      },
      onError: (e) => toastApiError(e),
    })
  }

  return (
    <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6">
      <Link href="/users" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Users
      </Link>
      <PageHeader
        title={user.name}
        description={user.email}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {badge && (
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset", badge.className)}>
                {badge.label}
              </span>
            )}
            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-600/20">
              {user.roleName}
            </span>
          </div>
        }
      />

      <Tabs.Root defaultValue="profile" className="space-y-4">
        <Tabs.List className="inline-flex flex-wrap gap-1 rounded-full bg-white p-1 shadow-2xs" aria-label="User sections">
          <Tabs.Trigger value="profile" className={tabClass}>Profile</Tabs.Trigger>
          <Tabs.Trigger value="access" className={tabClass}>Access</Tabs.Trigger>
          {showBranches && <Tabs.Trigger value="branches" className={tabClass}>Branches</Tabs.Trigger>}
        </Tabs.List>

        <Tabs.Content value="profile" className="space-y-4">
          <dl className="grid gap-4 rounded-2xl border bg-white p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
            <Info label="Email">{user.email}</Info>
            <Info label="Role">{user.roleName}</Info>
            <Info label={me.scope === "GLOBAL" ? "Restaurant" : "Outlet"}>{outletName}</Info>
            <Info label="Status">{status === "invited" ? "Invited, not activated yet" : status === "suspended" ? "Suspended" : "Active"}</Info>
            <Info label="Last sign-in">{formatDateTime(user.lastLoginAt)}</Info>
            <Info label="Personal exceptions">{user.overrideCount > 0 ? `${user.overrideCount} (see Access)` : "None"}</Info>
          </dl>

          {canManage && (
            <div className="flex flex-col gap-2 rounded-2xl border bg-white p-4 sm:flex-row sm:flex-wrap sm:p-6">
              <Button variant="outline" onClick={() => setEditing(true)}>
                <Pencil /> Edit details & role
              </Button>
              {status === "invited" && (
                <Button
                  variant="outline"
                  disabled={resending}
                  onClick={() =>
                    resendInvite(user.id, {
                      onSuccess: (res) => {
                        if (res.emailSent) return toast.success(`Invitation resent to ${user.email}`)
                        if (res.inviteUrl) navigator.clipboard?.writeText(res.inviteUrl).catch(() => {})
                        toast.success("Invite link copied to clipboard")
                      },
                      onError: (e) => toastApiError(e, "Failed to resend invite"),
                    })
                  }
                >
                  <Mail /> Resend invite
                </Button>
              )}
              <Button variant="outline" onClick={() => setConfirm("sign-out")}>
                <LogOut /> Sign out everywhere
              </Button>
              {!isSelf &&
                (status === "suspended" ? (
                  <Button variant="outline" disabled={acting} onClick={() => run("reactivate")}>
                    <Play /> Reactivate
                  </Button>
                ) : (
                  <Button variant="outline" onClick={() => setConfirm("suspend")}>
                    <Ban /> Suspend
                  </Button>
                ))}
              {!isSelf && canDeleteUsers && (
                <Button variant="outline" className="text-destructive hover:text-destructive sm:ml-auto" onClick={() => setConfirm("delete")}>
                  <Trash2 /> Delete
                </Button>
              )}
            </div>
          )}
        </Tabs.Content>

        <Tabs.Content value="access">
          {access ? (
            <UserAccessPanel
              // Remount after a role change so the draft starts from the new role.
              key={access.roleId}
              access={access}
              me={me}
              editable={canManage && !isSelf}
              readOnlyReason={readOnlyReason}
            />
          ) : (
            <Skeleton className="h-64 w-full rounded-2xl" />
          )}
        </Tabs.Content>

        {showBranches && access && (
          <Tabs.Content value="branches">
            <BranchesTab
              permissions={access.permissions}
              branches={me.branches}
              userId={user.id}
              onEdit={() => setBranchesOpen(true)}
            />
          </Tabs.Content>
        )}
      </Tabs.Root>

      <UserFormDialog open={editing} onOpenChange={setEditing} editTarget={user} filterTenantId={user.tenantId} />
      <BranchAccessDialog user={branchesOpen ? user : null} onOpenChange={(open) => !open && setBranchesOpen(false)} />

      {confirm && (
        <ConfirmationModal
          open
          onOpenChange={(open) => !open && setConfirm(null)}
          title={CONFIRM[confirm].title}
          description={CONFIRM[confirm].description}
          confirmLabel={CONFIRM[confirm].label}
          variant={confirm === "sign-out" ? "default" : "destructive"}
          isPending={acting || deleting}
          onConfirm={() =>
            confirm === "delete"
              ? remove(user.id, {
                  onSuccess: () => {
                    toast.success("User deleted")
                    router.push("/users")
                  },
                  onError: (e) => {
                    setConfirm(null)
                    toastApiError(e)
                  },
                })
              : run(confirm)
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

function BranchesTab({
  permissions,
  branches,
  userId,
  onEdit,
}: {
  permissions: string[]
  branches: { id: string; name: string }[]
  userId: string
  onEdit: () => void
}) {
  const all = permissions.includes("branch:manage")
  const some = permissions.includes("branch:list")
  const { data: assigned = [], isLoading } = useUserBranchAccess(!all && some ? userId : null)

  return (
    <div className="space-y-3 rounded-2xl border bg-white p-4 sm:p-6">
      {all ? (
        <p className="text-sm">Can enter every branch (has full branch management).</p>
      ) : !some ? (
        <p className="text-sm text-muted-foreground">
          Works in their own outlet only. Give their role, or this person on the Access tab, &quot;Branches → View list&quot; to
          let them switch into chosen branches.
        </p>
      ) : (
        <>
          <p className="text-sm">Can switch into these branches:</p>
          {isLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : assigned.length === 0 ? (
            <p className="text-sm text-muted-foreground">None yet.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {branches
                .filter((b) => assigned.includes(b.id))
                .map((b) => (
                  <li key={b.id} className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-sm">
                    <Store className="size-3.5" /> {b.name}
                  </li>
                ))}
            </ul>
          )}
          <PermissionGuard permissions={PERMISSIONS.BRANCH_MANAGE}>
            <Button variant="outline" size="sm" onClick={onEdit}>
              Choose branches
            </Button>
          </PermissionGuard>
        </>
      )}
    </div>
  )
}
