"use client"

import { useState } from "react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { Button } from "@/components/ui/button"
import { formatIdr } from "@/lib/format"
import type { PlatformReport } from "../types"

type MetricDef = { label: string; money?: boolean }
const PLATFORM_METRICS: Record<string, MetricDef> = {
  gmv: { label: "Sales", money: true },
  orders: { label: "Orders" },
  signups: { label: "New tenants" },
}
const formatCount = (n: number) => n.toLocaleString("id-ID")
// Axis ticks only ("3,5 M", "40 jt"): fits the axis; the tooltip keeps the full Rp amount.
const compactIdr = (cents: number) =>
  new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(cents / 100)

const shortDate = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(iso))

/** Daily bars with a metric switch. `metrics` keys are fields of each trend row. */
export function PlatformTrendChart({
  trend,
  metrics = PLATFORM_METRICS,
  title = "Platform activity",
}: {
  trend: ({ date: string } & Record<string, number | string>)[] | PlatformReport["trend"]
  metrics?: Record<string, MetricDef>
  title?: string
}) {
  const keys = Object.keys(metrics)
  const [picked, setMetric] = useState(keys[0]!)
  const metric = keys.includes(picked) ? picked : keys[0]!
  const { label, money } = metrics[metric]!
  const format = money ? formatIdr : formatCount
  const config: ChartConfig = { [metric]: { label, color: "var(--chart-1)" } }

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Metric">
          {keys.map((key) => (
            <Button
              key={key}
              size="sm"
              variant={key === metric ? "default" : "ghost"}
              aria-pressed={key === metric}
              onClick={() => setMetric(key)}
            >
              {metrics[key]!.label}
            </Button>
          ))}
        </div>
      </div>
      <ChartContainer config={config} className="mt-4 h-[240px] w-full">
        <BarChart data={trend as Record<string, unknown>[]} margin={{ left: 0, right: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="date" tickLine={false} axisLine={false} tickFormatter={shortDate} minTickGap={24} />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={48}
            allowDecimals={false}
            tickFormatter={(v: number) => (money ? compactIdr(v) : formatCount(v))}
          />
          <ChartTooltip
            cursor={false}
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) => shortDate(String(payload?.[0]?.payload?.date ?? ""))}
                formatter={(value) => `${label}: ${format(Number(value))}`}
              />
            }
          />
          <Bar dataKey={metric} fill={`var(--color-${metric})`} radius={4} />
        </BarChart>
      </ChartContainer>
    </div>
  )
}
