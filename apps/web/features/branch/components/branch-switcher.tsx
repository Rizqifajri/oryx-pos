"use client"

import { Store } from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useMe } from "@/features/auth/hooks/use-me"
import { getActiveTenantId, switchActiveTenant } from "@/lib/api"

const MAIN = "main"

/** Lets a master-tenant user work inside one of its branches. */
export function BranchSwitcher() {
  const { data: me } = useMe()
  if (!me?.branches?.length) return null

  const active = getActiveTenantId() ?? MAIN

  return (
    <Select
      value={active}
      onValueChange={(value) => switchActiveTenant(value === MAIN ? null : value)}
    >
      <SelectTrigger
        size="sm"
        aria-label="Active branch"
        className="h-9 rounded-full border-[#E2EBEE] bg-white px-3.5 text-xs font-semibold text-[#0F171A] shadow-2xs"
      >
        <Store className="text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={MAIN}>Main outlet</SelectItem>
        {me.branches.map((b) => (
          <SelectItem key={b.id} value={b.id}>
            {b.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
