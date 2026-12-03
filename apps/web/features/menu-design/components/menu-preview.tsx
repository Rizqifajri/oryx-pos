"use client"

import { GuestCartProvider } from "@/features/table-order/cart-store"
import { BannerSlider } from "@/features/table-order/components/banner-slider"
import { CategoryRail, MenuSearch, SectionHeader } from "@/features/table-order/components/menu-browse"
import { MenuHeader, RestaurantCard } from "@/features/table-order/components/menu-header"
import { MenuItemCard } from "@/features/table-order/components/menu-item-card"
import { categoryIcon, PopularIcon } from "@/features/table-order/components/primitives"
import { MENU_FONT_VARS } from "@/features/table-order/fonts"
import { resolveLayout, themeCssVars } from "@/features/table-order/theme"
import type { MenuItem, MenuTheme, PublicTenant } from "@/features/table-order/types"

const SAMPLE_TABLE = { id: "preview", name: "12" }

const SAMPLE_ITEMS: MenuItem[] = [
  {
    id: "p1", categoryId: "c1", name: "Truffle Cream Fettuccine",
    description: "Handmade fettuccine with wild mushroom and truffle cream.",
    price: 7_800_000, imageUrl: null, isAvailable: true, isPopular: true, badge: "chef_pick",
  },
  {
    id: "p2", categoryId: "c1", name: "Iced Palm Sugar Latte",
    description: "Double espresso, fresh milk and Javanese palm sugar.",
    price: 3_800_000, imageUrl: null, isAvailable: true, isPopular: true, badge: "best_seller",
  },
  {
    id: "p3", categoryId: "c1", name: "Basque Cheesecake",
    description: "Burnt top, creamy centre.",
    price: 4_500_000, imageUrl: null, isAvailable: false, isPopular: true, badge: null,
  },
]

const SAMPLE_RAIL = [
  { id: "populer", label: "Populer", icon: PopularIcon },
  ...["Makanan", "Kopi", "Dessert"].map((name) => ({ id: name, label: name, icon: categoryIcon(name) })),
]

const noop = () => {}

/**
 * The real guest-menu components with sample data, themed through CSS
 * variables scoped to this box so the dashboard itself is unaffected.
 */
export function MenuPreview({ tenant, theme }: { tenant: PublicTenant; theme: MenuTheme }) {
  const layout = resolveLayout(theme)
  const vars = { ...MENU_FONT_VARS, ...themeCssVars(theme) } as React.CSSProperties

  return (
    <GuestCartProvider tableToken="menu-design-preview">
      <div
        lang="id"
        style={vars}
        aria-label="Pratinjau menu tamu"
        className="public-menu relative h-[720px] overflow-y-auto xl:h-[min(720px,calc(100dvh-40px))] rounded-xl border bg-pm-bg text-pm-ink"
      >
        <MenuHeader
          tenant={tenant}
          table={SAMPLE_TABLE}
          logoUrl={theme.logoUrl}
          onCallWaiter={noop}
          onSearch={layout.showSearch ? noop : undefined}
          onProfile={noop}
        />
        <main className="space-y-3 px-3 pt-1 pb-6">
          {layout.showCover && theme.banners && <BannerSlider banners={theme.banners} />}
          {layout.showRestaurantCard && (
            <RestaurantCard tenant={tenant} table={SAMPLE_TABLE} logoUrl={theme.logoUrl} />
          )}
          {layout.showSearch && <MenuSearch value="" onChange={noop} onFilter={noop} filterActive={false} />}
          <div className="flex gap-3">
            {layout.showCategoryRail && (
              <div className="w-12 shrink-0">
                <CategoryRail entries={SAMPLE_RAIL} activeId="populer" onSelect={noop} />
              </div>
            )}
            <section className="min-w-0 flex-1">
              <SectionHeader id="preview-heading" title="Pilihan Populer" count={SAMPLE_ITEMS.length} />
              <div className="grid gap-3">
                {SAMPLE_ITEMS.map((item) => (
                  <MenuItemCard
                    key={item.id}
                    item={item}
                    canOrder
                    onOpen={noop}
                    variant={layout.cardStyle}
                    showBadge={layout.showBadges}
                  />
                ))}
              </div>
            </section>
          </div>
        </main>
      </div>
    </GuestCartProvider>
  )
}
