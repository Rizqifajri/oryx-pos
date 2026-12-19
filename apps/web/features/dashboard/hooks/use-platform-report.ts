import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { api } from "@/lib/api"
import type { PlatformReport } from "../types"
import { dashboardKeys } from "./keys"

export function usePlatformReport(days: number) {
  return useQuery({
    queryKey: [...dashboardKeys.all, "platform", days],
    queryFn: () => api.get<PlatformReport>(`/admin/reports/overview?days=${days}`),
    // Keep the last period on screen while the next one loads.
    placeholderData: keepPreviousData,
  })
}
