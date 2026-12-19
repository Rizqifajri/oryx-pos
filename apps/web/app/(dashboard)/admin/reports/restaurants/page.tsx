import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { RestaurantsReportPage } from "@/features/report/pages/restaurants-report"

export default function Page() {
  return (
    <RequirePermission permissions={PERMISSIONS.REPORT_VIEW}>
      <RestaurantsReportPage />
    </RequirePermission>
  )
}
