"use client"

import type { ReactNode } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

export type Column<T> = {
  header: string
  cell: (row: T) => ReactNode
  align?: "right"
  /** Long text (names, details): wraps between 180px and 280px instead of staying on one line. */
  wrap?: boolean
  className?: string
}

export function ReportTable<T>({
  columns,
  rows,
  rowKey,
  loading,
  empty = "Nothing matches these filters.",
  minWidth = 760,
}: {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  loading?: boolean
  empty?: string
  minWidth?: number
}) {
  return (
    <div className="overflow-x-auto rounded-2xl border bg-white">
      <table className="w-full text-sm" style={{ minWidth }}>
        <thead>
          <tr className="border-b bg-muted/50 text-left text-muted-foreground">
            {columns.map((c) => (
              <th key={c.header} scope="col" className={cn("px-4 py-2.5 font-medium whitespace-nowrap", c.align === "right" && "text-right")}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && rows.length === 0 &&
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={i} className="border-b last:border-0">
                <td colSpan={columns.length} className="px-4 py-3">
                  <Skeleton className="h-4 w-full" />
                </td>
              </tr>
            ))}
          {!loading && rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="px-4 py-8 text-center text-muted-foreground">
                {empty}
              </td>
            </tr>
          )}
          {rows.map((row) => (
            <tr key={rowKey(row)} className={cn("border-b last:border-0 hover:bg-muted/30", loading && "opacity-60")}>
              {columns.map((c) => (
                <td
                  key={c.header}
                  className={cn(
                    "px-4 py-3",
                    c.wrap ? "min-w-[180px] max-w-[280px]" : "whitespace-nowrap",
                    c.align === "right" && "text-right tabular-nums",
                    c.className,
                  )}
                >
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Pagination({ page, limit, total, onPage }: { page: number; limit: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / limit))
  const first = total === 0 ? 0 : (page - 1) * limit + 1
  return (
    <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
      <span>
        {first.toLocaleString("id-ID")}–{Math.min(page * limit, total).toLocaleString("id-ID")} of {total.toLocaleString("id-ID")}
      </span>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="icon" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft className="size-4" />
        </Button>
        <span className="px-2 tabular-nums">
          {page} / {pages}
        </span>
        <Button variant="outline" size="icon" aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </div>
  )
}
