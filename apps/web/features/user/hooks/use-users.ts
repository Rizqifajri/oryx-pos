import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"
import { getStoredUser } from "@/features/auth/hooks/use-auth"
import type { User, UserAccess } from "../types"

export const userKeys = {
  all: () => ["users"] as const,
  byTenant: (tenantId: string) => ["users", "tenant", tenantId] as const,
  detail: (id: string) => ["users", id] as const,
  access: (id: string) => ["users", id, "permissions"] as const,
}

export function useUser(id: string) {
  return useQuery({ queryKey: userKeys.detail(id), queryFn: () => api.get<User>(`/users/${id}`) })
}

export function useUserAccess(id: string) {
  return useQuery({
    queryKey: userKeys.access(id),
    queryFn: () => api.get<UserAccess>(`/users/${id}/permissions`),
  })
}

export function useSetUserAccess(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (overrides: { permissionId: string; effect: "grant" | "deny" }[]) =>
      api.put<UserAccess>(`/users/${id}/permissions`, { overrides }),
    onSuccess: (data) => {
      qc.setQueryData(userKeys.access(id), data)
      qc.invalidateQueries({ queryKey: userKeys.all() })
    },
  })
}

/** suspend | reactivate | sign-out */
export function useUserAction(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (action: "suspend" | "reactivate" | "sign-out") => api.post<void>(`/users/${id}/${action}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: userKeys.all() }),
  })
}

export function useUsers(tenantId?: string | null) {
  return useQuery({
    queryKey: tenantId ? userKeys.byTenant(tenantId) : userKeys.all(),
    queryFn: () => {
      if (tenantId) {
        return api.get<User[]>(`/users/tenant/${tenantId}`)
      }
      return api.get<User[]>("/users")
    },
  })
}

export function useCreateUser(filterTenantId?: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: { name: string; email: string; password?: string; roleId: string }) => {
      const user = getStoredUser()
      const tenantId = filterTenantId || user?.tenantId
      const body = { ...payload, password: payload.password || undefined }
      return api.post<User & { inviteUrl?: string; emailSent?: boolean }>("/users", { tenantId, ...body })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: userKeys.all() }),
  })
}

export function useResendInvite() {
  return useMutation({
    mutationFn: (id: string) =>
      api.post<{ inviteUrl?: string; emailSent?: boolean }>(`/users/${id}/resend-invite`),
  })
}

export function useUpdateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...payload }: {
      id: string
      name: string
      email: string
      roleId: string
      password?: string
    }) => {
      const body = { ...payload, password: payload.password || undefined }
      return api.patch<User>(`/users/${id}`, body)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: userKeys.all() }),
  })
}

export function useDeleteUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete<void>(`/users/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: userKeys.all() }),
  })
}
