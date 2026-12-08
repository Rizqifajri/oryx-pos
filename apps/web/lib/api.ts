import axios, {
  AxiosError,
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios"
import { PLAN_ERROR_CODES, notifyPlanError } from "./api-error"

// ─── Backend Envelope ─────────────────────────────────────────────────────────

/**
 * Every response from this API is wrapped in { success, data }.
 * We unwrap it in the response interceptor so hooks receive `T` directly.
 */
export interface ApiEnvelope<T> {
  success: boolean
  data: T
}

export interface ApiErrorEnvelope {
  success: false
  message: string
  /** Machine-readable reason, e.g. "UNPAID_ORDERS" (only on some errors). */
  code?: string
  /** Structured context, e.g. { limit, max, used, plan } on PLAN_LIMIT. */
  details?: unknown
}

// ─── Normalized Client Error ──────────────────────────────────────────────────

export interface ApiError {
  message: string
  statusCode: number
  code?: string
  details?: unknown
  /** Set when the response interceptor already raised a toast for this error. */
  toastShown?: boolean
  errors?: Record<string, string[]>
}

export type ApiResponse<T> = Promise<T>

// ─── Constants ────────────────────────────────────────────────────────────────

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL

// ─── Instance ─────────────────────────────────────────────────────────────────

const axiosInstance: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 15_000,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
  paramsSerializer: { indexes: null },
})

// ─── Request Interceptor ──────────────────────────────────────────────────────

axiosInstance.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("access_token")
        : null

    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    const activeTenant = getActiveTenantId()
    // A request may opt out by passing its own value ("" = no branch).
    if (activeTenant && config.headers["X-Tenant-Id"] === undefined) {
      config.headers["X-Tenant-Id"] = activeTenant
    }
    return config
  },
  (error: AxiosError) => Promise.reject(normalizeError(error as AxiosError<ApiErrorEnvelope>))
)

axiosInstance.interceptors.response.use(
  (response: AxiosResponse<ApiEnvelope<unknown>>) => {
    return response.data.data as never
  },
  async (error: AxiosError<ApiErrorEnvelope>) => {
    const config = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined
    // A 401 from login/register/refresh means "wrong credentials", not "session
    // expired" — hand it back to the form instead of reloading the page.
    const isAuthAttempt = /\/auth\/(login|register|refresh)$/.test(config?.url ?? "")

    if (error.response?.status === 401 && !isAuthAttempt) {
      // Refresh once per request, so a request that keeps failing can't loop.
      const refreshed = config && !config._retried ? await tryRefreshToken() : null
      if (refreshed && config) {
        config._retried = true
        config.headers.Authorization = `Bearer ${refreshed}`
        return axiosInstance.request(config)
      }

      // Refresh failed — clear session and redirect
      clearSession()
      if (typeof window !== "undefined") {
        window.location.href = "/login"
      }
    }

    // The stored branch was deleted or access was revoked: fall back to the master.
    if (error.response?.data?.code === "BRANCH_FORBIDDEN" && getActiveTenantId()) {
      switchActiveTenant(null)
    }

    const normalized = normalizeError(error)
    // Subscription denials get a rich toast with an upgrade path — but only for
    // signed-in staff; guest screens (QR ordering) handle their own errors.
    if (
      normalized.code &&
      PLAN_ERROR_CODES.has(normalized.code) &&
      typeof window !== "undefined" &&
      localStorage.getItem("access_token")
    ) {
      normalized.toastShown = true
      notifyPlanError(normalized)
    }

    return Promise.reject(normalized)
  }
)


async function tryRefreshToken(): Promise<string | null> {
  try {
    const refreshToken = localStorage.getItem("refresh_token")
    if (!refreshToken) return null

    const res = await axios.post<ApiEnvelope<{ accessToken: string; refreshToken: string }>>(
      `${BASE_URL}/auth/refresh`,
      { refreshToken }
    )

    const { accessToken: newAccessToken, refreshToken: newRefreshToken } = res.data.data
    
    // Update both tokens in localStorage
    localStorage.setItem("access_token", newAccessToken)
    localStorage.setItem("refresh_token", newRefreshToken)
    
    // Update access_token cookie for middleware
    setTokenCookie("access_token", newAccessToken)
    
    return newAccessToken
  } catch {
    return null
  }
}

function setTokenCookie(name: string, value: string, days = 7) {
  if (typeof window === "undefined") return
  const expires = new Date(Date.now() + days * 864e5).toUTCString()
  const isSecure = window.location.protocol === "https:"
  const secureFlag = isSecure ? "; Secure" : ""
  document.cookie = `${name}=${value}; expires=${expires}; path=/; SameSite=Lax${secureFlag}`
}

function deleteTokenCookie(name: string) {
  if (typeof window === "undefined") return
  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`
}

// ─── Active branch ────────────────────────────────────────────────────────────

/** Branch a master-tenant user is working in; the API checks it on every request. */
const ACTIVE_TENANT_KEY = "active_tenant_id"

export function getActiveTenantId(): string | null {
  if (typeof window === "undefined") return null
  try {
    return localStorage.getItem(ACTIVE_TENANT_KEY)
  } catch {
    return null
  }
}

export function setActiveTenantId(id: string | null) {
  try {
    if (id) localStorage.setItem(ACTIVE_TENANT_KEY, id)
    else localStorage.removeItem(ACTIVE_TENANT_KEY)
    // The POS cart holds menu ids of the tenant it was filled in.
    localStorage.removeItem("dio_cart")
  } catch {}
}

/** Switches branch (null = back to the master) and reloads so no data from the previous tenant survives. */
export function switchActiveTenant(id: string | null) {
  setActiveTenantId(id)
  window.location.reload()
}

// Everything tied to the signed-in account. Device preferences (kitchen theme
// and settings) and guest table sessions are deliberately kept.
const SESSION_KEYS = ["access_token", "refresh_token", "user", ACTIVE_TENANT_KEY, "dio_cart"]

/** The one place a session is wiped: logout, a failed refresh, and before each login. */
export function clearSession() {
  if (typeof window === "undefined") return
  for (const key of SESSION_KEYS) {
    try {
      localStorage.removeItem(key)
    } catch {}
  }
  deleteTokenCookie("access_token")
}


function normalizeError(
  error: AxiosError<ApiErrorEnvelope>
): ApiError {
  if (error.response) {
    return {
      statusCode: error.response.status,
      message: error.response.data?.message ?? error.message,
      code: error.response.data?.code,
      details: error.response.data?.details,
    }
  }
  if (error.request) {
    return { statusCode: 0, message: "Network error — no response received" }
  }
  return { statusCode: -1, message: error.message }
}

// The response interceptor above unwraps `{ success, data }` and returns `data`
// (typed `never` there), so at runtime these resolve to `T`. Axios's own return
// type still describes the full response shape, so we assert the unwrapped type.
const get = <T>(url: string, config?: AxiosRequestConfig): ApiResponse<T> =>
  axiosInstance.get(url, config) as unknown as Promise<T>

const post = <T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig
): ApiResponse<T> => axiosInstance.post(url, data, config) as unknown as Promise<T>

const patch = <T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig
): ApiResponse<T> => axiosInstance.patch(url, data, config) as unknown as Promise<T>

const put = <T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig
): ApiResponse<T> => axiosInstance.put(url, data, config) as unknown as Promise<T>

const del = <T>(url: string, config?: AxiosRequestConfig): ApiResponse<T> =>
  axiosInstance.delete(url, config) as unknown as Promise<T>

export const api = { get, post, patch, put, delete: del }
export { axiosInstance }