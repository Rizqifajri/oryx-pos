import type { Category, Menu } from "@/features/menu/types"
import type { Tenant } from "@/features/tenant/types"
import type { User } from "@/features/user/types"

export type DashboardOrder = {
  id: string
  tenantId: string
  tableId: string
  customerId?: string
  status: string
  totalPrice?: number
  totalAmount?: number
  createdAt: string
}

export type StatSegment = {
  key: string
  label: string
  value: number
  color: string
}

export type TenantDashboardStats = {
  tenantName: string
  categoryCount: number
  menuCount: number
  userCount: number
  orderCount: number
  availableMenuCount: number
  unavailableMenuCount: number
  ordersToday: number
  activeOrders: number
  orderStatusSegments: StatSegment[]
  menusByCategorySegments: StatSegment[]
}

export type TenantRawData = {
  tenant: Tenant | null
  categories: Category[]
  menus: Menu[]
  users: User[]
  orders: DashboardOrder[]
}

export type AttentionReason = "read_only" | "grace" | "ending_soon" | "inactive"
export type SubscriptionStatus = "trial" | "active" | "suspended" | "cancelled"

/** GET /admin/reports/overview. Money is integer cents; aggregates only. */
export type PlatformReport = {
  period: { days: number; from: string; to: string }
  totals: {
    tenants: number
    branches: number
    newTenants: number
    activeTenants: number
    mrr: number
    gmv: number
    orders: number
    outstandingInvoices: { count: number; amount: number }
    paidInvoices: number
    pendingRequests: number
    needsAttention: number
  }
  subscriptionsByStatus: Partial<Record<SubscriptionStatus | "none", number>>
  trend: { date: string; orders: number; gmv: number; signups: number }[]
  tenants: PlatformTenantRow[]
}

export type PlatformTenantRow = {
  id: string
  name: string
  slug: string
  city: string | null
  createdAt: string
  plan: string | null
  status: SubscriptionStatus | null
  endsAt: string | null
  branches: number
  staff: number
  orders: number
  gmv: number
  mrr: number
  lastOrderAt: string | null
  attention: AttentionReason[]
}
