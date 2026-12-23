import { describe, expect, it } from "vitest"
import { holds } from "@/features/auth/hooks/use-permissions"

describe("holds", () => {
  it("treats <resource>:manage as covering create, update and delete, like the API", () => {
    expect(holds(["menu:manage"], "menu:create")).toBe(true)
    expect(holds(["menu:manage"], "menu:update")).toBe(true)
    expect(holds(["menu:manage"], "menu:delete")).toBe(true)
  })

  it("doesn't widen anything else", () => {
    expect(holds(["menu:manage"], "menu:list")).toBe(false)
    expect(holds(["menu:manage"], "table:update")).toBe(false)
    expect(holds(["attendance:manage"], "attendance:clock")).toBe(false)
    expect(holds(["menu:update"], "menu:manage")).toBe(false)
    expect(holds([], "menu:create")).toBe(false)
  })
})
