import type { ReactNode } from "react"
import { PageHeader } from "@/components/page-header"
import type { ApiError } from "@/lib/api"

/** Layout every report page shares: header, filters, then content. */
export function ReportPage({ title, description, filters, error, children }: { title: string; description: string; filters: ReactNode; error?: ApiError | null; children: ReactNode }) {
  return (
    <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6">
      <PageHeader title={title} description={description} />
      {filters}
      {error && (
        <div role="alert" className="rounded-2xl border border-destructive/30 bg-white px-4 py-3 text-sm text-destructive">
          {error.message || "Failed to load the report."}
        </div>
      )}
      {children}
    </div>
  )
}

export const card = "rounded-3xl border border-[#E2EBEE] bg-white p-6 shadow-2xs"

export const formatDay = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(iso)) : "—"

export const ORDER_STATUS_LABELS: Record<string, string> = {
  NEW: "New",
  PROCESSING: "Processing",
  COMPLETED: "Completed",
  CANCELED: "Cancelled",
}

export const SOURCE_LABELS: Record<string, string> = { qr: "QR table order", pos: "POS cashier" }

export const SUBSCRIPTION_LABELS: Record<string, string> = {
  trial: "Trial",
  active: "Active",
  suspended: "Suspended",
  cancelled: "Cancelled",
  none: "No plan",
}

export const ATTENTION_LABELS: Record<string, string> = {
  read_only: "Read-only",
  grace: "Payment overdue",
  ending_soon: "Ends within 7 days",
  inactive: "No orders in 14 days",
}
