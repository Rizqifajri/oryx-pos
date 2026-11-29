"use client"

import { Filter } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useTenants } from "@/features/tenant/hooks/use-tenants"
import { useMe } from "@/features/auth/hooks/use-me"
import { getActiveTenantId } from "@/lib/api"

interface TenantFilterProps {
  value: string | null
  onChange: (tenantId: string | null) => void
  label?: string
  /** Let a master tenant pick between its outlets (only where the page's API supports it). */
  outlets?: boolean
}

export function TenantFilter({ value, onChange, label = "Filter by Tenant", outlets = false }: TenantFilterProps) {
  const { data: user } = useMe()
  const { data: tenants = [], isLoading, isError } = useTenants()

  // TENANT users: only a master outside any branch picks between its outlets.
  if (user?.scope === "TENANT") {
    if (!outlets || !user.branches?.length || getActiveTenantId() || !user.homeTenantId) return null
    return (
      <div className="flex items-center gap-2">
        <Filter className="h-4 w-4 text-muted-foreground" />
        <Select value={value || "all"} onValueChange={(val) => onChange(val === "all" ? null : val)}>
          <SelectTrigger className="w-48" aria-label={label}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All outlets</SelectItem>
            <SelectItem value={user.homeTenantId}>Main outlet</SelectItem>
            {user.branches.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="flex items-center gap-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-9 w-48" />
      </div>
    )
  }

  if (isError) {
    return null // Silently hide on error
  }

  return (
    <div className="flex items-center gap-2">
      <Filter className="h-4 w-4 text-muted-foreground" />
      <Select value={value || "all"} onValueChange={(val) => onChange(val === "all" ? null : val)}>
        <SelectTrigger className="w-48">
          <SelectValue placeholder={label} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Tenants</SelectItem>
          {tenants.map((tenant) => (
            <SelectItem key={tenant.id} value={tenant.id}>
              {tenant.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {value && (
        <Button variant="ghost" size="sm" onClick={() => onChange(null)}>
          Clear
        </Button>
      )}
    </div>
  )
}
