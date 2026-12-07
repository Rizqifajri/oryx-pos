import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api, type ApiError } from "@/lib/api"
import { useMe } from "@/features/auth/hooks/use-me"
import type { BillingCycle, FeatureKey, MySubscription, Plan } from "../types"

export const subscriptionKeys = {
  mine: ["subscription"] as const,
  publicPlans: ["public-plans"] as const,
}

/** The tenant's plan from /auth/me; GLOBAL users (no subscription) see everything. */
export function useFeature(feature: FeatureKey) {
  const { data: me, isLoading } = useMe()
  return {
    isLoading,
    enabled: !me?.subscription || me.subscription.features.includes(feature),
  }
}

export function useMySubscription() {
  return useQuery<MySubscription, ApiError>({
    queryKey: subscriptionKeys.mine,
    queryFn: () => api.get<MySubscription>("/subscription"),
  })
}

export function usePublicPlans() {
  return useQuery<Plan[], ApiError>({
    queryKey: subscriptionKeys.publicPlans,
    queryFn: () => api.get<Plan[]>("/public/plans"),
    staleTime: 10 * 60 * 1000,
  })
}

export function useCreateSubscriptionRequest() {
  const qc = useQueryClient()
  return useMutation<
    unknown,
    ApiError,
    { planId: string; billingCycle: BillingCycle; kind: "upgrade" | "renewal"; message?: string }
  >({
    mutationFn: (input) => api.post("/subscription/requests", input),
    onSuccess: () => qc.invalidateQueries({ queryKey: subscriptionKeys.mine }),
  })
}

export async function openInvoiceFile(invoiceId: string) {
  const { fileUrl } = await api.get<{ fileUrl: string }>(`/subscription/invoices/${invoiceId}/file`)
  window.open(fileUrl, "_blank", "noopener,noreferrer")
}
