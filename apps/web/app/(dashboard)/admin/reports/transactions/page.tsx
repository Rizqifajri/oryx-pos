import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { TransactionsReportPage } from "@/features/report/pages/transactions-report"

export default function Page() {
  return (
    <RequirePermission permissions={PERMISSIONS.REPORT_VIEW}>
      <TransactionsReportPage />
    </RequirePermission>
  )
}
