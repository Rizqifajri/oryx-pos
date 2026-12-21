"use client"

import { useState, type ReactNode } from "react"
import { Popover } from "radix-ui"
import { Check, ChevronDown, Download } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PERMISSIONS } from "@/constants/permissions"
import { useHasPermission } from "@/features/auth/hooks/use-permissions"
import { useTenants } from "@/features/tenant/hooks/use-tenants"
import { toastApiError } from "@/lib/api-error"
import { cn } from "@/lib/utils"
import type { ApiError } from "@/lib/api"
import { defaultRange, downloadReportCsv, isoDay, MAX_RANGE_DAYS, shiftDay, type ReportParams } from "../hooks/use-report"

export function FilterBar({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-3 rounded-3xl border border-[#E2EBEE] bg-white p-4 shadow-2xs">
      {children}
    </div>
  )
}

function Labeled({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    // Full width on phones, natural width beside other filters from sm up.
    <div className="flex w-full min-w-0 flex-col gap-1 sm:w-auto">
      <label htmlFor={htmlFor} className="text-xs font-medium text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  )
}

const PRESETS = [
  { label: "7d", days: 7 },
  { label: "30d", days: 30 },
]

const clampDay = (day: string, min: string, max: string) => (day < min ? min : day > max ? max : day)

/**
 * Required created-at range. Both ends always hold a date and stay within one
 * month of each other (the API's cap): moving one end drags the other along.
 */
export function DateRangeFilter({
  from,
  to,
  onChange,
  label = "Created between",
}: {
  from: string
  to: string
  onChange: (range: { from: string; to: string }) => void
  label?: string
}) {
  const today = isoDay(0)
  const monthStart = `${today.slice(0, 8)}01`
  const span = MAX_RANGE_DAYS - 1
  return (
    <Labeled label={label} htmlFor="range-from">
      <div className="flex flex-wrap items-center gap-2">
        {/* Stacked on a phone (a native date field needs ~150px to show the year), side by side from sm. */}
        <div className="grid w-full gap-2 sm:flex sm:w-auto sm:items-center">
          <Input
            id="range-from"
            type="date"
            required
            value={from}
            max={to}
            aria-label="From"
            className="text-sm sm:w-40"
            onChange={(e) => {
              const next = e.target.value
              if (next) onChange({ from: next, to: clampDay(to, next, clampDay(shiftDay(next, span), next, today)) })
            }}
          />
          <span className="hidden text-muted-foreground sm:inline" aria-hidden>
            –
          </span>
          <Input
            type="date"
            required
            value={to}
            min={from}
            max={today}
            aria-label="To"
            className="text-sm sm:w-40"
            onChange={(e) => {
              const next = e.target.value
              if (next) onChange({ from: clampDay(from, shiftDay(next, -span), next), to: next })
            }}
          />
        </div>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Quick ranges">
          {PRESETS.map((p) => (
            <Button key={p.label} type="button" size="sm" variant="ghost" onClick={() => onChange(defaultRange(p.days))}>
              {p.label}
            </Button>
          ))}
          <Button type="button" size="sm" variant="ghost" onClick={() => onChange({ from: monthStart, to: today })}>
            This month
          </Button>
          <span className="self-center text-xs text-muted-foreground">Up to 1 month</span>
        </div>
      </div>
    </Labeled>
  )
}

export type Option = { value: string; label: string }

export function FilterSelect({
  label,
  value,
  onChange,
  options,
  allLabel = "All",
  className = "w-full sm:w-44",
}: {
  label: string
  value: string | undefined
  onChange: (value: string | undefined) => void
  options: Option[]
  allLabel?: string
  className?: string
}) {
  return (
    <Labeled label={label}>
      <Select value={value ?? "all"} onValueChange={(v) => onChange(v === "all" ? undefined : v)}>
        <SelectTrigger className={className} aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{allLabel}</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Labeled>
  )
}

const MAX_SHOWN = 50

/**
 * A select with a search box, for lists too long to scroll (every restaurant
 * on the platform). Enter picks the first match; Escape closes.
 */
export function SearchSelect({
  label,
  value,
  onChange,
  options,
  allLabel = "All",
  className = "w-full sm:w-52",
}: {
  label: string
  value: string | undefined
  onChange: (value: string | undefined) => void
  options: Option[]
  allLabel?: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const selected = options.find((o) => o.value === value)
  const q = query.trim().toLowerCase()
  const matches = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options
  const shown = matches.slice(0, MAX_SHOWN)

  function pick(next: string | undefined) {
    onChange(next)
    setOpen(false)
    setQuery("")
  }

  const option = (key: string, text: string, isSelected: boolean, onPick: () => void) => (
    <li key={key}>
      <button
        type="button"
        role="option"
        aria-selected={isSelected}
        onClick={onPick}
        className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted"
      >
        <span className="truncate">{text}</span>
        {isSelected && <Check className="size-4 shrink-0" />}
      </button>
    </li>
  )

  return (
    <Labeled label={label}>
      <Popover.Root
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setQuery("")
        }}
      >
        <Popover.Trigger asChild>
          <button
            type="button"
            // Radix adds aria-haspopup, aria-expanded and aria-controls.
            aria-label={`${label}: ${selected?.label ?? allLabel}`}
            className={cn(
              "flex h-8 items-center justify-between gap-1.5 rounded-lg border border-input bg-transparent py-2 pr-2 pl-2.5 text-sm whitespace-nowrap outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
              className,
            )}
          >
            <span className="truncate">{selected?.label ?? allLabel}</span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            className="z-50 w-(--radix-popover-trigger-width) min-w-64 rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10"
          >
            <Input
              autoFocus
              value={query}
              placeholder={`Search ${options.length.toLocaleString("id-ID")}…`}
              aria-label={`Search ${label.toLowerCase()}`}
              className="text-sm"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && shown[0]) {
                  e.preventDefault()
                  pick(shown[0].value)
                }
              }}
            />
            <ul role="listbox" aria-label={label} className="mt-1 max-h-64 overflow-y-auto">
              {!q && option("all", allLabel, !value, () => pick(undefined))}
              {shown.map((o) => option(o.value, o.label, o.value === value, () => pick(o.value)))}
              {shown.length === 0 && <li className="px-2 py-1.5 text-sm text-muted-foreground">No match for “{query}”</li>}
            </ul>
            {matches.length > MAX_SHOWN && (
              <p className="border-t px-2 pt-1.5 pb-1 text-xs text-muted-foreground">
                Showing {MAX_SHOWN} of {matches.length.toLocaleString("id-ID")}. Type to narrow down.
              </p>
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </Labeled>
  )
}

export function SearchFilter({ value, onChange, placeholder = "Search…" }: { value?: string; onChange: (v: string | undefined) => void; placeholder?: string }) {
  return (
    <Labeled label="Search" htmlFor="report-search">
      <Input
        id="report-search"
        value={value ?? ""}
        placeholder={placeholder}
        className="w-full sm:w-52"
        onChange={(e) => onChange(e.target.value || undefined)}
      />
    </Labeled>
  )
}

/** Restaurant (main tenant, with all branches) and optionally one of its outlets. */
export function OutletFilter({
  tenantId,
  branchId,
  onChange,
  withBranch = true,
}: {
  tenantId?: string
  branchId?: string
  onChange: (v: { tenantId?: string; branchId?: string }) => void
  withBranch?: boolean
}) {
  const { data: tenants = [] } = useTenants()
  const mains = tenants.filter((t) => !t.parentTenantId).sort((a, b) => a.name.localeCompare(b.name))
  const branches = tenants.filter((t) => t.parentTenantId === tenantId)
  return (
    <>
      <SearchSelect
        label="Restaurant"
        value={tenantId}
        allLabel="All restaurants"
        options={mains.map((t) => ({ value: t.id, label: t.name }))}
        onChange={(v) => onChange({ tenantId: v, branchId: undefined })}
      />
      {withBranch && tenantId && branches.length > 0 && (
        <FilterSelect
          label="Outlet"
          value={branchId}
          allLabel="All outlets"
          options={[{ value: tenantId, label: "Main outlet" }, ...branches.map((b) => ({ value: b.id, label: b.name }))]}
          onChange={(v) => onChange({ tenantId, branchId: v })}
        />
      )}
    </>
  )
}

export function ExportButton({ path, params }: { path: string; params: ReportParams }) {
  const { hasPermission: canExport } = useHasPermission(PERMISSIONS.REPORT_EXPORT)
  const [busy, setBusy] = useState(false)
  async function run() {
    setBusy(true)
    try {
      const truncated = await downloadReportCsv(path, params)
      if (truncated) toast.warning("Only the first 10,000 rows were exported. Narrow the date range for the rest.")
    } catch (error) {
      toastApiError(error as ApiError, "Export failed")
    } finally {
      setBusy(false)
    }
  }
  if (!canExport) return null
  return (
    <Button variant="outline" onClick={run} disabled={busy} className="w-full sm:ml-auto sm:w-auto">
      <Download className="size-4" />
      {busy ? "Exporting…" : "Export CSV"}
    </Button>
  )
}
