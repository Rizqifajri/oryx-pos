import type { MenuTheme, MenuThemeColor, MenuThemeLayout } from "./types"

/** Everything visible, grid cards: the design from docs/guest-menu-design.md. */
export const LAYOUT_DEFAULTS: Required<MenuThemeLayout> = {
  showCover: true,
  showRestaurantCard: true,
  showSearch: true,
  showCategoryRail: true,
  showBadges: true,
  cardStyle: "grid",
}

/** Color token → the `--color-pm-*` variable it overrides (see globals.css). */
export const COLOR_VARS: Record<MenuThemeColor, string> = {
  bg: "--color-pm-bg",
  surface: "--color-pm-surface",
  surfaceMuted: "--color-pm-surface-muted",
  ink: "--color-pm-ink",
  onInk: "--color-pm-on-ink",
  muted: "--color-pm-muted",
  subtle: "--color-pm-subtle",
  line: "--color-pm-line",
  pillBg: "--color-pm-amber-bg",
  pillFg: "--color-pm-amber-fg",
  accent: "--color-pm-accent",
  success: "--color-pm-success",
  best: "--color-pm-best",
}

/** The CSS defaults, so the editor can show a value for every unset color. */
export const DEFAULT_COLORS: Record<MenuThemeColor, string> = {
  bg: "#F6F4EF",
  surface: "#FFFFFF",
  surfaceMuted: "#EFECE5",
  ink: "#141414",
  onInk: "#FFFFFF",
  muted: "#6F6B64",
  subtle: "#A19C93",
  line: "#E7E3DB",
  pillBg: "#F6E3A8",
  pillFg: "#7A5B12",
  accent: "#8C7A3B",
  success: "#3DA35D",
  best: "#4E7A55",
}

export const PRESETS: { id: string; name: string; colors: Record<MenuThemeColor, string> }[] = [
  { id: "cafe", name: "Café", colors: DEFAULT_COLORS },
  {
    id: "forest",
    name: "Forest",
    colors: {
      bg: "#F1F5F0", surface: "#FFFFFF", surfaceMuted: "#E3ECE1", ink: "#1F3A2E", onInk: "#FFFFFF",
      muted: "#5E6B62", subtle: "#9AA69D", line: "#D9E3D6", pillBg: "#CFE8C9", pillFg: "#2C5A2E",
      accent: "#6A8F3A", success: "#3DA35D", best: "#2F6B3F",
    },
  },
  {
    id: "ocean",
    name: "Ocean",
    colors: {
      bg: "#F0F4F8", surface: "#FFFFFF", surfaceMuted: "#E1E9F1", ink: "#14324F", onInk: "#FFFFFF",
      muted: "#5C6B7A", subtle: "#98A5B3", line: "#D6E0EA", pillBg: "#CFE3F7", pillFg: "#1D4E7E",
      accent: "#2E7DBF", success: "#2F9E6E", best: "#2A6F8F",
    },
  },
  {
    id: "rose",
    name: "Rose",
    colors: {
      bg: "#FBF3F2", surface: "#FFFFFF", surfaceMuted: "#F3E4E2", ink: "#4A1E26", onInk: "#FFFFFF",
      muted: "#7A6264", subtle: "#B39C9E", line: "#EDDAD7", pillBg: "#F7D6D2", pillFg: "#8A2E3B",
      accent: "#B5536A", success: "#3DA35D", best: "#8A4A5A",
    },
  },
  {
    id: "midnight",
    name: "Midnight",
    colors: {
      bg: "#121417", surface: "#1C1F24", surfaceMuted: "#262A31", ink: "#F2E6C9", onInk: "#121417",
      muted: "#A3A9B3", subtle: "#6C727C", line: "#2E333B", pillBg: "#3A3220", pillFg: "#F2D27A",
      accent: "#D9B45B", success: "#4CC07A", best: "#8CC79A",
    },
  },
]

export const FONTS: { id: NonNullable<MenuTheme["font"]>; name: string }[] = [
  { id: "jakarta", name: "Plus Jakarta Sans" },
  { id: "inter", name: "Inter" },
  { id: "poppins", name: "Poppins" },
  { id: "playfair", name: "Playfair Display" },
]

const RADII: Record<NonNullable<MenuTheme["radius"]>, [number, number, number, number]> = {
  sharp: [4, 6, 6, 10],
  default: [8, 12, 14, 20],
  round: [12, 18, 22, 28],
}

const HEX = /^#[0-9a-fA-F]{6}$/

/** A banner link, only if it is http(s): it becomes an <a href> on the public menu. */
export function safeLinkUrl(url: string | undefined): string | undefined {
  return url && /^https?:\/\//i.test(url) ? url : undefined
}

/**
 * A branch's theme on top of its master's: `colors` and `layout` merge field
 * by field, so a branch that only changes its accent keeps the master's logo
 * and every other color.
 */
export function mergeTheme(
  parent: MenuTheme | null | undefined,
  own: MenuTheme | null | undefined,
): MenuTheme {
  const p = parent ?? {}
  const o = own ?? {}
  const merged: MenuTheme = { ...p, ...o }
  if (p.colors || o.colors) merged.colors = { ...p.colors, ...o.colors }
  if (p.layout || o.layout) merged.layout = { ...p.layout, ...o.layout }
  return merged
}

export function resolveLayout(theme: MenuTheme): Required<MenuThemeLayout> {
  return { ...LAYOUT_DEFAULTS, ...theme.layout }
}

/**
 * CSS variables for a theme. Unset fields are left out so the globals.css
 * defaults apply. Colors are re-checked against #RRGGBB (the API validates
 * too) because these values end up inside a <style> tag.
 */
export function themeCssVars(theme: MenuTheme): Record<string, string> {
  const vars: Record<string, string> = {}
  for (const [key, value] of Object.entries(theme.colors ?? {})) {
    const name = COLOR_VARS[key as MenuThemeColor]
    if (name && typeof value === "string" && HEX.test(value)) vars[name] = value
  }
  if (theme.font && FONTS.some((f) => f.id === theme.font)) {
    vars["--font-pm"] = `var(--font-pm-${theme.font})`
  }
  const radii = theme.radius && RADII[theme.radius]
  if (radii) {
    ;(["sm", "md", "lg", "xl"] as const).forEach((size, i) => {
      vars[`--radius-pm-${size}`] = `${radii[i]}px`
    })
  }
  return vars
}

export function cssVarsToString(vars: Record<string, string>): string {
  return Object.entries(vars)
    .map(([name, value]) => `${name}:${value};`)
    .join("")
}

/** WCAG contrast ratio between two #RRGGBB colors (1–21). */
export function contrastRatio(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
