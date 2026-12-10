"use client"

import Link from "next/link"
import { AlertTriangle, Clock, Lock } from "lucide-react"
import { useMe } from "@/features/auth/hooks/use-me"
import { cn } from "@/lib/utils"

/** Trial countdown, grace-period warning, or read-only notice above every dashboard page. */
export function SubscriptionBanner() {
  const { data: me } = useMe()
  const sub = me?.subscription
  if (!sub) return null

  const left = sub.daysLeft
  let tone: "info" | "warn" | "lock"
  let text: string

  if (sub.state === "read_only") {
    tone = "lock"
    text =
      sub.status === "suspended" || sub.status === "cancelled"
        ? "Your subscription is suspended. Data is read-only until it is reactivated."
        : "Your subscription has ended. Data is read-only and guests can't order until you renew."
  } else if (sub.state === "grace" && left !== null) {
    tone = "warn"
    text = `Your subscription has ended. Renew within ${left} day${left === 1 ? "" : "s"} to avoid read-only mode.`
  } else if (sub.status === "trial" && left !== null) {
    tone = "info"
    text = `${sub.planName} trial: ${left} day${left === 1 ? "" : "s"} left. The Oryx team will contact you to activate it.`
  } else {
    return null
  }

  const Icon = tone === "lock" ? Lock : tone === "warn" ? AlertTriangle : Clock
  return (
    <div
      role="status"
      data-subscription-banner
      className={cn(
        "mx-4 mt-2 flex flex-wrap items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm sm:mx-6",
        tone === "info" && "border-[#C9E58A] bg-[#F4FBE3] text-[#2B4208]",
        tone === "warn" && "border-amber-200 bg-amber-50 text-amber-900",
        tone === "lock" && "border-red-200 bg-red-50 text-red-900",
      )}
    >
      <Icon className="size-4 shrink-0" />
      <span className="min-w-0 flex-1">{text}</span>
      {me?.permissions.includes("tenant:manage-own") && (
        <Link href="/subscription" className="font-semibold underline underline-offset-2">
          {tone === "info" ? "View plan" : "Renew"}
        </Link>
      )}
    </div>
  )
}
