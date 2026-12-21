import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { InvoicesReportPage } from "@/features/report/pages/invoices-report"

export default function Page() {
  return (
    <RequirePermission permissions={PERMISSIONS.REPORT_VIEW}>
      <InvoicesReportPage />
    </RequirePermission>
  )
}
