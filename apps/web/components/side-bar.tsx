"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import gsap from "gsap"
import type { FeatureKey } from "@/features/subscription/types"
import type { LucideIcon } from "lucide-react"
import {
  BarChart3,
  History,
  Receipt,
  TrendingUp,
  BookOpen,
  CreditCard,
  Inbox,
  Package2,
  Palette,
  CalendarCheck,
  ChefHat,
  Clock,
  Building2,
  Fingerprint,
  Store,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageSquareHeart,
  MonitorSmartphone,
  Package,
  Settings,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Monitor,
  User,
  Users,
  LayoutGrid,
  Wallet,
} from "lucide-react"

import { useLogout } from "@/features/auth/hooks/use-auth"
import { useMe } from "@/features/auth/hooks/use-me"
import { useUserPermissions } from "@/features/auth/hooks/use-permissions"
import { useOrdersAttentionCount } from "@/features/order/hooks/use-orders"
import { PERMISSIONS, type Permission } from "@/constants/permissions"
import { ConfirmationModal } from "@/components/confirmation-modals"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"

interface NavItem {
  title: string
  href: string
  icon: LucideIcon
  /** Empty = visible to all authenticated dashboard users */
  permissions?: Permission[]
  /** Hidden when the tenant's subscription doesn't include it. */
  feature?: FeatureKey
}

interface NavGroup {
  label: string
  /** Which login scopes see this group. Omit = all scopes. */
  scopes?: Array<"GLOBAL" | "TENANT">
  items: NavItem[]
}

// Each item lists what the page's own API calls require, so a role that can
// open the page always sees the link, and never the other way round.
const navGroups: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Operations",
    scopes: ["TENANT"],
    items: [
      // Ordered along a service: take orders → run the floor → cook → get paid.
      { title: "POS Cashier", href: "/pos", icon: Monitor, permissions: [PERMISSIONS.ORDER_CREATE, PERMISSIONS.ORDER_MANAGE] },
      { title: "Tables", href: "/tables", icon: LayoutGrid, permissions: [PERMISSIONS.TABLE_LIST] },
      { title: "Orders", href: "/order", icon: ShoppingCart, permissions: [PERMISSIONS.ORDER_LIST] },
      { title: "Kitchen TV", href: "/kitchen", icon: ChefHat, permissions: [PERMISSIONS.ORDER_LIST], feature: "kitchen_display" },
      { title: "Payments", href: "/payments", icon: Wallet, permissions: [PERMISSIONS.TRANSACTION_LIST] },
      { title: "Products", href: "/menu", icon: BookOpen, permissions: [PERMISSIONS.MENU_LIST] },
      { title: "Guest Menu Design", href: "/menu-design", icon: Palette, permissions: [PERMISSIONS.TENANT_MANAGE_OWN], feature: "menu_design" },
      { title: "Inventory", href: "/inventory", icon: Package, permissions: [PERMISSIONS.MENU_LIST], feature: "inventory" },
      { title: "Feedbacks", href: "/feedbacks", icon: MessageSquareHeart, permissions: [PERMISSIONS.FEEDBACK_LIST], feature: "feedback" },
    ],
  },
  {
    label: "Attendance",
    scopes: ["TENANT"],
    items: [
      { title: "Clock In", href: "/attendance/clock", icon: Fingerprint, permissions: [PERMISSIONS.ATTENDANCE_CLOCK], feature: "attendance" },
      { title: "Records", href: "/attendance", icon: CalendarCheck, permissions: [PERMISSIONS.ATTENDANCE_CLOCK, PERMISSIONS.ATTENDANCE_LIST], feature: "attendance" },
      { title: "Shifts", href: "/attendance/shifts", icon: Clock, permissions: [PERMISSIONS.SHIFT_LIST, PERMISSIONS.ATTENDANCE_CLOCK], feature: "attendance" },
      { title: "Devices", href: "/attendance/devices", icon: MonitorSmartphone, permissions: [PERMISSIONS.ATTENDANCE_CLOCK, PERMISSIONS.ATTENDANCE_MANAGE], feature: "attendance" },
      { title: "Rules", href: "/attendance/rules", icon: SlidersHorizontal, permissions: [PERMISSIONS.ATTENDANCE_MANAGE], feature: "attendance" },
    ],
  },
  {
    label: "Team Management",
    scopes: ["TENANT"],
    items: [
      { title: "Users", href: "/users", icon: Users, permissions: [PERMISSIONS.USER_LIST] },
      { title: "Roles", href: "/roles", icon: ShieldCheck, permissions: [PERMISSIONS.ROLE_LIST] },
      { title: "Branches", href: "/branches", icon: Store, permissions: [PERMISSIONS.BRANCH_LIST, PERMISSIONS.BRANCH_MANAGE], feature: "branches" },
      { title: "Subscription", href: "/subscription", icon: CreditCard, permissions: [PERMISSIONS.TENANT_MANAGE_OWN] },
    ],
  },
  // Platform admins: reports, tenant management and system setup only, never a tenant's operations.
  {
    label: "Reports",
    scopes: ["GLOBAL"],
    items: [
      { title: "Transactions", href: "/admin/reports/transactions", icon: Wallet, permissions: [PERMISSIONS.REPORT_VIEW] },
      { title: "Orders", href: "/admin/reports/orders", icon: ShoppingCart, permissions: [PERMISSIONS.REPORT_VIEW] },
      { title: "Restaurants & Branches", href: "/admin/reports/restaurants", icon: Store, permissions: [PERMISSIONS.REPORT_VIEW] },
      { title: "Usage", href: "/admin/reports/usage", icon: BarChart3, permissions: [PERMISSIONS.REPORT_VIEW] },
      { title: "Subscription Report", href: "/admin/reports/subscriptions", icon: TrendingUp, permissions: [PERMISSIONS.REPORT_VIEW] },
      { title: "Invoice Report", href: "/admin/reports/invoices", icon: Receipt, permissions: [PERMISSIONS.REPORT_VIEW] },
    ],
  },
  {
    label: "Tenants",
    scopes: ["GLOBAL"],
    items: [
      { title: "Tenants", href: "/tenants", icon: Building2, permissions: [PERMISSIONS.TENANT_LIST] },
      { title: "Subscriptions", href: "/admin/subscriptions", icon: CreditCard, permissions: [PERMISSIONS.SUBSCRIPTION_LIST, PERMISSIONS.SUBSCRIPTION_MANAGE] },
      { title: "Plan Requests", href: "/admin/subscription-requests", icon: Inbox, permissions: [PERMISSIONS.SUBSCRIPTION_LIST, PERMISSIONS.SUBSCRIPTION_MANAGE] },
      { title: "Plans", href: "/admin/plans", icon: Package2, permissions: [PERMISSIONS.PLAN_LIST, PERMISSIONS.PLAN_MANAGE] },
    ],
  },
  {
    label: "System",
    scopes: ["GLOBAL"],
    items: [
      { title: "Accounts", href: "/users", icon: Users, permissions: [PERMISSIONS.USER_LIST] },
      { title: "Roles", href: "/roles", icon: ShieldCheck, permissions: [PERMISSIONS.ROLE_LIST] },
      { title: "Default Roles", href: "/default-roles", icon: ShieldCheck, permissions: [PERMISSIONS.ROLE_PRESET_LIST, PERMISSIONS.ROLE_PRESET_MANAGE] },
      { title: "Permissions", href: "/permissions", icon: Lock, permissions: [PERMISSIONS.PERMISSION_LIST] },
      { title: "Activity Log", href: "/admin/audit-logs", icon: History, permissions: [PERMISSIONS.AUDIT_LIST] },
    ],
  },
]

// Module-level memory so the gliding pill animates smoothly from the previous
// item even across route transitions or remounts.
let lastPillRect: { x: number; y: number; width: number; height: number } | null = null

export function AppSidebar() {
  const pathname = usePathname()
  const [showLogoutModal, setShowLogoutModal] = useState(false)
  const { mutate: logout, isPending } = useLogout()
  const { permissions: userPermissions } = useUserPermissions()
  const { data: meData } = useMe()
  const userScope = meData?.scope ?? null
  const attention = useOrdersAttentionCount(
    userScope === "TENANT" && userPermissions.includes(PERMISSIONS.ORDER_LIST),
  )

  const allowedGroups = navGroups
    .filter((group) => !group.scopes?.length || (userScope && group.scopes.includes(userScope)))
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.feature && meData?.subscription && !meData.subscription.features.includes(item.feature)) {
          return false
        }
        if (item.permissions?.length && !item.permissions.some((p) => userPermissions.includes(p))) {
          return false
        }
        return true
      }),
    }))
    .filter((group) => group.items.length > 0)

  const contentRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<Record<string, HTMLLIElement | null>>({})
  const hasAnimatedPill = useRef(false)
  const [pendingHref, setPendingHref] = useState<string | null>(null)

  useEffect(() => {
    setPendingHref(null)
  }, [pathname])

  const matchedHref =
    allowedGroups
      .flatMap((g) => g.items)
      .filter(
        (item) =>
          pathname === item.href ||
          (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`)),
      )
      .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null

  const activeHref = pendingHref ?? matchedHref

  useLayoutEffect(() => {
    const container = contentRef.current
    const pill = pillRef.current
    if (!container || !pill) return

    const activeEl = activeHref ? itemRefs.current[activeHref] : null
    if (!activeEl) {
      gsap.set(pill, { opacity: 0 })
      return
    }

    const measure = () => {
      const containerRect = container.getBoundingClientRect()
      const itemRect = activeEl.getBoundingClientRect()
      return {
        x: itemRect.left - containerRect.left,
        y: itemRect.top - containerRect.top + container.scrollTop,
        width: itemRect.width,
        height: itemRect.height,
      }
    }

    const target = measure()
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches

    if (reduced || (!hasAnimatedPill.current && !lastPillRect)) {
      gsap.set(pill, { ...target, opacity: 1 })
    } else {
      if (!hasAnimatedPill.current && lastPillRect) {
        gsap.set(pill, { ...lastPillRect, opacity: 1 })
      }
      gsap.to(pill, {
        ...target,
        opacity: 1,
        duration: 0.42,
        ease: "power3.out",
        overwrite: "auto",
      })
    }

    lastPillRect = target
    hasAnimatedPill.current = true

    // Subtle pop on the active icon badge
    if (!reduced) {
      const badge = activeEl.querySelector("[data-nav-icon]")
      if (badge) {
        gsap.fromTo(
          badge,
          { scale: 0.8 },
          { scale: 1, duration: 0.35, ease: "back.out(2)", overwrite: "auto" },
        )
      }
    }

    // Keep pill aligned during & after sidebar collapse/expand transitions.
    let lastWidth = container.clientWidth
    const ro = new ResizeObserver(() => {
      if (container.clientWidth === lastWidth) return
      lastWidth = container.clientWidth
      const next = measure()
      lastPillRect = next
      gsap.set(pill, { ...next, opacity: 1 })
    })
    ro.observe(container)

    const onTransitionEnd = (e: TransitionEvent) => {
      if (e.propertyName === "width" || e.propertyName === "left") {
        const next = measure()
        lastPillRect = next
        gsap.set(pill, { ...next, opacity: 1 })
      }
    }
    container.addEventListener("transitionend", onTransitionEnd)

    return () => {
      ro.disconnect()
      container.removeEventListener("transitionend", onTransitionEnd)
    }
  }, [activeHref, allowedGroups.length])

  useEffect(() => {
    return () => {
      hasAnimatedPill.current = false
    }
  }, [])

  return (
    <>
      <ConfirmationModal
        open={showLogoutModal}
        onOpenChange={setShowLogoutModal}
        onConfirm={() => logout()}
        title="Sign out"
        description="Are you sure you want to sign out?"
        confirmLabel="Sign out"
        isPending={isPending}
      />
      <Sidebar collapsible="icon" className="border-r-0 bg-[#EFF5F7]">
        <SidebarHeader className="px-3 pt-4 pb-2 group-data-[collapsible=icon]:px-1.5">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                size="lg"
                asChild
                className="rounded-2xl hover:bg-white/70 group-data-[collapsible=icon]:justify-center"
              >
                <Link href="/dashboard">
                  <div className="flex aspect-square size-9 shrink-0 items-center justify-center rounded-xl bg-[#0F171A] text-white font-extrabold text-sm shadow-xs group-data-[collapsible=icon]:size-8">
                    O
                  </div>
                  <div className="flex flex-col gap-0.5 leading-none group-data-[collapsible=icon]:hidden">
                    <span className="font-bold tracking-tight text-[#0F171A]">Oryx POS</span>
                    <span className="text-[11px] font-medium text-[#64748B]">Restaurant Hub</span>
                  </div>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent ref={contentRef} className="relative px-2 group-data-[collapsible=icon]:px-0">
          {/* GSAP gliding active pill */}
          <div
            ref={pillRef}
            aria-hidden
            className="pointer-events-none absolute top-0 left-0 z-0 rounded-full bg-[#0F171A] opacity-0 shadow-sm"
          />

          {allowedGroups.map((group) => (
            <SidebarGroup key={group.label} className="relative z-10 py-1.5 group-data-[collapsible=icon]:px-1.5">
              <SidebarGroupLabel className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                {group.label}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-1 group-data-[collapsible=icon]:items-center">
                  {group.items.map((item) => {
                    const active = item.href === activeHref
                    return (
                      <SidebarMenuItem
                        key={item.href}
                        ref={(el) => {
                          itemRefs.current[item.href] = el
                        }}
                      >
                        <SidebarMenuButton
                          asChild
                          isActive={active}
                          tooltip={item.title}
                          className={
                            active
                              ? "h-10 rounded-full bg-transparent! data-active:bg-transparent! text-white! font-semibold transition-colors duration-200 hover:bg-transparent! hover:text-white! group-data-[collapsible=icon]:size-9! group-data-[collapsible=icon]:p-0! group-data-[collapsible=icon]:justify-center!"
                              : "h-10 rounded-full text-[#334155] font-medium transition-all duration-200 hover:translate-x-0.5 hover:bg-white/80 hover:text-[#0F171A] group-data-[collapsible=icon]:size-9! group-data-[collapsible=icon]:p-0! group-data-[collapsible=icon]:justify-center! group-data-[collapsible=icon]:hover:translate-x-0"
                          }
                        >
                          <Link
                            href={item.href}
                            prefetch={true}
                            onClick={() => {
                              if (item.href !== pathname) {
                                setPendingHref(item.href)
                              }
                            }}
                          >
                            <span
                              data-nav-icon
                              className={
                                active
                                  ? "grid size-7 shrink-0 place-items-center rounded-full bg-white/15 text-white transition-colors duration-200"
                                  : "grid size-7 shrink-0 place-items-center rounded-full bg-white text-[#0F171A] shadow-2xs transition-colors duration-200"
                              }
                            >
                              <item.icon className="size-3.5" />
                            </span>
                            <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                          </Link>
                        </SidebarMenuButton>
                        {item.href === "/order" && attention > 0 && (
                          <SidebarMenuBadge className="rounded-full bg-[#F3AEAE] px-2 text-[#5C1919] font-bold">
                            {attention}
                            <span className="sr-only"> need attention</span>
                          </SidebarMenuBadge>
                        )}
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>

        <SidebarFooter className="p-3 group-data-[collapsible=icon]:p-1.5">
          {/* Floating User Profile & Settings Dock */}
          <div className="rounded-2xl border border-[#E2EBEE] bg-white p-2.5 shadow-sm group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:shadow-none">
            {!meData ? (
              <div className="flex items-center gap-2.5">
                <Skeleton className="size-9 rounded-full" />
                <div className="flex flex-col gap-1 overflow-hidden group-data-[collapsible=icon]:hidden">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-3 w-28" />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <Link
                  href="/settings"
                  title="User Settings"
                  className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl transition hover:opacity-85 group-data-[collapsible=icon]:flex-none"
                >
                  {meData.avatarUrl ? (
                    <img
                      src={meData.avatarUrl}
                      alt={meData.name}
                      className="size-9 shrink-0 rounded-full object-cover border border-[#E2EBEE]"
                    />
                  ) : (
                    <div className="flex aspect-square size-9 shrink-0 items-center justify-center rounded-full bg-[#DCF29B] text-xs font-extrabold text-[#2B4208]">
                      {meData.name
                        .split(" ")
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase() || <User className="size-4" />}
                    </div>
                  )}
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-none group-data-[collapsible=icon]:hidden">
                    <span className="truncate text-sm font-semibold text-[#0F171A]">
                      {meData.name}
                    </span>
                    <span className="truncate text-[11px] text-[#64748B]">
                      {meData.email}
                    </span>
                  </div>
                </Link>

                <div className="flex items-center gap-1 shrink-0 group-data-[collapsible=icon]:hidden">
                  <Link
                    href="/settings"
                    title="Profile & Password Settings"
                    className="grid size-8 place-items-center rounded-full bg-[#F5F8FA] text-[#0F171A] transition hover:bg-[#DCF29B] hover:text-[#2B4208]"
                  >
                    <Settings className="size-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShowLogoutModal(true)}
                    title="Sign out"
                    className="grid size-8 place-items-center rounded-full bg-[#F5F8FA] text-destructive transition hover:bg-destructive/10"
                  >
                    <LogOut className="size-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </SidebarFooter>

        <SidebarRail />
      </Sidebar>
    </>
  )
}
