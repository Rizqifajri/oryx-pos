"use client"

import { Filter } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { SearchSelect } from "@/components/search-select"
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

/** Type to find a tenant (or outlet) in the list; Enter picks the first match. */
export function TenantFilter({ value, onChange, label = "Filter by Tenant", outlets = false }: TenantFilterProps) {
  const { data: user } = useMe()
  const { data: tenants = [], isLoading, isError } = useTenants()
  const pick = (v: string | undefined) => onChange(v ?? null)

  // TENANT users: only a master outside any branch picks between its outlets.
  if (user?.scope === "TENANT") {
    if (!outlets || !user.branches?.length || getActiveTenantId() || !user.homeTenantId) return null
    return (
      <div className="flex items-center gap-2">
        <Filter className="h-4 w-4 text-muted-foreground" />
        <SearchSelect
          label="Outlet"
          value={value ?? undefined}
          onChange={pick}
          allLabel="All outlets"
          className="w-48"
          options={[
            { value: user.homeTenantId, label: "Main outlet" },
            ...user.branches.map((b) => ({ value: b.id, label: b.name })),
          ]}
        />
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

  // Branches read "Main restaurant · Branch" so typing either name finds them.
  const nameOf = new Map(tenants.map((t) => [t.id, t.name]))
  const options = tenants
    .map((t) => ({
      value: t.id,
      label: t.parentTenantId ? `${nameOf.get(t.parentTenantId) ?? "Branch"} · ${t.name}` : t.name,
    }))
    .sort((a, b) => a.label.localeCompare(b.label))

  return (
    <div className="flex items-center gap-2">
      <Filter className="h-4 w-4 text-muted-foreground" />
      <SearchSelect label={label} value={value ?? undefined} onChange={pick} allLabel="All Tenants" className="w-56" options={options} />
      {value && (
        <Button variant="ghost" size="sm" onClick={() => onChange(null)}>
          Clear
        </Button>
      )}
    </div>
  )
}
