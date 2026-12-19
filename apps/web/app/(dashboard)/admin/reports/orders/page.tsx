import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { OrdersReportPage } from "@/features/report/pages/orders-report"

export default function Page() {
  return (
    <RequirePermission permissions={PERMISSIONS.REPORT_VIEW}>
      <OrdersReportPage />
    </RequirePermission>
  )
}
