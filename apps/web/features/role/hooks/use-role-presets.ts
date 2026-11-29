import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"
import type { RolePreset } from "../types"

export type RolePresetPayload = {
  name: string
  description?: string | null
  appliesTo: RolePreset["appliesTo"]
  sortOrder?: number
  permissionIds: string[]
}

const presetKeys = { all: () => ["role-presets"] as const }

// Saving a preset rewrites every tenant's copy, so role lists are stale too.
function useInvalidate() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: presetKeys.all() })
    qc.invalidateQueries({ queryKey: ["roles"] })
  }
}

export function useRolePresets() {
  return useQuery({
    queryKey: presetKeys.all(),
    queryFn: () => api.get<RolePreset[]>("/role-presets"),
  })
}

export function useCreateRolePreset() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (payload: RolePresetPayload & { key: string }) =>
      api.post<RolePreset>("/role-presets", payload),
    onSuccess: invalidate,
  })
}

export function useUpdateRolePreset() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ key, ...payload }: RolePresetPayload & { key: string }) =>
      api.patch<RolePreset>(`/role-presets/${key}`, payload),
    onSuccess: invalidate,
  })
}

export function useDeleteRolePreset() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (key: string) => api.delete<void>(`/role-presets/${key}`),
    onSuccess: invalidate,
  })
}
