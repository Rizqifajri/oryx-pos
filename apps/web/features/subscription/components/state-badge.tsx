import { cn } from "@/lib/utils"
import { STATE_LABEL, type SubscriptionState, type SubscriptionStatus } from "../types"

/** Trial / Active / Grace period / Read-only pill. */
export function StateBadge({ state, status }: { state: SubscriptionState; status: SubscriptionStatus }) {
  const label =
    state === "read_only" && (status === "suspended" || status === "cancelled")
      ? status === "suspended"
        ? "Suspended"
        : "Cancelled"
      : state === "active" && status === "trial"
        ? "Trial"
        : STATE_LABEL[state]
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        state === "active" && status !== "trial" && "bg-[#DCF29B] text-[#2B4208]",
        state === "active" && status === "trial" && "bg-sky-100 text-sky-800",
        state === "grace" && "bg-amber-100 text-amber-900",
        state === "read_only" && "bg-red-100 text-red-800",
      )}
    >
      {label}
    </span>
  )
}
