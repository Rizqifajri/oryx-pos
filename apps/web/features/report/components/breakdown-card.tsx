import { Skeleton } from "@/components/ui/skeleton"
import { formatIdr } from "@/lib/format"

export type BreakdownItem = { key: string; label?: string; count: number; total?: number }

/** Share of each group, as a bar of its count, with an optional money total. */
export function BreakdownCard({ title, items, loading, valueLabel = "" }: { title: string; items: BreakdownItem[]; loading?: boolean; valueLabel?: string }) {
  const max = Math.max(1, ...items.map((i) => i.count))
  return (
    <div className="min-w-0 rounded-3xl border border-[#E2EBEE] bg-white p-4 shadow-2xs sm:p-6">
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
                <span className="min-w-0 truncate font-medium">{item.label ?? item.key}</span>
                <span className="shrink-0 tabular-nums">
                  {item.total !== undefined ? formatIdr(item.total) : item.count.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-[#EFF5F7]">
                <div className="h-1.5 rounded-full bg-[var(--chart-1)]" style={{ width: `${(item.count / max) * 100}%` }} />
              </div>
              {item.total !== undefined && (
                <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                  {item.count.toLocaleString("id-ID")} {valueLabel}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
