"use client"

import { useState } from "react"
import { toast } from "sonner"
import { toastApiError } from "@/lib/api-error"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { useMe } from "@/features/auth/hooks/use-me"
import type { User } from "@/features/user/types"

import { useSetUserBranchAccess, useUserBranchAccess } from "../hooks/use-branches"

interface Props {
  user: User | null
  onOpenChange: (open: boolean) => void
}

/** Picks the branches a main-outlet user may switch into. */
export function BranchAccessDialog({ user, onOpenChange }: Props) {
  const { data: me } = useMe()
  const { data: assigned, isLoading } = useUserBranchAccess(user?.id ?? null)
  const { mutate: save, isPending } = useSetUserBranchAccess()
  // null = untouched, so the saved assignment shows until the user edits it.
  const [edited, setEdited] = useState<string[] | null>(null)
  const selected = edited ?? assigned ?? []

  function toggle(id: string) {
    setEdited(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])
  }

  function close(open: boolean) {
    if (!open) setEdited(null)
    onOpenChange(open)
  }

  return (
    <Dialog open={!!user} onOpenChange={close}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Branch access · {user?.name}</DialogTitle>
          <DialogDescription>
            Applies to Area Manager (or any role with &quot;branch:list&quot;). Admin can enter every branch.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {isLoading && <Skeleton className="h-20 w-full" />}
          {!isLoading &&
            me?.branches.map((b) => (
              <label key={b.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4"
                  checked={selected.includes(b.id)}
                  onChange={() => toggle(b.id)}
                />
                {b.name}
              </label>
            ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button
            disabled={isPending || isLoading || !user}
            onClick={() =>
              user &&
              save(
                { userId: user.id, tenantIds: selected },
                {
                  onSuccess: () => {
                    toast.success("Branch access saved")
                    close(false)
                  },
                  onError: (e) => toastApiError(e),
                },
              )
            }
          >
            {isPending ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
