import { describe, expect, it } from "vitest"
import { contrastRatio, cssVarsToString, mergeTheme, resolveLayout, safeLinkUrl, themeCssVars } from "@/features/table-order/theme"

describe("mergeTheme", () => {
  it("lets a branch override one color and keep the master's others and logo", () => {
    const master = { logoUrl: "m.png", colors: { ink: "#111111", accent: "#222222" }, layout: { showSearch: false } }
    const branch = { colors: { accent: "#333333" } }
    expect(mergeTheme(master, branch)).toEqual({
      logoUrl: "m.png",
      colors: { ink: "#111111", accent: "#333333" },
      layout: { showSearch: false },
    })
  })

  it("returns an empty theme when nothing is set", () => {
    expect(mergeTheme(null, undefined)).toEqual({})
  })

  it("fills layout defaults", () => {
    expect(resolveLayout({ layout: { cardStyle: "list" } })).toMatchObject({ cardStyle: "list", showSearch: true })
  })
})

describe("themeCssVars", () => {
  it("maps colors, font and radius to CSS variables", () => {
    expect(themeCssVars({ colors: { ink: "#1F3A2E" }, font: "inter", radius: "sharp" })).toEqual({
      "--color-pm-ink": "#1F3A2E",
      "--font-pm": "var(--font-pm-inter)",
      "--radius-pm-sm": "4px",
      "--radius-pm-md": "6px",
      "--radius-pm-lg": "6px",
      "--radius-pm-xl": "10px",
    })
  })

  it("drops anything that is not #RRGGBB, since it ends up in a <style> tag", () => {
    const vars = themeCssVars({ colors: { ink: "red;}body{display:none", bg: "#FFF" } })
    expect(vars).toEqual({})
    expect(cssVarsToString(vars)).toBe("")
  })

  it("ignores unknown keys", () => {
    expect(themeCssVars({ colors: { nope: "#000000" } } as never)).toEqual({})
  })
})

describe("contrastRatio", () => {
  it("is 21 for black on white and 1 for equal colors", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21)
    expect(contrastRatio("#777777", "#777777")).toBe(1)
  })
})

describe("safeLinkUrl", () => {
  it("allows only http(s) banner links", () => {
    expect(safeLinkUrl("https://instagram.com/x")).toBe("https://instagram.com/x")
    expect(safeLinkUrl("javascript:alert(1)")).toBeUndefined()
    expect(safeLinkUrl(undefined)).toBeUndefined()
  })
})
