import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"

export type Branch = {
  id: string
  name: string
  slug: string
  address: string | null
  city: string | null
  province: string | null
  isOpen: boolean
  createdAt: string
}

export type BranchPayload = {
  name: string
  slug?: string
  address?: string
  city?: string
  province?: string
  isOpen?: boolean
}

const branchKeys = { all: () => ["branches"] as const }

// The switcher reads branches from /auth/me, so refresh it after every change.
function useInvalidateBranches() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: branchKeys.all() })
    qc.invalidateQueries({ queryKey: ["auth", "me"] })
  }
}

export function useBranches() {
  return useQuery({
    queryKey: branchKeys.all(),
    queryFn: () => api.get<Branch[]>("/tenants/branches"),
  })
}

export function useCreateBranch() {
  const invalidate = useInvalidateBranches()
  return useMutation({
    mutationFn: (payload: BranchPayload & { copyMenu: boolean }) =>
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
