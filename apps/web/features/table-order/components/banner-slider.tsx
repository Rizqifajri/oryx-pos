"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { safeLinkUrl } from "../theme"
import type { MenuBanner, MenuItem } from "../types"

const AUTOPLAY_MS = 5000

/**
 * Cover banners: one is a static cover, several become a swipeable slider
 * (CSS scroll-snap) that auto-advances until the guest interacts with it.
 * A banner opens its menu item, or its link in a new tab.
 */
export function BannerSlider({
  banners,
  items,
  onOpenItem,
}: {
  banners: MenuBanner[]
  items?: MenuItem[]
  onOpenItem?: (item: MenuItem) => void
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const many = banners.length > 1

  useEffect(() => {
    if (!many || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = setInterval(() => {
      const track = trackRef.current
      if (!track) return
      const next = (Math.round(track.scrollLeft / track.clientWidth) + 1) % banners.length
      track.scrollTo({ left: next * track.clientWidth, behavior: "smooth" })
    }, AUTOPLAY_MS)
    return () => clearInterval(id)
  }, [many, paused, banners.length])

  if (banners.length === 0) return null

  const goTo = (index: number) => {
    const track = trackRef.current
    track?.scrollTo({ left: index * track.clientWidth, behavior: "smooth" })
  }

  return (
    <section
      aria-roledescription={many ? "carousel" : undefined}
      aria-label="Promo"
      className="relative"
      onPointerDown={() => setPaused(true)}
      onFocus={() => setPaused(true)}
    >
      <div
        ref={trackRef}
        onScroll={(e) => {
          const t = e.currentTarget
          setActive(Math.round(t.scrollLeft / t.clientWidth))
        }}
        className="pm-no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-pm-lg"
      >
        {banners.map((banner, i) => (
          <div
            key={`${banner.imageUrl}-${i}`}
            aria-roledescription={many ? "slide" : undefined}
            aria-label={many ? `${i + 1} dari ${banners.length}` : undefined}
            className="w-full shrink-0 snap-start"
          >
            <BannerLink banner={banner} items={items} onOpenItem={onOpenItem} />
          </div>
        ))}
      </div>
      {many && (
        <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
          {banners.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Banner ${i + 1}`}
              aria-current={i === active || undefined}
              onClick={() => goTo(i)}
              className={cn(
                "h-1.5 rounded-full bg-pm-surface/70 transition-all",
                i === active ? "w-4 bg-pm-surface" : "w-1.5",
              )}
            />
          ))}
        </div>
      )}
    </section>
  )
}

function BannerLink({
  banner,
  items,
  onOpenItem,
}: {
  banner: MenuBanner
  items?: MenuItem[]
  onOpenItem?: (item: MenuItem) => void
}) {
  // eslint-disable-next-line @next/next/no-img-element
  const image = <img src={banner.imageUrl} alt="" className="aspect-[3/1] w-full object-cover" />
  const href = safeLinkUrl(banner.url)
  // A branch inheriting the master's banners has its own menu ids, so an
  // unknown menuId just leaves the banner unclickable.
  const item = banner.menuId ? items?.find((i) => i.id === banner.menuId) : undefined

  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label="Buka promo" className="block">
        {image}
      </a>
    )
  }
  if (item && onOpenItem) {
    return (
      <button type="button" onClick={() => onOpenItem(item)} aria-label={`Lihat ${item.name}`} className="block w-full">
        {image}
      </button>
    )
  }
  return image
}
