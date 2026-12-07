/** Mirrors apps/api/src/modules/subscription/features.ts. */
export const FEATURE_KEYS = [
  "qr_ordering",
  "kitchen_display",
  "split_bill",
  "online_payment",
  "attendance",
  "branches",
  "customers",
  "feedback",
  "inventory",
  "menu_design",
] as const
export type FeatureKey = (typeof FEATURE_KEYS)[number]

export const FEATURE_LABELS: Record<FeatureKey, string> = {
  qr_ordering: "QR table ordering",
  kitchen_display: "Kitchen display",
  split_bill: "Split bill",
  online_payment: "Online payment",
  attendance: "Staff attendance",
  branches: "Multiple branches",
  customers: "Customer records",
  feedback: "Guest feedback",
  inventory: "Inventory",
  menu_design: "Guest menu design",
}

export const LIMIT_KEYS = ["maxBranches", "maxUsers", "maxTables", "maxMenus"] as const
export type LimitKey = (typeof LIMIT_KEYS)[number]
export type Limits = Record<LimitKey, number | null>

export const LIMIT_LABELS: Record<LimitKey, string> = {
  maxBranches: "Branches",
  maxUsers: "Users",
  maxTables: "Tables per outlet",
  maxMenus: "Menu items per outlet",
}

export type SubscriptionStatus = "trial" | "active" | "suspended" | "cancelled"
export type SubscriptionState = "active" | "grace" | "read_only"
export type BillingCycle = "monthly" | "yearly"
export type RequestStatus = "new" | "contacted" | "invoiced" | "done" | "rejected"
export type InvoiceStatus = "draft" | "sent" | "paid" | "void"

export type Plan = {
  id: string
  code: string
  name: string
  description: string | null
  priceMonthly: number
  priceYearly: number
  features: FeatureKey[]
  limits: Partial<Limits>
  isPublic: boolean
  sortOrder: number
}

/** The block /auth/me returns for TENANT users. */
export type SubscriptionSummary = {
  /** Days until the trial/paid period ends, or (in grace) until read-only; null = no end. */
  daysLeft: number | null
  planCode: string
  planName: string
  status: SubscriptionStatus
  state: SubscriptionState
  endsAt: string | null
  features: FeatureKey[]
  limits: Limits
}

export type Invoice = {
  id: string
  tenantId: string
  requestId: string | null
  invoiceNumber: string
  amount: number
  periodStart: string
  periodEnd: string
  status: InvoiceStatus
  hasFile: boolean
  fileUrl: string | null
  sentAt: string | null
  paidAt: string | null
  notes: string | null
  createdAt: string
}

export type SubscriptionRequest = {
  id: string
  tenantId: string
  planId: string
  billingCycle: BillingCycle
  kind: "new" | "upgrade" | "renewal"
  contactName: string
  contactEmail: string
  contactPhone: string | null
  message: string | null
  status: RequestStatus
  createdAt: string
  plan: { id: string; code: string; name: string }
  tenant?: { id: string; name: string; slug: string }
}

export type Usage = Record<LimitKey, number>

export type MySubscription = {
  tenantId: string
  planId: string | null
  planCode: string
  planName: string
  status: SubscriptionStatus
  billingCycle: BillingCycle
  state: SubscriptionState
  trialEndsAt: string | null
  currentPeriodEnd: string | null
  endsAt: string | null
  features: FeatureKey[]
  limits: Limits
  isBranch: boolean
  usage: Usage
  invoices: Invoice[]
  requests: SubscriptionRequest[]
  plans: Plan[]
}

export type SubscriptionRow = {
  id: string
  tenantId: string
  planId: string
  status: SubscriptionStatus
  billingCycle: BillingCycle
  trialEndsAt: string | null
  currentPeriodEnd: string | null
  featureOverrides: { add?: FeatureKey[]; remove?: FeatureKey[] }
  limitOverrides: Partial<Limits>
  subdomain: string | null
  notes: string | null
  state: SubscriptionState
  endsAt: string | null
}

export type AdminSubscriptionListItem = {
  tenant: { id: string; name: string; slug: string; city: string | null }
  plan: { id: string; code: string; name: string } | null
  openRequests: number
  subscription: SubscriptionRow | null
}

export type AdminSubscriptionDetail = {
  tenant: { id: string; name: string; slug: string; city: string | null; address: string | null; businessType: string | null }
  owner: { name: string; email: string; phone: string | null } | null
  subscription: SubscriptionRow | null
  plan: Plan | null
  entitlement: { features: FeatureKey[]; limits: Limits } | null
  usage: Usage
  invoices: Invoice[]
  requests: SubscriptionRequest[]
}

export const STATE_LABEL: Record<SubscriptionState, string> = {
  active: "Active",
  grace: "Grace period",
  read_only: "Read-only",
}

export const STATUS_LABEL: Record<SubscriptionStatus, string> = {
  trial: "Trial",
  active: "Active",
  suspended: "Suspended",
  cancelled: "Cancelled",
}

export function formatRupiah(amount: number) {
  return `Rp ${new Intl.NumberFormat("id-ID").format(amount)}`
}

export function formatDay(iso: string | null) {
  return iso ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(iso)) : "—"
}
