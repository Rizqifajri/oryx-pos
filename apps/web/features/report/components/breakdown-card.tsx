import { Skeleton } from "@/components/ui/skeleton"
import { formatIdr } from "@/lib/format"

export type BreakdownItem = { key: string; label?: string; count: number; total?: number }

/** Share of each group, as a bar of its count, with an optional money total. */
export function BreakdownCard({ title, items, loading, valueLabel = "count" }: { title: string; items: BreakdownItem[]; loading?: boolean; valueLabel?: string }) {
  const max = Math.max(1, ...items.map((i) => i.count))
  return (
    <div className="rounded-3xl border border-[#E2EBEE] bg-white p-6 shadow-2xs">
      <h3 className="text-sm font-semibold">{title}</h3>
      {loading ? (
        <Skeleton className="mt-4 h-24 w-full rounded-2xl" />
      ) : items.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No data in this range.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((item) => (
            <li key={item.key}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate">{item.label ?? item.key}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {item.count.toLocaleString("id-ID")} {valueLabel}
                  {item.total !== undefined && <span className="ml-2 font-medium text-foreground">{formatIdr(item.total)}</span>}
                </span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-[#EFF5F7]">
                <div className="h-1.5 rounded-full bg-[var(--chart-1)]" style={{ width: `${(item.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
