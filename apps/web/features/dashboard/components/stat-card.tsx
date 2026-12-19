import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

interface StatCardProps {
  title: string
  value: number | string
  description: string
  icon: LucideIcon
  loading?: boolean
  href?: string
  tone?: "white" | "lime" | "mint" | "coral"
}

const TONE_STYLES = {
  white: "bg-white border-[#E2EBEE] text-[#0F171A]",
  lime: "bg-[#DCF29B] border-[#C7E86B] text-[#2B4208]",
  mint: "bg-[#9CD8CB] border-[#7DC8B8] text-[#0F3D36]",
  coral: "bg-[#F3AEAE] border-[#E89292] text-[#5C1919]",
} as const

export function StatCard({
  title,
  value,
  description,
  icon: Icon,
  loading,
  href,
  tone = "white",
}: StatCardProps) {
  const card = (
    <div
      className={cn(
        // @container: the value sizes to the card, not the screen (grids range from 1 to 5 columns).
        "@container flex h-full min-w-0 flex-col justify-between rounded-3xl border p-5 shadow-2xs transition",
        TONE_STYLES[tone],
        href && "hover:-translate-y-0.5 hover:shadow-sm",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-semibold opacity-80">{title}</span>
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/75 text-[#0F171A]">
          <Icon className="size-4" />
        </span>
      </div>
      <div className="mt-4">
        {loading ? (
          <Skeleton className="h-8 w-20 bg-black/10" />
        ) : (
          <p
            className="leading-tight font-bold tracking-tight tabular-nums wrap-break-word"
            // Sized so the value fits one line of this card: a bold digit is ~0.5em, cqw = 1% of the card's width.
            style={{ fontSize: `clamp(0.75rem, ${(190 / Math.max(String(value).length, 1)).toFixed(2)}cqw, 1.875rem)` }}
          >
            {value}
          </p>
        )}
        <p className="mt-1 truncate text-xs opacity-75">{description}</p>
      </div>
    </div>
  )

  if (!href) return card
  return (
    <Link href={href} className="block min-w-0 rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {card}
    </Link>
  )
}
