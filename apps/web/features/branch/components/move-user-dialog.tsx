"use client"

import { useState } from "react"
import { toast } from "sonner"
import { toastApiError } from "@/lib/api-error"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { useMe } from "@/features/auth/hooks/use-me"
import { useRoles } from "@/features/role/hooks/use-roles"
import { sortRoles, withinOwnAccess } from "@/features/role/lib/access"
import type { User } from "@/features/user/types"

import { useMoveUser } from "../hooks/use-branches"

const selectClass =
  "h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"

interface Props {
  user: User | null
  onOpenChange: (open: boolean) => void
}

/** Moves a staff member between the main outlet and its branches. */
export function MoveUserDialog({ user, onOpenChange }: Props) {
  const { data: me } = useMe()
  const [dest, setDest] = useState("")
  const [roleId, setRoleId] = useState("")
  const { data: currentRoles = [] } = useRoles(user?.tenantId ?? null)
  const { data: destRoles = [] } = useRoles(dest || null)
  const { mutate: move, isPending } = useMoveUser()

  const outlets = [
    ...(me?.homeTenantId ? [{ id: me.homeTenantId, name: "Main outlet" }] : []),
    ...(me?.branches ?? []),
  ].filter((o) => o.id !== user?.tenantId)

  // Same default role in the destination (Cashier → Cashier) unless one is picked.
  const currentPreset = currentRoles.find((r) => r.id === user?.roleId)?.presetKey
  const choices = dest ? sortRoles(destRoles.filter((r) => withinOwnAccess(r, me))) : []
  const matched = choices.find((r) => currentPreset && r.presetKey === currentPreset)?.id ?? ""
  const effectiveRole = roleId || matched

  function close(open: boolean) {
    if (!open) {
      setDest("")
      setRoleId("")
    }
    onOpenChange(open)
  }

  return (
    <Dialog open={!!user} onOpenChange={close}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Move {user?.name}</DialogTitle>
          <DialogDescription>
            They&apos;ll be signed out and work in the new outlet from their next sign-in.
          </DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="move-dest">Move to</FieldLabel>
            <select
              id="move-dest"
              className={selectClass}
              value={dest}
              onChange={(e) => {
                setDest(e.target.value)
                setRoleId("")
              }}
            >
              <option value="">Select an outlet</option>
              {outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </Field>
          {dest && (
            <Field>
              <FieldLabel htmlFor="move-role">Role there</FieldLabel>
              <select
                id="move-role"
                className={selectClass}
                value={effectiveRole}
                onChange={(e) => setRoleId(e.target.value)}
              >
                <option value="">Select a role</option>
                {choices.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                    {r.presetKey ? " (default)" : " (custom)"}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </FieldGroup>
        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button
            disabled={isPending || !dest || !effectiveRole || !user}
            onClick={() =>
              user &&
              move(
                { userId: user.id, tenantId: dest, roleId: effectiveRole },
                {
                  onSuccess: () => {
                    toast.success(`${user.name} moved`)
                    close(false)
                  },
                  onError: (e) => toastApiError(e),
                },
              )
            }
          >
            {isPending ? "Moving…" : "Move"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
