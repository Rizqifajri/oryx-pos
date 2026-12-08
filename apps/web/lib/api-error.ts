import { toast } from "sonner"
import type { ApiError } from "./api"

/**
 * Subscription denials the API sends (see subscription.service.ts):
 * - PLAN_LIMIT: creating one more branch/user/table/menu item over the plan's quota
 * - FEATURE_LOCKED: route needs a feature the plan doesn't include
 * - SUBSCRIPTION_READ_ONLY: the subscription ended; writes are blocked
 */
export const PLAN_ERROR_CODES = new Set(["PLAN_LIMIT", "FEATURE_LOCKED", "SUBSCRIPTION_READ_ONLY"])

type PlanErrorDetails = {
  limit?: string
  max?: number | null
  used?: number
  pending?: number
  plan?: string
  feature?: string
}

const LIMIT_TITLES: Record<string, string> = {
  maxBranches: "Branch limit reached",
  maxUsers: "User limit reached",
  maxTables: "Table limit reached",
  maxMenus: "Menu item limit reached",
}

export function isPlanError(error: unknown): error is ApiError {
  return !!error && typeof error === "object" && PLAN_ERROR_CODES.has((error as ApiError).code ?? "")
}

/**
 * Rich toast for plan denials: a short title ("Table limit reached"), the API's
 * explanation, and a button that takes the tenant to the subscription page.
 * Deduped by id, so a burst of failures shows once instead of stacking.
 */
export function notifyPlanError(error: ApiError) {
  const d = (error.details ?? {}) as PlanErrorDetails
  const title =
    error.code === "PLAN_LIMIT"
      ? (LIMIT_TITLES[d.limit ?? ""] ?? "Plan limit reached")
      : error.code === "FEATURE_LOCKED"
        ? "Feature not in your plan"
        : "Subscription is read-only"

  toast.error(title, {
    id: `plan-${error.code}-${d.limit ?? d.feature ?? ""}`,
    description: error.message,
    duration: 10_000,
    action: {
      label: "See plans",
      onClick: () => {
        window.location.href = "/subscription"
      },
    },
  })
}

/** Staff bearer token present? Guest screens (QR ordering) never get one. */
export function hasStaffSession() {
  return typeof window !== "undefined" && !!localStorage.getItem("access_token")
}

/**
 * Drop-in for `toast.error(err.message)` in mutation handlers. No-ops when the
 * response interceptor already raised a plan toast (err.toastShown); shows the
 * rich version itself if a plan error ever arrives some other way — but only
 * for signed-in staff, since guests can't upgrade and shouldn't be sent to
 * /subscription.
 */
export function toastApiError(error: unknown, fallback = "Something went wrong") {
  const e = error as ApiError | undefined
  if (e?.toastShown) return
  if (e && isPlanError(e) && hasStaffSession()) {
    notifyPlanError(e)
    return
  }
  toast.error(e?.message || fallback)
}
