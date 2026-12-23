import { useQuery } from "@tanstack/react-query"
import { api } from "@/lib/api"
import type { SubscriptionSummary } from "@/features/subscription/types"
import type { Rates } from "@/lib/pricing"

export interface MeResponse {
  id: string
  email: string
  name: string
  avatarUrl?: string | null
  /** The tenant being worked in (a branch while switched). */
  tenantId: string | null
  /** The tenant the user belongs to. */
  homeTenantId: string | null
  scope: "GLOBAL" | "TENANT"
  permissions: string[]
  /** The plan in effect (the master's for a branch); null for GLOBAL users. */
  subscription: SubscriptionSummary | null
  /** Tax / service new orders get at the current outlet; null for GLOBAL users. */
  rates: Rates | null
  /** Branches of the user's tenant they can switch into (empty if none). */
  branches: { id: string; name: string; slug: string }[]
}

export function useMe() {
  return useQuery({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      return api.get<MeResponse>("/auth/me")
    },
    // The plan (features, limits, branches) lives here, and a platform admin can
    // change it at any time: re-check every minute while the tab is open, like
    // the API's own entitlement cache (30s), instead of trusting it for 5 minutes.
    staleTime: 60 * 1000,
    refetchInterval: 60 * 1000,
    retry: 1,
    // Only fetch if we have a token
    enabled:
      typeof window !== "undefined" &&
      !!localStorage.getItem("access_token"),
  })
}
