"use client"

import { useState } from "react"
import { Send } from "lucide-react"
import { toast } from "sonner"
import { toastApiError } from "@/lib/api-error"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useMe } from "@/features/auth/hooks/use-me"
import { useHasPermission } from "@/features/auth/hooks/use-permissions"
import { useMenusByTenant } from "@/features/menu/hooks/use-menus"
import { PERMISSIONS } from "@/constants/permissions"
import { getActiveTenantId } from "@/lib/api"

import { usePushMenu } from "../hooks/use-branches"

function Checklist({
  title,
  items,
  selected,
  onChange,
}: {
  title: string
  items: { id: string; label: string }[]
  selected: string[]
  onChange: (ids: string[]) => void
}) {
  const all = items.length > 0 && selected.length === items.length
  return (
    <fieldset className="space-y-2">
      <legend className="flex w-full items-center justify-between text-sm font-medium">
        {title}
        <button
          type="button"
          className="text-xs font-normal text-primary hover:underline"
          onClick={() => onChange(all ? [] : items.map((i) => i.id))}
        >
          {all ? "Clear" : "Select all"}
        </button>
      </legend>
      <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-md border p-2">
        {items.map((i) => (
          <label key={i.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4"
              checked={selected.includes(i.id)}
              onChange={() =>
                onChange(selected.includes(i.id) ? selected.filter((x) => x !== i.id) : [...selected, i.id])
              }
            />
            {i.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Copies chosen main-outlet menus (name, price, image, …) into chosen branches. */
export function PushMenuButton() {
  const { data: me } = useMe()
  const { hasPermission } = useHasPermission(PERMISSIONS.BRANCH_MANAGE)
  const [open, setOpen] = useState(false)
  const [menuIds, setMenuIds] = useState<string[]>([])
  const [branchIds, setBranchIds] = useState<string[]>([])
  const { data: menus = [] } = useMenusByTenant(open ? (me?.homeTenantId ?? "") : "")
  const { mutate: push, isPending } = usePushMenu()

  if (!me?.branches.length || !hasPermission || getActiveTenantId()) return null

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Send />
        Push to branches
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Push menu to branches</DialogTitle>
            <DialogDescription>
              Overwrites name, price, description, image and category on each branch&apos;s copy. Availability stays as each branch set it.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Checklist
              title={`Menus (${menuIds.length}/${menus.length})`}
              items={menus.map((m) => ({ id: m.id, label: m.name }))}
              selected={menuIds}
              onChange={setMenuIds}
            />
            <Checklist
              title="Branches"
              items={me.branches.map((b) => ({ id: b.id, label: b.name }))}
              selected={branchIds}
              onChange={setBranchIds}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button
              disabled={isPending || menuIds.length === 0 || branchIds.length === 0}
              onClick={() =>
                push(
                  { menuIds, branchIds },
                  {
                    onSuccess: ({ created, updated }) => {
                      toast.success(`Pushed: ${updated} updated, ${created} added`)
                      setOpen(false)
                      setMenuIds([])
                      setBranchIds([])
                    },
                    onError: (e) => toastApiError(e),
                  },
                )
              }
            >
              {isPending ? "Pushing…" : "Push"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
