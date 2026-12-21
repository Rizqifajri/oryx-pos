import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { SubscriptionsReportPage } from "@/features/report/pages/subscriptions-report"

export default function Page() {
  return (
    <RequirePermission permissions={PERMISSIONS.REPORT_VIEW}>
      <SubscriptionsReportPage />
    </RequirePermission>
  )
}
