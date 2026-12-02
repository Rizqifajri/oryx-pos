import { useQuery } from "@tanstack/react-query"
import { api } from "@/lib/api"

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
  /** Branches of the user's tenant they can switch into (empty if none). */
  branches: { id: string; name: string; slug: string }[]
}

export function useMe() {
  return useQuery({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      return api.get<MeResponse>("/auth/me")
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 1,
    // Only fetch if we have a token
    enabled:
      typeof window !== "undefined" &&
      !!localStorage.getItem("access_token"),
  })
}
