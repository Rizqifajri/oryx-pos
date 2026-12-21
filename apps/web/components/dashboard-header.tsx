"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  BookOpen,
  Palette,
  CalendarCheck,
  ChefHat,
  Fingerprint,
  LayoutDashboard,
  LayoutGrid,
  MessageSquareHeart,
  Monitor,
  Search,
  ShoppingCart,
  Users,
  Wallet,
} from "lucide-react"
import { SidebarTrigger } from "@/components/ui/sidebar"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { BranchSwitcher } from "@/features/branch/components/branch-switcher"
import { useUserPermissions } from "@/features/auth/hooks/use-permissions"
import { useMe } from "@/features/auth/hooks/use-me"
import { PERMISSIONS, type Permission } from "@/constants/permissions"
import type { FeatureKey } from "@/features/subscription/types"

const QUICK_ROUTES: {
  title: string
  href: string
  icon: typeof LayoutDashboard
  permissions?: Permission[]
  feature?: FeatureKey
}[] = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "POS Cashier", href: "/pos", icon: Monitor, permissions: [PERMISSIONS.ORDER_CREATE, PERMISSIONS.ORDER_MANAGE] },
  { title: "Tables", href: "/tables", icon: LayoutGrid, permissions: [PERMISSIONS.TABLE_LIST] },
  { title: "Orders", href: "/order", icon: ShoppingCart, permissions: [PERMISSIONS.ORDER_LIST] },
  { title: "Kitchen TV", href: "/kitchen", icon: ChefHat, permissions: [PERMISSIONS.ORDER_LIST], feature: "kitchen_display" },
  { title: "Payments", href: "/payments", icon: Wallet, permissions: [PERMISSIONS.TRANSACTION_LIST] },
  { title: "Products", href: "/menu", icon: BookOpen, permissions: [PERMISSIONS.MENU_LIST] },
  { title: "Guest Menu Design", href: "/menu-design", icon: Palette, permissions: [PERMISSIONS.TENANT_MANAGE_OWN], feature: "menu_design" },
  { title: "Clock In", href: "/attendance/clock", icon: Fingerprint, permissions: [PERMISSIONS.ATTENDANCE_CLOCK], feature: "attendance" },
  { title: "Attendance", href: "/attendance", icon: CalendarCheck, permissions: [PERMISSIONS.ATTENDANCE_CLOCK, PERMISSIONS.ATTENDANCE_LIST], feature: "attendance" },
  { title: "Feedbacks", href: "/feedbacks", icon: MessageSquareHeart, permissions: [PERMISSIONS.FEEDBACK_LIST], feature: "feedback" },
  { title: "Users", href: "/users", icon: Users, permissions: [PERMISSIONS.USER_LIST] },
]

export function DashboardHeader() {
  const router = useRouter()
  const { permissions } = useUserPermissions()
  const { data: me } = useMe()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setOpen((prev) => !prev)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const allowedRoutes = QUICK_ROUTES.filter(
    (r) => !r.permissions?.length || r.permissions.some((p) => permissions.includes(p)),
  )
    // Feature routes are tenant tools; platform admins never see them.
    .filter((r) => !r.feature || (me?.scope === "TENANT" && (!me.subscription || me.subscription.features.includes(r.feature))))
    .filter((r) => r.title.toLowerCase().includes(query.trim().toLowerCase()))

  const canPos =
    permissions.includes(PERMISSIONS.ORDER_CREATE) ||
    permissions.includes(PERMISSIONS.ORDER_MANAGE)

  return (
    <>
      <header data-dashboard-header className="flex h-16 shrink-0 items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <SidebarTrigger className="size-9 shrink-0 rounded-full border border-[#E2EBEE] bg-white shadow-2xs hover:bg-white/90" />

          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Search pages"
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#E2EBEE] bg-white text-[#64748B] shadow-2xs transition hover:border-[#CBD5E1] sm:h-10 sm:w-full sm:max-w-sm sm:justify-between sm:gap-2 sm:px-4"
          >
            <span className="flex min-w-0 items-center gap-2 truncate">
              <Search className="size-4 shrink-0 text-[#64748B]" />
              <span className="hidden truncate sm:inline">Search pages…</span>
            </span>
            <kbd className="hidden items-center rounded-full bg-[#F5F8FA] px-2 py-0.5 font-mono text-[11px] font-medium text-[#64748B] sm:inline-flex">
              ⌘K
            </kbd>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <BranchSwitcher />
          {canPos && (
            <Link
              href="/pos?focus=1"
              className="hidden sm:inline-flex h-9 items-center gap-2 rounded-full border border-[#E2EBEE] bg-white px-4 text-xs font-semibold text-[#0F171A] shadow-2xs transition hover:bg-[#DCF29B] hover:border-[#C7E86B] hover:text-[#2B4208]"
            >
              <Monitor className="size-3.5" />
              Open POS
            </Link>
          )}
        </div>
      </header>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl border-[#E2EBEE] p-5">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Quick navigation</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-full border border-[#E2EBEE] bg-[#F5F8FA] px-3.5 h-10">
              <Search className="size-4 text-[#64748B]" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a page name..."
                className="w-full bg-transparent text-sm outline-none placeholder:text-[#94A3B8]"
              />
            </div>
            <div className="max-h-64 space-y-1 overflow-y-auto">
              {allowedRoutes.map((route) => (
                <button
                  key={route.href}
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    setQuery("")
                    router.push(route.href)
                  }}
                  className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-medium text-[#0F171A] transition hover:bg-[#F5F8FA]"
                >
                  <span className="grid size-8 place-items-center rounded-full bg-[#EFF5F7] text-[#0F171A]">
                    <route.icon className="size-4" />
                  </span>
                  <span>{route.title}</span>
                </button>
              ))}
              {allowedRoutes.length === 0 && (
                <p className="py-6 text-center text-xs text-[#64748B]">No matching pages.</p>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
