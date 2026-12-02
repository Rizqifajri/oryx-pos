import { describe, expect, it } from "vitest"
import { loginSchema } from "@/features/auth/schemas/login"

describe("loginSchema", () => {
  it("accepts a valid email and non-empty password", () => {
    const result = loginSchema.safeParse({
      email: "owner@oryx.id",
      password: "secret-password",
    })
    expect(result.success).toBe(true)
  })

  it("rejects an invalid email address", () => {
    const result = loginSchema.safeParse({
      email: "not-an-email",
      password: "secret-password",
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.email).toContain(
        "Enter a valid email address",
      )
    }
  })

  it("rejects an empty password", () => {
    const result = loginSchema.safeParse({
      email: "owner@oryx.id",
      password: "",
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.password).toContain(
        "Password is required",
      )
    }
  })
})
