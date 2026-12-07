import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api, type ApiError } from "@/lib/api"
import type {
  AdminSubscriptionDetail,
  AdminSubscriptionListItem,
  Invoice,
  InvoiceStatus,
  Plan,
  RequestStatus,
  SubscriptionRequest,
  SubscriptionRow,
} from "../types"

export const adminKeys = {
  plans: ["admin", "plans"] as const,
  subscriptions: ["admin", "subscriptions"] as const,
  subscription: (tenantId: string) => ["admin", "subscriptions", tenantId] as const,
  requests: (status?: string) => ["admin", "subscription-requests", status ?? "all"] as const,
}

export type PlanInput = Omit<Plan, "id">

export type SubscriptionPatch = Partial<
  Pick<
    SubscriptionRow,
    | "planId"
    | "status"
    | "billingCycle"
    | "trialEndsAt"
    | "currentPeriodEnd"
    | "featureOverrides"
    | "limitOverrides"
    | "subdomain"
    | "notes"
  >
>

export type InvoiceInput = {
  invoiceNumber: string
  amount: number
  periodStart: string
  periodEnd: string
  status?: InvoiceStatus
  fileUrl?: string | null
  notes?: string | null
  requestId?: string | null
}

export function useAdminPlans() {
  return useQuery<Plan[], ApiError>({
    queryKey: adminKeys.plans,
    queryFn: () => api.get<Plan[]>("/admin/plans"),
  })
}

export function useSavePlan() {
  const qc = useQueryClient()
  return useMutation<Plan, ApiError, { id?: string; input: Partial<PlanInput> }>({
    mutationFn: ({ id, input }) =>
      id ? api.patch<Plan>(`/admin/plans/${id}`, input) : api.post<Plan>("/admin/plans", input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin"] }),
  })
}

export function useAdminSubscriptions() {
  return useQuery<AdminSubscriptionListItem[], ApiError>({
    queryKey: adminKeys.subscriptions,
    queryFn: () => api.get<AdminSubscriptionListItem[]>("/admin/subscriptions"),
  })
}

export function useAdminSubscription(tenantId: string) {
  return useQuery<AdminSubscriptionDetail, ApiError>({
    queryKey: adminKeys.subscription(tenantId),
    queryFn: () => api.get<AdminSubscriptionDetail>(`/admin/subscriptions/${tenantId}`),
  })
}

export function useUpdateSubscription(tenantId: string) {
  const qc = useQueryClient()
  return useMutation<AdminSubscriptionDetail, ApiError, SubscriptionPatch>({
    mutationFn: (input) => api.patch<AdminSubscriptionDetail>(`/admin/subscriptions/${tenantId}`, input),
    onSuccess: (data) => {
      qc.setQueryData(adminKeys.subscription(tenantId), data)
      qc.invalidateQueries({ queryKey: adminKeys.subscriptions })
    },
  })
}

export function useSaveInvoice(tenantId: string) {
  const qc = useQueryClient()
  return useMutation<Invoice, ApiError, { id?: string; input: Partial<InvoiceInput> }>({
    mutationFn: ({ id, input }) =>
      id
        ? api.patch<Invoice>(`/admin/invoices/${id}`, input)
        : api.post<Invoice>(`/admin/subscriptions/${tenantId}/invoices`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin"] }),
  })
}

export function useAdminRequests(status?: RequestStatus) {
  return useQuery<SubscriptionRequest[], ApiError>({
    queryKey: adminKeys.requests(status),
    queryFn: () =>
      api.get<SubscriptionRequest[]>("/admin/subscription-requests", { params: status ? { status } : undefined }),
  })
}

export function useUpdateRequest() {
  const qc = useQueryClient()
  return useMutation<SubscriptionRequest, ApiError, { id: string; status: RequestStatus }>({
    mutationFn: ({ id, status }) => api.patch<SubscriptionRequest>(`/admin/subscription-requests/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin"] }),
  })
}

/** Presigned upload of an invoice PDF; returns the URL to send back as fileUrl. */
export async function uploadInvoicePdf(tenantId: string, file: File): Promise<string> {
  if (file.type !== "application/pdf") throw new Error("Only PDF files are allowed")
  const { uploadUrl, imageUrl } = await api.post<{ uploadUrl: string; imageUrl: string }>("/uploads/invoice", {
    tenantId,
    contentType: file.type,
    size: file.size,
  })
  const res = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file })
  if (!res.ok) throw new Error("Failed to upload the PDF")
  return imageUrl
}
