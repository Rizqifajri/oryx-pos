import { useQuery } from "@tanstack/react-query"
import { api } from "@/lib/api"
import { dashboardKeys } from "./keys"

/** One row per outlet (main + accessible branches). Amounts in integer cents. */
export type BranchSummaryRow = {
  tenantId: string
  name: string
  isOpen: boolean
  isMain: boolean
  ordersToday: number
  activeOrders: number
  revenueToday: number
  revenueMonth: number
  totalTables: number
  occupiedTables: number
  staffCount: number
}

export function useBranchSummary() {
  return useQuery({
    queryKey: [...dashboardKeys.all, "branch-summary"],
    queryFn: () => api.get<BranchSummaryRow[]>("/tenants/branches/summary"),
    refetchInterval: 60_000,
  })
}
