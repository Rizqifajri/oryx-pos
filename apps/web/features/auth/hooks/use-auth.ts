import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { api, clearSession, getActiveTenantId, type ApiError } from "@/lib/api"

import type { LoginInput } from "../schemas/login"
import type { RegisterPayload } from "../schemas/register"
import type { MeResponse } from "./use-me"

export interface LoginData {
  accessToken: string
  refreshToken: string
  user: {
    id: string
    email: string
    name: string
    tenantId: string
    scope: "GLOBAL" | "TENANT"
    permissions: string[]
  }
}

export interface RegisterData {
  userId: string
  tenantId: string
}

// ─── Cookie + Storage Helpers ─────────────────────────────────────────────────
function setTokenCookie(name: string, value: string, days = 7) {
  const expires = new Date(Date.now() + days * 864e5).toUTCString()
  const isSecure = window.location.protocol === "https:"
  const secureFlag = isSecure ? "; Secure" : ""
  document.cookie = `${name}=${value}; expires=${expires}; path=/; SameSite=Lax${secureFlag}`
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")
    return JSON.parse(atob(base64))
  } catch {
    return null
  }
}

function persistSession(data: LoginData) {
  localStorage.setItem("access_token", data?.accessToken)
  localStorage.setItem("refresh_token", data?.refreshToken)

  let user = data?.user
  if (!user) {
    const payload = decodeJwtPayload(data?.accessToken)
    if (payload) {
      user = {
        id: (payload.sub ?? payload.id) as string,
        email: payload.email as string,
        name: payload.name as string,
        tenantId: payload.tenantId as string,
        scope: payload.scope as "GLOBAL" | "TENANT",
        permissions: (payload.permissions as string[]) ?? [],
      }
    }
  }

  localStorage.setItem("user", JSON.stringify(user ?? null))
  setTokenCookie("access_token", data?.accessToken)
}

export { clearSession }

export function getStoredUser(): LoginData["user"] | null {
  if (typeof window === "undefined") return null
  try {
    const raw = localStorage.getItem("user")
    const user = raw ? (JSON.parse(raw) as LoginData["user"]) : null
    // Inside a branch, tenantId-scoped calls must target the branch, not the login tenant.
    return user ? { ...user, tenantId: getActiveTenantId() ?? user.tenantId } : null
  } catch {
    return null
  }
}

export function useLogin() {
  const router = useRouter()
  const queryClient = useQueryClient()

  return useMutation<
    { data: LoginData; me: MeResponse | null },
    ApiError,
    LoginInput
  >({
    mutationFn: async (credentials) => {
      const data = await api.post<LoginData>("/auth/login", credentials)
      // Start clean even if the previous session ended without a logout
      // (expired token, closed tab): no cached data or branch of another account.
      clearSession()
      queryClient.clear()
      persistSession(data)

      const me = await api.get<MeResponse>("/auth/me").catch(() => null)
      if (me) {
        queryClient.setQueryData(["auth", "me"], me)
      }
      return { data, me }
    },
    onSuccess: ({ me }) => {
      const params = new URLSearchParams(window.location.search)
      const rawCallback = params.get("callbackUrl")
      const callbackUrl =
        rawCallback && !rawCallback.startsWith("/select-branch")
          ? rawCallback
          : "/dashboard"

      if (me?.branches?.length) {
        const target =
          callbackUrl !== "/dashboard"
            ? `/select-branch?callbackUrl=${encodeURIComponent(callbackUrl)}`
            : "/select-branch"
        router.push(target)
        return
      }

      router.push(callbackUrl)
    },
  })
}

export function useRegister() {
  const router = useRouter()

  return useMutation<RegisterData, ApiError, RegisterPayload>({
    mutationFn: (payload) => api.post<RegisterData>("/auth/register", payload),
    onSuccess: () => {
      router.push("/login?registered=true")
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()

  return useMutation<void, ApiError, void>({
    mutationFn: async () => {
      // Revoke the refresh token server-side; never let a failure block logout.
      // No branch header: a stale branch must not trigger the fallback reload mid-logout.
      await api.post("/auth/logout", undefined, { headers: { "X-Tenant-Id": "" } }).catch(() => {})
    },
    onSettled: () => {
      clearSession()
      queryClient.clear()
      // A full page load also resets in-memory state (POS cart, contexts), so
      // the next login renders only its own data.
      window.location.replace("/login")
    },
  })
}

export function useRefreshSession() {
  return useMutation<LoginData, ApiError, void>({
    mutationFn: async () => {
      const refreshToken = localStorage.getItem("refresh_token")
      if (!refreshToken) {
        throw new Error("No refresh token available")
      }
      return api.post<LoginData>("/auth/refresh", { refreshToken })
    },
    onSuccess: (data) => {
      // Update session with new permissions
      persistSession(data)
      // Optionally reload the page to apply new permissions
      window.location.reload()
    },
  })
}

export function useVerifyEmail() {
  return useMutation<{ message?: string }, ApiError, { token: string }>({
    mutationFn: (payload) => api.post("/auth/verify-email", payload),
  })
}

export function useResendVerification() {
  return useMutation<{ message?: string }, ApiError, { email: string }>({
    mutationFn: (payload) => api.post("/auth/resend-verification", payload),
  })
}

export function useForgotPassword() {
  return useMutation<{ message?: string }, ApiError, { email: string }>({
    mutationFn: (payload) => api.post("/auth/forgot-password", payload),
  })
}

export function useResetPassword() {
  const router = useRouter()
  const qc = useQueryClient()
  return useMutation<{ message?: string }, ApiError, { token: string; password: string }>({
    mutationFn: (payload) => api.post("/auth/reset-password", payload),
    onSuccess: () => {
      clearSession()
      qc.clear()
      router.push("/login?reset=true")
    },
  })
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation<
    { id: string; name: string; email: string; avatarUrl: string | null },
    ApiError,
    { name?: string; avatarUrl?: string | null }
  >({
    mutationFn: (payload) => api.patch("/auth/me", payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["auth", "me"] })
    },
  })
}

export function useChangePassword() {
  return useMutation<
    { message?: string },
    ApiError,
    { currentPassword: string; newPassword: string }
  >({
    mutationFn: (payload) => api.post("/auth/change-password", payload),
  })
}
