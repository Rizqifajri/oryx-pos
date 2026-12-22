import type { OpeningHours } from "@/features/branch/hooks/use-branches"
import type { Rates } from "@/lib/pricing"
export type MenuBadge = "chef_pick" | "best_seller" | "new" | "spicy"

export type MenuThemeColor =
  | "bg" | "surface" | "surfaceMuted" | "ink" | "onInk" | "muted" | "subtle"
  | "line" | "pillBg" | "pillFg" | "accent" | "success" | "best"

export type MenuThemeLayout = Partial<{
  showCover: boolean
  showRestaurantCard: boolean
  showSearch: boolean
  showCategoryRail: boolean
  showBadges: boolean
  cardStyle: "grid" | "list"
}>

/** A cover banner; it may open a menu item or an external link (not both). */
export type MenuBanner = { imageUrl: string; menuId?: string; url?: string }

/** Public menu design. Unset fields inherit the master tenant, then the default design. */
export type MenuTheme = {
  /** Presigned URLs when read from the API. */
  logoUrl?: string
  /** One = static cover, several = slider. */
  banners?: MenuBanner[]
  colors?: Partial<Record<MenuThemeColor, string>>
  font?: "jakarta" | "inter" | "poppins" | "playfair"
  radius?: "sharp" | "default" | "round"
  layout?: MenuThemeLayout
}

export type PublicTenant = {
  id: string
  name: string
  slug: string
  tagline: string | null
  isOpen: boolean
  phone?: string | null
  openingHours?: OpeningHours | null
  /** The outlet's tax / service, for the cart estimate. */
  rates?: Rates
  menuTheme?: MenuTheme | null
  /** The master's theme when this tenant is a branch (it inherits unset fields). */
  parentMenuTheme?: MenuTheme | null
  /** Subscription features; missing on an old cached session = treat all as on. */
  features?: string[]
}

export type PublicTable = { id: string; name: string }

/** Response of POST /public/tables/:qrToken/session, cached per table token. */
export type GuestSession = {
  guestToken: string
  sessionId: string
  table: PublicTable
  tenant: PublicTenant
}

export type MenuCategory = { id: string; name: string }

export type MenuItem = {
  id: string
  categoryId: string
  name: string
  description: string
  /** Integer cents. */
  price: number
  imageUrl: string | null
  isAvailable: boolean
  isPopular: boolean
  badge: MenuBadge | null
}

export type PublicMenu = { categories: MenuCategory[]; items: MenuItem[] }

export type OrderStatus = "NEW" | "PROCESSING" | "COMPLETED" | "CANCELED"

export type SessionOrderItem = {
  id: string
  menuId: string
  menuName: string
  imageUrl: string | null
  quantity: number
  price: number
  note: string | null
}

export type SessionOrder = {
  id: string
  sessionId: string
  status: OrderStatus
  totalPrice: number
  submittedAt: string
  isPaid: boolean
  items: SessionOrderItem[]
}

export type BillPayment = {
  id: string
  status: "pending" | "success" | "failed" | "expired"
  amount: number
  snapToken: string | null
  snapRedirectUrl: string | null
  expiresAt: string
  paymentType: string | null
}

export type BillShare = {
  id: string
  label: string
  amount: number
  status: "pending" | "paid"
  paymentMethod: string | null
  paidAt: string | null
  items: { orderItemId: string; quantity: number }[]
  /** In-flight online payment for this share, if any. */
  payment: BillPayment | null
}

export type Bill = {
  id: string | null
  status: "open" | "locked" | "paid"
  subtotal: number
  taxAmount: number
  serviceAmount: number
  totalAmount: number
  paymentMethod: string | null
  lockedAt: string | null
  paidAt: string | null
  payment: BillPayment | null
  /** Set while the bill is divided into shares. */
  splitMode: "equal" | "items" | "custom" | null
  shares: BillShare[]
}

export type ServiceRequestType = "call_waiter" | "water" | "cutlery" | "bill" | "move_table"

export type SessionView = {
  session: {
    id: string
    status: "open" | "billing" | "closed"
    openedAt: string
    closedAt: string | null
    /** Staff merged this table into another tab; the device follows it. */
    mergedIntoSessionId: string | null
  }
  table: PublicTable | null
  tenant: PublicTenant | null
  orders: SessionOrder[]
  bill: Bill
  /** ISO time each request type can be sent again. */
  serviceCooldowns: Partial<Record<ServiceRequestType, string>>
}

export type SubmitOrderLine = {
  menuId: string
  quantity: number
  note?: string
  unitPrice?: number
}
