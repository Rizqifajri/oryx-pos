import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from "@simplewebauthn/browser"
import { api, type ApiError } from "@/lib/api"

export interface AttendanceSettings {
  tenantId: string
  requireSelfie: boolean
  requireBiometric: boolean
  allowBreak: boolean
  maxBreakMinutes: number
  lateGraceMinutes: number
  requireLocation: boolean
  geofenceLat: number | null
  geofenceLng: number | null
  geofenceRadiusMeters: number
  maxGpsAccuracyMeters: number
}

export interface AttendancePasskey {
  id: string
  deviceName: string
  credentialId: string
  lastUsedAt: string | null
  createdAt: string
}

export interface AttendanceShift {
  id: string
  name: string
  startTime: string
  endTime: string
  graceMinutes: number
  breakMinutes: number
}

export interface ShiftAssignment {
  id: string
  userId: string
  userName: string
  userEmail: string
  shiftId: string
  shiftName: string
  startTime: string
  endTime: string
  dayOfWeek: number | null
  effectiveDate: string | null
}

export interface AttendanceSession {
  id: string
  userId: string
  userName?: string
  userEmail?: string
  userAvatarUrl?: string | null
  shiftId: string | null
  shiftName?: string | null
  workDate: string
  clockInAt: string
  clockOutAt: string | null
  clockInMethod: "SELFIE" | "BIOMETRIC" | "SELFIE_BIOMETRIC" | "MANUAL"
  clockOutMethod: "SELFIE" | "BIOMETRIC" | "SELFIE_BIOMETRIC" | "MANUAL" | null
  clockInSelfieUrl: string | null
  clockOutSelfieUrl: string | null
  clockInLat: number | null
  clockInLng: number | null
  clockInAccuracyMeters: number | null
  clockInDistanceMeters: number | null
  clockOutLat: number | null
  clockOutLng: number | null
  clockOutAccuracyMeters: number | null
  clockOutDistanceMeters: number | null
  isSuspiciousGps: boolean
  gpsFlagReason: string | null
  status: "CLOCKED_IN" | "ON_BREAK" | "COMPLETED" | "LATE" | "ABSENT"
  lateMinutes: number
  breakMinutes: number
  workMinutes: number
  overtimeMinutes: number
  notes: string | null
}

export function useAttendanceSettings() {
  return useQuery({
    queryKey: ["attendance", "settings"],
    queryFn: () => api.get<AttendanceSettings>("/attendance/settings"),
  })
}

export function useUpdateAttendanceSettings() {
  const qc = useQueryClient()
  return useMutation<AttendanceSettings, ApiError, Partial<AttendanceSettings>>({
    mutationFn: (payload) => api.put("/attendance/settings", payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance", "settings"] })
    },
  })
}

export function useAttendancePasskeys() {
  return useQuery({
    queryKey: ["attendance", "passkeys"],
    queryFn: () =>
      api.get<{ passkeys: AttendancePasskey[] }>("/attendance/passkeys"),
  })
}

export function useRegisterPasskey() {
  const qc = useQueryClient()
  return useMutation<AttendancePasskey, ApiError, { deviceName: string }>({
    mutationFn: async ({ deviceName }) => {
      const { options, challengeToken } = await api.get<{
        options?: PublicKeyCredentialCreationOptionsJSON
        challengeToken?: string
      }>("/attendance/passkeys?mode=register-options")

      if (!options || !challengeToken) {
        throw new Error("Failed to start biometric registration")
      }

      const credential = await startRegistration({ optionsJSON: options })
      return api.post<AttendancePasskey>("/attendance/passkeys", {
        deviceName,
        challengeToken,
        credential,
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance", "passkeys"] })
    },
  })
}

export function useDeletePasskey() {
  const qc = useQueryClient()
  return useMutation<void, ApiError, string>({
    mutationFn: (id) => api.delete(`/attendance/passkeys/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance", "passkeys"] })
    },
  })
}

export async function runBiometricAssertion(): Promise<{
  challengeToken: string
  biometricResponse: Record<string, unknown>
}> {
  const { options, challengeToken } = await api.get<{
    options?: PublicKeyCredentialRequestOptionsJSON
    challengeToken?: string
  }>("/attendance/passkeys?mode=auth-options")

  if (!options || !challengeToken) {
    throw new Error("No biometric passkey options available")
  }

  const biometricResponse = (await startAuthentication({
    optionsJSON: options,
  })) as unknown as Record<string, unknown>

  return { challengeToken, biometricResponse }
}

export async function uploadAttendanceSelfie(blob: Blob): Promise<string> {
  const { uploadUrl, imageUrl } = await api.post<{
    uploadUrl: string
    imageUrl: string
  }>("/uploads/attendance-selfie", {
    contentType: blob.type || "image/jpeg",
    size: blob.size,
  })

  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": blob.type || "image/jpeg" },
    body: blob,
  })
  if (!res.ok) {
    throw new Error("Failed to upload selfie photo")
  }
  return imageUrl
}

export function useAttendanceShifts() {
  return useQuery({
    queryKey: ["attendance", "shifts"],
    queryFn: () =>
      api.get<{ shifts: AttendanceShift[]; assignments: ShiftAssignment[] }>(
        "/attendance/shifts",
      ),
  })
}

export function useCreateShift() {
  const qc = useQueryClient()
  return useMutation<
    AttendanceShift,
    ApiError,
    {
      name: string
      startTime: string
      endTime: string
      graceMinutes: number
      breakMinutes: number
    }
  >({
    mutationFn: (payload) => api.post("/attendance/shifts", payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance", "shifts"] })
    },
  })
}

export function useAssignShift() {
  const qc = useQueryClient()
  return useMutation<
    unknown,
    ApiError,
    { userId: string; shiftId: string; dayOfWeek?: number | null }
  >({
    mutationFn: (payload) => api.post("/attendance/shifts/assign", payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance", "shifts"] })
    },
  })
}

export function useDeleteShift() {
  const qc = useQueryClient()
  return useMutation<unknown, ApiError, string>({
    mutationFn: (id) => api.delete(`/attendance/shifts/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance", "shifts"] })
    },
  })
}

export function useAttendanceSessions(filters?: {
  dateFrom?: string
  dateTo?: string
  status?: string
}) {
  const params = new URLSearchParams()
  if (filters?.dateFrom) params.set("dateFrom", filters.dateFrom)
  if (filters?.dateTo) params.set("dateTo", filters.dateTo)
  if (filters?.status && filters.status !== "ALL") params.set("status", filters.status)
  const qs = params.toString()

  return useQuery({
    queryKey: ["attendance", "sessions", filters ?? {}],
    queryFn: () =>
      api.get<{
        sessions: AttendanceSession[]
        activeSession: AttendanceSession | null
      }>(`/attendance/sessions${qs ? `?${qs}` : ""}`),
  })
}

export function useClockIn() {
  const qc = useQueryClient()
  return useMutation<
    AttendanceSession,
    ApiError,
    {
      shiftId?: string | null
      selfieBlob?: Blob | null
      useBiometric?: boolean
      lat?: number
      lng?: number
      accuracyMeters?: number
      notes?: string
    }
  >({
    mutationFn: async (input) => {
      const selfieUrl = input.selfieBlob
        ? await uploadAttendanceSelfie(input.selfieBlob)
        : undefined
      const bio = input.useBiometric ? await runBiometricAssertion() : undefined
      return api.post<AttendanceSession>("/attendance/clock-in", {
        shiftId: input.shiftId ?? null,
        selfieUrl,
        ...(bio ?? {}),
        lat: input.lat,
        lng: input.lng,
        accuracyMeters: input.accuracyMeters,
        notes: input.notes,
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance", "sessions"] })
    },
  })
}

export function useBreakStart() {
  const qc = useQueryClient()
  return useMutation<unknown, ApiError, void>({
    mutationFn: () => api.post("/attendance/break-start"),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance", "sessions"] })
    },
  })
}

export function useBreakEnd() {
  const qc = useQueryClient()
  return useMutation<unknown, ApiError, void>({
    mutationFn: () => api.post("/attendance/break-end"),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance", "sessions"] })
    },
  })
}

export function useClockOut() {
  const qc = useQueryClient()
  return useMutation<
    AttendanceSession,
    ApiError,
    {
      selfieBlob?: Blob | null
      useBiometric?: boolean
      lat?: number
      lng?: number
      accuracyMeters?: number
      notes?: string
    }
  >({
    mutationFn: async (input) => {
      const selfieUrl = input.selfieBlob
        ? await uploadAttendanceSelfie(input.selfieBlob)
        : undefined
      const bio = input.useBiometric ? await runBiometricAssertion() : undefined
      return api.post<AttendanceSession>("/attendance/clock-out", {
        selfieUrl,
        ...(bio ?? {}),
        lat: input.lat,
        lng: input.lng,
        accuracyMeters: input.accuracyMeters,
        notes: input.notes,
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance", "sessions"] })
    },
  })
}

export function useAdjustSession() {
  const qc = useQueryClient()
  return useMutation<
    AttendanceSession,
    ApiError,
    { id: string; status?: AttendanceSession["status"]; notes?: string | null }
  >({
    mutationFn: ({ id, ...body }) =>
      api.patch(`/attendance/sessions/${id}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance", "sessions"] })
    },
  })
}
