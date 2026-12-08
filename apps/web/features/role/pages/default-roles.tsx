"use client"

import { useState } from "react"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { toastApiError } from "@/lib/api-error"

import { PageHeader } from "@/components/page-header"
import { AccessDenied } from "@/components/guards"
import { ConfirmationModal } from "@/components/confirmation-modals"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useMe } from "@/features/auth/hooks/use-me"

import { RoleFormDialog } from "../components/role-form-dialog"
import { useDeleteRolePreset, useRolePresets } from "../hooks/use-role-presets"
import type { RolePreset } from "../types"

const APPLIES_LABEL: Record<RolePreset["appliesTo"], string> = {
  all: "Every tenant",
  main: "Main tenants",
  branch: "Branches",
}

/** Super admins manage the default roles every tenant gets; saving updates every tenant's copy. */
export function DefaultRolesPage() {
  const { data: me } = useMe()
  const { data: presets = [], isLoading } = useRolePresets()
  const { mutate: remove, isPending: removing } = useDeleteRolePreset()
  // undefined = closed, null = adding, preset = editing
  const [editing, setEditing] = useState<RolePreset | null | undefined>(undefined)
  const [deleteKey, setDeleteKey] = useState<string | null>(null)

  if (me && me.scope !== "GLOBAL") return <AccessDenied message="Only super admins manage default roles." />

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Default Roles"
        description="Ready-made roles every tenant gets. Tenants can't edit them; saving here updates every tenant's copy right away."
        actions={
          <Button size="sm" onClick={() => setEditing(null)}>
            <Plus />
            Add Default Role
          </Button>
        }
      />

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Role</th>
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Applies to</th>
              <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Permissions</th>
              <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading &&
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i} className="border-b last:border-0">
                  <td colSpan={4} className="px-4 py-3"><Skeleton className="h-4 w-full" /></td>
                </tr>
              ))}
            {!isLoading && presets.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                  No default roles. Tenants only get their owner&apos;s Admin role.
                </td>
              </tr>
            )}
            {presets.map((p) => (
              <tr key={p.key} className="border-b last:border-0 hover:bg-muted/30">
                <td className="px-4 py-3">
                  <div className="font-medium">{p.name}</div>
                  {p.description && <div className="text-xs text-muted-foreground">{p.description}</div>}
                  <div className="font-mono text-xs text-muted-foreground">{p.key}</div>
                </td>
                <td className="px-4 py-3 text-muted-foreground">{APPLIES_LABEL[p.appliesTo]}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{p.permissions.length} granted</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <Button size="icon-sm" variant="ghost" onClick={() => setEditing(p)}>
                      <Pencil />
                      <span className="sr-only">Edit {p.name}</span>
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setDeleteKey(p.key)}
                    >
                      <Trash2 />
                      <span className="sr-only">Delete {p.name}</span>
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <RoleFormDialog
        open={editing !== undefined}
        onOpenChange={(open) => !open && setEditing(undefined)}
        preset={editing ?? null}
      />

      <ConfirmationModal
        open={!!deleteKey}
        onOpenChange={(open) => !open && setDeleteKey(null)}
        title="Delete default role"
        description="Tenants lose this role. Where staff still hold it, it stays for them as an ordinary custom role; unused copies are removed."
        confirmLabel="Delete"
        isPending={removing}
        onConfirm={() =>
          deleteKey &&
          remove(deleteKey, {
            onSuccess: () => setDeleteKey(null),
            onError: (e) => toastApiError(e),
          })
        }
      />
    </div>
  )
}
