"use client"

import { useMemo, useState } from "react"
import { Search } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import type { MeResponse } from "@/features/auth/hooks/use-me"
import { usePermissions } from "@/features/permission/hooks/use-permissions"
import { GLOBAL_ONLY, groupPermissions, isPlatformPermission } from "@/features/role/lib/permission-groups"
import { toastApiError } from "@/lib/api-error"
import { cn } from "@/lib/utils"

import { useSetUserAccess } from "../hooks/use-users"
import type { UserAccess } from "../types"

type Effect = "grant" | "deny"

const SOURCE = {
  role: { label: "Role", className: "bg-muted text-muted-foreground" },
  grant: { label: "Added", className: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20" },
  deny: { label: "Removed", className: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20" },
}

interface Props {
  access: UserAccess
  me: MeResponse
  /** False when the caller may only look (own account, no user:manage, or the user has more access). */
  editable: boolean
  readOnlyReason?: string
}

/**
 * The user's permissions: what the role gives, plus personal exceptions. Ticking
 * a permission the role lacks adds it for this person; unticking one the role
 * has removes it for this person. A removal always wins.
 */
export function UserAccessPanel({ access, me, editable, readOnlyReason }: Props) {
  const { data: all = [], isLoading } = usePermissions()
  const { mutate: save, isPending } = useSetUserAccess(access.userId)
  const [query, setQuery] = useState("")
  // null = untouched, so the saved exceptions show until the user edits them.
  const [draft, setDraft] = useState<Map<string, Effect> | null>(null)
  const saved = useMemo(() => new Map(access.overrides.map((o) => [o.name, o.effect])), [access.overrides])
  const current = draft ?? saved

  // Platform accounts take platform permissions only; tenant staff never do.
  const visible = useMemo(
    () => all.filter((p) => (access.scope === "GLOBAL" ? isPlatformPermission(p.name) : !GLOBAL_ONLY.has(p.name))),
    [all, access.scope],
  )
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    return groupPermissions(visible)
      .map((g) => ({
        ...g,
        items: q ? g.items.filter((i) => `${g.label} ${i.label} ${i.name}`.toLowerCase().includes(q)) : g.items,
      }))
      .filter((g) => g.items.length > 0)
  }, [visible, query])

  const fromRole = (name: string) => access.rolePermissions.includes(name)
  const isOn = (name: string) => {
    const o = current.get(name)
    return o === "grant" || (fromRole(name) && o !== "deny")
  }
  // Same rule as the API: you can't give access you don't hold (platform admins are free on tenant staff).
  const callerHas = (name: string) =>
    (me.scope === "GLOBAL" && access.scope === "TENANT") || me.permissions.includes(name)

  function toggle(name: string) {
    const next = new Map(current)
    if (next.has(name)) next.delete(name)
    else next.set(name, fromRole(name) ? "deny" : "grant")
    setDraft(next)
  }

  const dirty =
    draft !== null && (draft.size !== saved.size || [...draft].some(([k, v]) => saved.get(k) !== v))
  const added = [...current.values()].filter((e) => e === "grant").length
  const removed = current.size - added

  function submit() {
    const idOf = new Map(all.map((p) => [p.name, p.id]))
    save(
      [...current].map(([name, effect]) => ({ permissionId: idOf.get(name)!, effect })),
      {
        onSuccess: () => {
          setDraft(null)
          toast.success("Access saved")
        },
        onError: (e) => toastApiError(e, "Failed to save access"),
      },
    )
  }

  if (isLoading) return <Skeleton className="h-64 w-full rounded-2xl" />

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border bg-white p-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 text-sm">
          <p>
            Role <span className="font-semibold">{access.roleName}</span> ·{" "}
            {visible.filter((p) => isOn(p.name)).length} permissions
            {added > 0 && <span className="text-emerald-700"> · {added} added</span>}
            {removed > 0 && <span className="text-red-700"> · {removed} removed</span>}
          </p>
          <p className="text-xs text-muted-foreground">
            {editable
              ? "Tick to add a permission for this person only, untick to remove one their role gives."
              : readOnlyReason}
          </p>
        </div>
        {editable && (
          <div className="flex gap-2">
            {current.size > 0 && (
              <Button variant="outline" size="sm" disabled={isPending} onClick={() => setDraft(new Map())}>
                Clear exceptions
              </Button>
            )}
            {dirty && (
              <Button variant="ghost" size="sm" disabled={isPending} onClick={() => setDraft(null)}>
                Undo
              </Button>
            )}
            <Button size="sm" disabled={!dirty || isPending} onClick={submit}>
              {isPending ? "Saving…" : "Save"}
            </Button>
          </div>
        )}
      </div>

      <div className="relative sm:max-w-xs">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find a permission"
          aria-label="Find a permission"
          className="pl-9"
        />
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => (
          <fieldset key={g.resource} className="min-w-0 rounded-2xl border bg-white p-4">
            <legend className="px-1 text-sm font-semibold">{g.label}</legend>
            <ul className="space-y-1">
              {g.items.map((item) => {
                const on = isOn(item.name)
                const source = current.get(item.name) ?? (fromRole(item.name) ? "role" : null)
                // Turning a permission off is always allowed; turning it on needs the caller to hold it.
                const locked = !editable || (!on && !callerHas(item.name))
                return (
                  <li key={item.name}>
                    <label
                      className={cn(
                        "flex items-start gap-2 rounded-lg px-1 py-1.5 text-sm",
                        locked ? "cursor-not-allowed opacity-70" : "cursor-pointer hover:bg-muted/50",
                      )}
                      title={locked && editable ? "You don't have this permission yourself" : item.hint}
                    >
                      <input
                        type="checkbox"
                        className="mt-0.5 size-4 shrink-0"
                        checked={on}
                        disabled={locked}
                        onChange={() => toggle(item.name)}
                      />
                      <span className="min-w-0 flex-1">
                        {item.label}
                        <span className="block truncate font-mono text-[11px] text-muted-foreground">{item.name}</span>
                      </span>
                      {source && (
                        <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium", SOURCE[source].className)}>
                          {SOURCE[source].label}
                        </span>
                      )}
                    </label>
                  </li>
                )
              })}
            </ul>
          </fieldset>
        ))}
        {groups.length === 0 && <p className="text-sm text-muted-foreground">No permissions match.</p>}
      </div>
    </div>
  )
}
