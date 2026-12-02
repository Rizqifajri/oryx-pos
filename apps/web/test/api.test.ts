import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  clearSession,
  getActiveTenantId,
  setActiveTenantId,
  switchActiveTenant,
} from "@/lib/api"

function createMemoryStorage() {
  const store = new Map<string, string>()
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value))
    },
    removeItem: (key: string) => {
      store.delete(key)
    },
    clear: () => {
      store.clear()
    },
  }
}

describe("api session & active branch helpers", () => {
  let localStorageMock: ReturnType<typeof createMemoryStorage>
  let cookieJar: string
  let reloadMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    localStorageMock = createMemoryStorage()
    cookieJar = "access_token=abc123; path=/"
    reloadMock = vi.fn()

    vi.stubGlobal("window", {
      location: {
        reload: reloadMock,
        protocol: "http:",
      },
    })
    vi.stubGlobal("localStorage", localStorageMock)
    vi.stubGlobal("document", {
      get cookie() {
        return cookieJar
      },
      set cookie(val: string) {
        cookieJar = val
      },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("sets and clears active_tenant_id and clears dio_cart", () => {
    localStorageMock.setItem("dio_cart", JSON.stringify([{ id: "item-1" }]))

    setActiveTenantId("branch-123")
    expect(getActiveTenantId()).toBe("branch-123")
    expect(localStorageMock.getItem("dio_cart")).toBeNull()

    localStorageMock.setItem("dio_cart", JSON.stringify([{ id: "item-2" }]))
    setActiveTenantId(null)
    expect(getActiveTenantId()).toBeNull()
    expect(localStorageMock.getItem("dio_cart")).toBeNull()
  })

  it("reloads the page when switching active tenant", () => {
    switchActiveTenant("branch-456")

    expect(getActiveTenantId()).toBe("branch-456")
    expect(reloadMock).toHaveBeenCalledTimes(1)
  })

  it("clears all session keys and expires access_token cookie without touching device prefs", () => {
    localStorageMock.setItem("access_token", "tok")
    localStorageMock.setItem("refresh_token", "ref")
    localStorageMock.setItem("user", '{"id":"u1"}')
    localStorageMock.setItem("active_tenant_id", "branch-123")
    localStorageMock.setItem("dio_cart", "[]")
    localStorageMock.setItem("kitchen_theme", "dark")

    clearSession()

    expect(localStorageMock.getItem("access_token")).toBeNull()
    expect(localStorageMock.getItem("refresh_token")).toBeNull()
    expect(localStorageMock.getItem("user")).toBeNull()
    expect(localStorageMock.getItem("active_tenant_id")).toBeNull()
    expect(localStorageMock.getItem("dio_cart")).toBeNull()
    expect(localStorageMock.getItem("kitchen_theme")).toBe("dark")
    expect(cookieJar).toContain("access_token=;")
    expect(cookieJar).toContain("expires=Thu, 01 Jan 1970")
  })
})
