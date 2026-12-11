"use client"

import { useRef, useState } from "react"
import { ArrowDown, ArrowUp, ImageIcon, LayoutGrid, Loader2, Palette, RotateCcw, Trash2, Type, TriangleAlert } from "lucide-react"
import { toast } from "sonner"
import { toastApiError } from "@/lib/api-error"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useMenusByTenant } from "@/features/menu/hooks/use-menus"
import { uploadMenuImage } from "@/features/menu/lib/upload-menu-image"
import { useMyTenant, useUpdateMyTenant } from "@/features/table/hooks/use-table-sessions"
import {
  contrastRatio,
  DEFAULT_COLORS,
  FONTS,
  mergeTheme,
  PRESETS,
  resolveLayout,
  safeLinkUrl,
} from "@/features/table-order/theme"
import type { MenuBanner, MenuTheme, MenuThemeColor, MenuThemeLayout } from "@/features/table-order/types"
import { cn } from "@/lib/utils"
import { MenuPreview } from "../components/menu-preview"

const COLOR_LABELS: Record<MenuThemeColor, string> = {
  bg: "Page background",
  surface: "Cards",
  surfaceMuted: "Inputs & chips",
  ink: "Primary (text & buttons)",
  onInk: "Text on primary",
  muted: "Secondary text",
  subtle: "Placeholder text",
  line: "Borders",
  pillBg: "Table pill background",
  pillFg: "Table pill text",
  accent: "Accent",
  success: "Open indicator",
  best: "Best seller badge",
}

const LAYOUT_TOGGLES: { key: Exclude<keyof MenuThemeLayout, "cardStyle">; label: string }[] = [
  { key: "showCover", label: "Banners" },
  { key: "showRestaurantCard", label: "Restaurant card" },
  { key: "showSearch", label: "Search bar" },
  { key: "showCategoryRail", label: "Category rail" },
  { key: "showBadges", label: "Item badges (Chef's Pick, Best Seller…)" },
]

const CONTRAST_PAIRS: { fg: MenuThemeColor; bg: MenuThemeColor; label: string }[] = [
  { fg: "ink", bg: "bg", label: "Primary text on the page" },
  { fg: "onInk", bg: "ink", label: "Button text" },
  { fg: "pillFg", bg: "pillBg", label: "Table pill" },
]

/** Theme keys each section owns; "reset" removes them so they inherit again. */
type SectionKey = "branding" | "colors" | "type" | "layout"
const SECTION_KEYS: Record<SectionKey, (keyof MenuTheme)[]> = {
  branding: ["logoUrl", "banners"],
  colors: ["colors"],
  type: ["font", "radius"],
  layout: ["layout"],
}

/** Edits the public QR menu design of the tenant or branch the user is in. */
export function MenuDesignPage() {
  const { data: tenant, isLoading } = useMyTenant()
  const update = useUpdateMyTenant()
  // Unsaved edits; null means "showing what is saved".
  const [draft, setDraft] = useState<MenuTheme | null>(null)
  const own = draft ?? tenant?.menuTheme ?? {}
  const dirty = draft !== null

  const isBranch = !!tenant?.parentTenantId
  const parent = tenant?.parentMenuTheme ?? null
  const theme = mergeTheme(parent, own)
  const colors = { ...DEFAULT_COLORS, ...theme.colors }
  const layout = resolveLayout(theme)

  const change = (next: MenuTheme) => setDraft(next)
  const reset = (section: SectionKey) => {
    const next = { ...own }
    for (const key of SECTION_KEYS[section]) delete next[key]
    change(next)
  }
  const hasOwn = (section: SectionKey) => SECTION_KEYS[section].some((k) => own[k] !== undefined)

  function save() {
    // A link type picked but left empty saves as "no link".
    const banners = own.banners?.map(({ imageUrl, menuId, url }) => ({
      imageUrl,
      ...(menuId && { menuId }),
      ...(url?.trim() && { url: url.trim() }),
    }))
    const menuTheme = banners ? { ...own, banners } : own
    update.mutate(
      { menuTheme: Object.keys(menuTheme).length > 0 ? menuTheme : null },
      {
        onSuccess: () => {
          setDraft(null)
          toast.success("Menu design saved. Open guest menus update right away.")
        },
        onError: (err) => toastApiError(err),
      },
    )
  }

  if (isLoading || !tenant) {
    return (
      <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-[600px] w-full rounded-3xl" />
      </div>
    )
  }

  const resetLabel = isBranch ? "Use master's" : "Reset to default"
  const sectionProps = (section: SectionKey) => ({
    inherited: isBranch && !hasOwn(section),
    onReset: hasOwn(section) ? () => reset(section) : undefined,
    resetLabel,
  })

  return (
    <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6">
      <PageHeader
        title="Guest Menu Design"
        description={
          isBranch
            ? `Design of ${tenant.name}'s QR menu. Anything you don't change here follows the master's design.`
            : `Design of ${tenant.name}'s QR menu. Branches use it too unless they override it.`
        }
        actions={
          <Button onClick={save} disabled={!dirty || update.isPending}>
            {update.isPending && <Loader2 className="size-4 animate-spin" />}
            Save design
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-6">
          <Section icon={ImageIcon} title="Branding" subtitle="Logo in the header and promo banners above the menu" {...sectionProps("branding")}>
            <ImageField
              label="Logo"
              hint="Square, at least 128×128"
              value={theme.logoUrl}
              onChange={(url) => change({ ...own, logoUrl: url })}
              previewClassName="size-16 rounded-xl"
            />
            <BannersEditor
              tenantId={tenant.id}
              banners={theme.banners ?? []}
              onChange={(banners) => change({ ...own, banners })}
            />
          </Section>

          <Section icon={Palette} title="Colors" subtitle="Start from a preset, then fine-tune any color" {...sectionProps("colors")}>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => change({ ...own, colors: preset.colors })}
                  className="flex items-center gap-2 rounded-full border border-[#E2EBEE] py-1 pr-3 pl-1 text-xs font-semibold hover:bg-[#F5F8F9]"
                >
                  <span className="flex overflow-hidden rounded-full border">
                    {(["bg", "ink", "accent"] as const).map((k) => (
                      <span key={k} className="size-4" style={{ background: preset.colors[k] }} />
                    ))}
                  </span>
                  {preset.name}
                </button>
              ))}
            </div>
            <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
              {(Object.keys(COLOR_LABELS) as MenuThemeColor[]).map((key) => (
                <label key={key} className="flex items-center gap-3 text-sm">
                  <input
                    type="color"
                    value={colors[key]}
                    onChange={(e) => change({ ...own, colors: { ...own.colors, [key]: e.target.value.toUpperCase() } })}
                    className="size-9 shrink-0 cursor-pointer rounded-lg border border-[#E2EBEE] bg-white p-0.5"
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-[#0F171A]">{COLOR_LABELS[key]}</span>
                    <span className="block font-mono text-xs text-[#64748B]">{colors[key]}</span>
                  </span>
                </label>
              ))}
            </div>
            {CONTRAST_PAIRS.filter((p) => contrastRatio(colors[p.fg], colors[p.bg]) < 4.5).map((p) => (
              <p key={p.label} className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                <TriangleAlert className="size-4 shrink-0" />
                {p.label} is hard to read (contrast {contrastRatio(colors[p.fg], colors[p.bg]).toFixed(1)}:1, aim for 4.5:1).
              </p>
            ))}
          </Section>

          <Section icon={Type} title="Font & shape" subtitle="Typeface and how rounded cards and buttons are" {...sectionProps("type")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="text-sm font-medium text-[#0F171A]">Font</span>
                <Select
                  value={theme.font ?? "jakarta"}
                  onValueChange={(font) => change({ ...own, font: font as MenuTheme["font"] })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FONTS.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <span className="text-sm font-medium text-[#0F171A]">Corners</span>
                <Segmented
                  value={theme.radius ?? "default"}
                  options={[
                    { value: "sharp", label: "Sharp" },
                    { value: "default", label: "Default" },
                    { value: "round", label: "Round" },
                  ]}
                  onChange={(radius) => change({ ...own, radius })}
                />
              </div>
            </div>
          </Section>

          <Section icon={LayoutGrid} title="Layout" subtitle="Choose which parts of the menu guests see" {...sectionProps("layout")}>
            <div className="grid gap-2 sm:grid-cols-2">
              {LAYOUT_TOGGLES.map(({ key, label }) => (
                <label key={key} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4"
                    checked={layout[key]}
                    onChange={(e) => change({ ...own, layout: { ...own.layout, [key]: e.target.checked } })}
                  />
                  {label}
                </label>
              ))}
            </div>
            <div className="space-y-1.5">
              <span className="text-sm font-medium text-[#0F171A]">Menu item style</span>
              <Segmented
                value={layout.cardStyle}
                options={[
                  { value: "grid", label: "Photo cards" },
                  { value: "list", label: "Compact list" },
                ]}
                onChange={(cardStyle) => change({ ...own, layout: { ...own.layout, cardStyle } })}
              />
            </div>
          </Section>
        </div>

        <div className="xl:sticky xl:top-0 xl:self-start xl:pt-2">
          <p className="mb-2 text-xs font-semibold tracking-wide text-[#64748B] uppercase">Live preview</p>
          <MenuPreview
            tenant={{ id: tenant.id, name: tenant.name, slug: tenant.slug, tagline: tenant.tagline, isOpen: true }}
            theme={theme}
          />
        </div>
      </div>
    </div>
  )
}

function Section({
  icon: Icon,
  title,
  subtitle,
  inherited,
  onReset,
  resetLabel,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  subtitle: string
  inherited: boolean
  onReset?: () => void
  resetLabel: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-4 rounded-3xl border border-[#E2EBEE] bg-white p-6 shadow-2xs">
      <div className="flex items-center gap-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#DCF29B] text-[#2B4208]">
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-base font-bold text-[#0F171A]">
            {title}
            {inherited && (
              <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold text-[#64748B]">
                From master
              </span>
            )}
          </h2>
          <p className="text-xs text-[#64748B]">{subtitle}</p>
        </div>
        {onReset && (
          <Button type="button" variant="ghost" size="sm" onClick={onReset}>
            <RotateCcw className="size-3.5" />
            {resetLabel}
          </Button>
        )}
      </div>
      {children}
    </section>
  )
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div role="radiogroup" className="inline-flex rounded-xl bg-[#F1F5F9] p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-lg px-3 py-1.5 text-sm font-medium text-[#64748B]",
            value === o.value && "bg-white text-[#0F171A] shadow-2xs",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function UploadButton({
  label,
  onUploaded,
  disabled,
}: {
  label: string
  onUploaded: (url: string) => void
  disabled?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    setUploading(true)
    try {
      onUploaded(await uploadMenuImage(file, "/uploads/branding"))
    } catch (err) {
      toastApiError(err, "Upload failed")
    } finally {
      setUploading(false)
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={handleFile}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={uploading || disabled}
        onClick={() => inputRef.current?.click()}
      >
        {uploading && <Loader2 className="size-3.5 animate-spin" />}
        {label}
      </Button>
    </>
  )
}

function ImageField({
  label,
  hint,
  value,
  onChange,
  previewClassName,
}: {
  label: string
  hint: string
  value?: string
  onChange: (url: string) => void
  previewClassName: string
}) {
  return (
    <div className="flex items-center gap-3">
      {value ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt={label} className={cn(previewClassName, "shrink-0 border border-[#E2EBEE] object-cover")} />
      ) : (
        <div className={cn(previewClassName, "grid shrink-0 place-items-center bg-[#F1F5F9] text-[#94A3B8]")}>
          <ImageIcon className="size-5" />
        </div>
      )}
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-medium text-[#0F171A]">{label}</p>
        <p className="text-xs text-[#64748B]">{hint}</p>
        <UploadButton label={value ? "Replace" : "Upload"} onUploaded={onChange} />
      </div>
    </div>
  )
}

const MAX_BANNERS = 6
type LinkKind = "none" | "menu" | "url"

/** Ordered banner list: one shows as a cover, several as a slider. */
function BannersEditor({
  tenantId,
  banners,
  onChange,
}: {
  tenantId: string
  banners: MenuBanner[]
  onChange: (banners: MenuBanner[]) => void
}) {
  const { data: menus } = useMenusByTenant(tenantId)
  const set = (i: number, banner: MenuBanner) => onChange(banners.map((b, j) => (j === i ? banner : b)))
  const move = (i: number, by: -1 | 1) => {
    const next = [...banners]
    ;[next[i], next[i + by]] = [next[i + by], next[i]]
    onChange(next)
  }
  const kind = (b: MenuBanner): LinkKind => (b.menuId !== undefined ? "menu" : b.url !== undefined ? "url" : "none")

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-[#0F171A]">Banners</p>
          <p className="text-xs text-[#64748B]">
            Wide, about 3:1. One banner is a cover; two or more become a slider. Up to {MAX_BANNERS}.
          </p>
        </div>
        <UploadButton
          label="Add banner"
          disabled={banners.length >= MAX_BANNERS}
          onUploaded={(imageUrl) => onChange([...banners, { imageUrl }])}
        />
      </div>

      {banners.map((banner, i) => (
        <div key={`${banner.imageUrl}-${i}`} className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#E2EBEE] p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={banner.imageUrl} alt={`Banner ${i + 1}`} className="h-14 w-40 shrink-0 rounded-lg object-cover" />
          <div className="flex min-w-[220px] flex-1 flex-col gap-2 sm:flex-row">
            <Select
              value={kind(banner)}
              onValueChange={(v) =>
                set(i, { imageUrl: banner.imageUrl, ...(v === "menu" && { menuId: "" }), ...(v === "url" && { url: "" }) })
              }
            >
              <SelectTrigger className="sm:w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No link</SelectItem>
                <SelectItem value="menu">Menu item</SelectItem>
                <SelectItem value="url">Web link</SelectItem>
              </SelectContent>
            </Select>
            {kind(banner) === "menu" && (
              <Select value={banner.menuId || undefined} onValueChange={(menuId) => set(i, { imageUrl: banner.imageUrl, menuId })}>
                <SelectTrigger className="min-w-0 flex-1">
                  <SelectValue placeholder="Choose a menu item" />
                </SelectTrigger>
                <SelectContent>
                  {menus?.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {kind(banner) === "url" && (
              <Input
                type="url"
                inputMode="url"
                placeholder="https://…"
                value={banner.url ?? ""}
                onChange={(e) => set(i, { imageUrl: banner.imageUrl, url: e.target.value })}
                aria-invalid={!!banner.url && !safeLinkUrl(banner.url)}
                className="min-w-0 flex-1"
              />
            )}
          </div>
          <div className="flex gap-1">
            <Button type="button" variant="ghost" size="icon" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
              <ArrowUp className="size-4" />
            </Button>
            <Button type="button" variant="ghost" size="icon" aria-label="Move down" disabled={i === banners.length - 1} onClick={() => move(i, 1)}>
              <ArrowDown className="size-4" />
            </Button>
            <Button type="button" variant="ghost" size="icon" aria-label="Remove banner" onClick={() => onChange(banners.filter((_, j) => j !== i))}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        </div>
      ))}
    </div>
  )
}
