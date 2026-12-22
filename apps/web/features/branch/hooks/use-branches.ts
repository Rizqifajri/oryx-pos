import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"
import type { BranchSummaryRow } from "@/features/dashboard/hooks/use-branch-summary"
import type { User } from "@/features/user/types"

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun"
/** Per weekday: "HH:MM" open and close, or null = closed that day. */
export type OpeningHours = Partial<Record<Weekday, { open: string; close: string } | null>>
/** Basis points: 1000 = 10%. */
export type Rates = { taxBps: number; serviceBps: number }

/** Contact, hours and rates every outlet has (main or branch). Null rates = inherited. */
export type OutletSettings = {
  phone: string | null
  openingHours: OpeningHours | null
  taxBps: number | null
  serviceBps: number | null
}

export type Branch = OutletSettings & {
  id: string
  name: string
  slug: string
  address: string | null
  city: string | null
  province: string | null
  isOpen: boolean
  /** "deactivated": closed for good, history kept. */
  status: "active" | "deactivated"
  deactivatedAt: string | null
  createdAt: string
}

/** GET /tenants/branches/:id */
export type BranchDetail = Branch & {
  stats: BranchSummaryRow | null
  menu: { branchItems: number; fromMain: number; mainItems: number; missingFromMain: number }
  /** What new orders get: the branch's own, else the main outlet's, else 10% / 5%. */
  rates: Rates
  openWork: { openSessions: number; activeOrders: number }
  /** Null without user:list. */
  staff: User[] | null
}

export type BranchPayload = Partial<OutletSettings> & {
  name?: string
  slug?: string
  address?: string
  city?: string
  province?: string
  isOpen?: boolean
}

const branchKeys = { all: () => ["branches"] as const, detail: (id: string) => ["branches", "detail", id] as const }

// The switcher reads branches from /auth/me, so refresh it after every change.
function useInvalidateBranches() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: branchKeys.all() })
    qc.invalidateQueries({ queryKey: ["auth", "me"] })
    qc.invalidateQueries({ queryKey: ["dashboard"] })
  }
}

export function useBranches() {
  return useQuery({
    queryKey: branchKeys.all(),
    queryFn: () => api.get<Branch[]>("/tenants/branches"),
  })
}

export function useBranch(id: string) {
  return useQuery({
    queryKey: branchKeys.detail(id),
    queryFn: () => api.get<BranchDetail>(`/tenants/branches/${id}`),
  })
}

/** Deactivate (closed for good, history kept) or reactivate a branch. */
export function useBranchStatus(id: string) {
  const invalidate = useInvalidateBranches()
  return useMutation({
    mutationFn: (action: "deactivate" | "reactivate") => api.post<Branch>(`/tenants/branches/${id}/${action}`),
    onSuccess: invalidate,
  })
}

export function useCreateBranch() {
  const invalidate = useInvalidateBranches()
  return useMutation({
    mutationFn: (payload: BranchPayload & { name: string; copyMenu: boolean }) =>
      api.post<Branch>("/tenants/branches", payload),
    onSuccess: invalidate,
  })
}

export function useUpdateBranch() {
  const invalidate = useInvalidateBranches()
  return useMutation({
    mutationFn: ({ id, ...payload }: BranchPayload & { id: string }) =>
      api.patch<Branch>(`/tenants/branches/${id}`, payload),
    onSuccess: invalidate,
  })
}

export function useDeleteBranch() {
  const invalidate = useInvalidateBranches()
  return useMutation({
    mutationFn: (id: string) => api.delete<void>(`/tenants/branches/${id}`),
    onSuccess: invalidate,
  })
}

export function useUserBranchAccess(userId: string | null) {
  return useQuery({
    queryKey: ["branches", "access", userId],
    queryFn: () => api.get<string[]>(`/tenants/branches/access/${userId}`),
    enabled: !!userId,
  })
}

export function useSetUserBranchAccess() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, tenantIds }: { userId: string; tenantIds: string[] }) =>
      api.patch<string[]>(`/tenants/branches/access/${userId}`, { tenantIds }),
    onSuccess: (_, { userId }) =>
      qc.invalidateQueries({ queryKey: ["branches", "access", userId] }),
  })
}

export function usePushMenu() {
  return useMutation({
    mutationFn: (payload: { menuIds: string[]; branchIds: string[] }) =>
      api.post<{ created: number; updated: number }>("/tenants/branches/push-menu", payload),
  })
}

export function useMoveUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, ...payload }: { userId: string; tenantId: string; roleId?: string }) =>
      api.patch(`/tenants/branches/move-user/${userId}`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["users"] })
      qc.invalidateQueries({ queryKey: ["branches"] })
    },
  })
}
