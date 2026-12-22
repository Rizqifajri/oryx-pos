"use client"

import { useState, type FormEvent } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatRate, type Rates } from "@/lib/pricing"

import type { OpeningHours, OutletSettings, Weekday } from "../hooks/use-branches"

export const WEEKDAYS: { key: Weekday; label: string }[] = [
  { key: "mon", label: "Monday" },
  { key: "tue", label: "Tuesday" },
  { key: "wed", label: "Wednesday" },
  { key: "thu", label: "Thursday" },
  { key: "fri", label: "Friday" },
  { key: "sat", label: "Saturday" },
  { key: "sun", label: "Sunday" },
]

type DayDraft = { open: boolean; from: string; to: string }

const toDraft = (hours: OpeningHours | null) =>
  Object.fromEntries(
    WEEKDAYS.map(({ key }) => {
      const day = hours?.[key]
      return [key, { open: hours ? !!day : true, from: day?.open ?? "09:00", to: day?.close ?? "22:00" }]
    }),
  ) as Record<Weekday, DayDraft>

const pct = (bps: number | null) => (bps === null ? "" : String(bps / 100))
/** "" = inherit (null); otherwise a percentage 0–100 with up to two decimals, as basis points. */
function toBps(text: string): number | null | "invalid" {
  const t = text.trim().replace(",", ".")
  if (t === "") return null
  const n = Number(t)
  if (!Number.isFinite(n) || n < 0 || n > 100) return "invalid"
  return Math.round(n * 100)
}

interface Props {
  value: OutletSettings
  /** What applies when a rate is left empty (the main outlet's, or the 10% / 5% default). */
  inherited: Rates
  inheritedFrom: string
  onSave: (settings: OutletSettings) => void
  isPending?: boolean
  readOnly?: boolean
}

/** Phone, opening hours and tax / service rates of one outlet. */
export function OutletSettingsForm({ value, inherited, inheritedFrom, onSave, isPending, readOnly }: Props) {
  const [phone, setPhone] = useState(value.phone ?? "")
  const [showHours, setShowHours] = useState(value.openingHours !== null)
  const [days, setDays] = useState(() => toDraft(value.openingHours))
  const [tax, setTax] = useState(pct(value.taxBps))
  const [service, setService] = useState(pct(value.serviceBps))
  const [error, setError] = useState<string | null>(null)

  const setDay = (key: Weekday, patch: Partial<DayDraft>) => setDays((d) => ({ ...d, [key]: { ...d[key], ...patch } }))

  function submit(e: FormEvent) {
    e.preventDefault()
    const taxBps = toBps(tax)
    const serviceBps = toBps(service)
    if (taxBps === "invalid" || serviceBps === "invalid") {
      setError("Rates must be a percentage between 0 and 100.")
      return
    }
    setError(null)
    onSave({
      phone: phone.trim() || null,
      openingHours: showHours
        ? (Object.fromEntries(
            WEEKDAYS.map(({ key }) => [key, days[key].open ? { open: days[key].from, close: days[key].to } : null]),
          ) as OpeningHours)
        : null,
      taxBps,
      serviceBps,
    })
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <fieldset disabled={readOnly || isPending} className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="space-y-1 text-sm sm:col-span-1">
            <span className="font-medium">Phone</span>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. 0812 3456 7890" inputMode="tel" />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">Tax (%)</span>
            <Input
              value={tax}
              onChange={(e) => setTax(e.target.value)}
              inputMode="decimal"
              placeholder={`${formatRate(inherited.taxBps)} (${inheritedFrom})`}
            />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">Service charge (%)</span>
            <Input
              value={service}
              onChange={(e) => setService(e.target.value)}
              inputMode="decimal"
              placeholder={`${formatRate(inherited.serviceBps)} (${inheritedFrom})`}
            />
          </label>
        </div>
        <p className="-mt-3 text-xs text-muted-foreground">
          Leave a rate empty to use the {inheritedFrom}. New rates apply to orders placed from now on; open bills keep the
          rates their orders were placed with.
        </p>

        <div className="space-y-3">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="size-4" checked={showHours} onChange={(e) => setShowHours(e.target.checked)} />
            Show opening hours
          </label>
          {showHours && (
            <ul className="divide-y rounded-xl border">
              {WEEKDAYS.map(({ key, label }) => (
                <li key={key} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm">
                  <label className="flex w-32 items-center gap-2">
                    <input
                      type="checkbox"
                      className="size-4"
                      checked={days[key].open}
                      onChange={(e) => setDay(key, { open: e.target.checked })}
                    />
                    {label}
                  </label>
                  {days[key].open ? (
                    <div className="flex items-center gap-2">
                      <Input type="time" required value={days[key].from} onChange={(e) => setDay(key, { from: e.target.value })} className="w-28" aria-label={`${label} opens`} />
                      <span aria-hidden>–</span>
                      <Input type="time" required value={days[key].to} onChange={(e) => setDay(key, { to: e.target.value })} className="w-28" aria-label={`${label} closes`} />
                    </div>
                  ) : (
                    <span className="text-muted-foreground">Closed</span>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">
            Shown to guests on the table menu. Guest ordering is switched on and off with the Open / Closed switch.
          </p>
        </div>
      </fieldset>

      {error && <p className="text-sm text-destructive">{error}</p>}
      {!readOnly && (
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving…" : "Save outlet settings"}
        </Button>
      )}
    </form>
  )
}

/** "09:00–22:00", or "Closed" / "Not set". */
export const describeDay = (hours: OpeningHours | null, day: Weekday) =>
  !hours ? "Not set" : hours[day] ? `${hours[day]!.open}–${hours[day]!.close}` : "Closed"
