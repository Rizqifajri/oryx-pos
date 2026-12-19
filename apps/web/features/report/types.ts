import type { AttentionReason, SubscriptionStatus } from "@/features/dashboard/types"

/** Money is integer cents everywhere in these reports. */
export type Period = { from: string; to: string }
export type Paged<T> = { rows: T[]; page: number; limit: number; total: number }
export type Breakdown = { key: string; count: number; total: number }
export type DayPoint = { date: string; count: number; total: number }

export type TransactionReport = Paged<TransactionRow> & {
  period: Period
  totals: { count: number; subtotal: number; tax: number; service: number; total: number }
  byMethod: Breakdown[]
  methods: string[]
  trend: DayPoint[]
}
export type TransactionRow = {
  id: string
  date: string
  restaurant: string
  outlet: string
  isBranch: boolean
  paymentMethod: string
  orderId: string
  orderStatus: string | null
  subtotal: number
  tax: number
  service: number
  total: number
}

export type OrderStatus = "NEW" | "PROCESSING" | "COMPLETED" | "CANCELED"
export type OrderReport = Paged<OrderRow> & {
  period: Period
  totals: { count: number; total: number }
  byStatus: Breakdown[]
  bySource: Breakdown[]
  trend: DayPoint[]
}
export type OrderRow = {
  id: string
  date: string
  restaurant: string
  outlet: string
  isBranch: boolean
  table: string | null
  source: "qr" | "pos"
  status: OrderStatus
  paymentMethod: string | null
  total: number
}

export type OutletRow = {
  id: string
  name: string
  slug: string
  parentTenantId: string | null
  parentName: string | null
  kind: "main" | "branch"
  restaurant: string
  isOpen: boolean
  city: string | null
  province: string | null
  country: string | null
  address: string | null
  businessType: string | null
  createdAt: string
  planId: string | null
  planName: string | null
  status: SubscriptionStatus | null
  staff: number
  tables: number
  menus: number
  availableMenus: number
  categories: number
  orders: number
  lastOrderAt: string | null
  gmv: number
  attendanceSessions: number
  workHours: number
  lateSessions: number
  feedbackCount: number
  avgRating: number | null
}

export type TenantReport = {
  period: Period
  totals: { outlets: number; mains: number; branches: number; open: number; staff: number; orders: number; gmv: number }
  options: { cities: string[]; businessTypes: string[] }
  rows: OutletRow[]
}

export type UsageReport = {
  period: Period
  totals: {
    outlets: number
    menus: number
    categories: number
    tables: number
    staff: number
    attendanceSessions: number
    workHours: number
    feedbackCount: number
    avgRating: number | null
  }
  rows: OutletRow[]
}

export type SubscriptionReportRow = {
  id: string
  name: string
  slug: string
  city: string | null
  createdAt: string
  planId: string | null
  plan: string | null
  status: SubscriptionStatus | null
  billingCycle: "monthly" | "yearly" | null
  endsAt: string | null
  branches: number
  staff: number
  orders: number
  gmv: number
  mrr: number
  lastOrderAt: string | null
  attention: AttentionReason[]
}
export type GroupRow = { key: string; count: number; mrr: number }
export type SubscriptionReport = {
  totals: { accounts: number; mrr: number; arr: number; paying: number; trials: number }
  byPlan: GroupRow[]
  byStatus: GroupRow[]
  byCycle: GroupRow[]
  attention: Partial<Record<AttentionReason, number>>
  requests: Partial<Record<"new" | "contacted" | "invoiced" | "done" | "rejected", number>>
  rows: SubscriptionReportRow[]
}

export type InvoiceStatus = "draft" | "sent" | "paid" | "void"
export type InvoiceReport = Paged<InvoiceRow> & { period: Period; byStatus: Breakdown[] }
export type InvoiceRow = {
  id: string
  invoiceNumber: string
  tenantId: string
  restaurant: string
  amount: number
  periodStart: string
  periodEnd: string
  status: InvoiceStatus
  sentAt: string | null
  paidAt: string | null
  createdAt: string
}

export type TenantHubReport = {
  period: Period
  outlets: OutletRow[]
  totals: { count: number; subtotal: number; tax: number; service: number; total: number; orders: number; orderSales: number }
  byMethod: Breakdown[]
  byStatus: Breakdown[]
  bySource: Breakdown[]
  trend: { date: string; gmv: number; orders: number; signups: number }[]
}

export type AuditRow = {
  id: string
  createdAt: string
  action: string
  actorEmail: string | null
  tenantId: string | null
  tenantName: string | null
  targetId: string | null
  details: Record<string, unknown>
}
export type AuditReport = Paged<AuditRow>
