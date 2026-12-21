"use client"

import { useState } from "react"
import { Popover } from "radix-ui"
import { Check, ChevronDown } from "lucide-react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

export type Option = { value: string; label: string }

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
  )
}
