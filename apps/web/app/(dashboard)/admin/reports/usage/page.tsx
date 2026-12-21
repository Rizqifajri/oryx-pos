import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { UsageReportPage } from "@/features/report/pages/usage-report"

export default function Page() {
  return (
    <RequirePermission permissions={PERMISSIONS.REPORT_VIEW}>
      <UsageReportPage />
    </RequirePermission>
  )
}
