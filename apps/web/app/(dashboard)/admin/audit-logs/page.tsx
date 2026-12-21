import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { AuditLogPage } from "@/features/report/pages/audit-log"

export default function Page() {
  return (
    <RequirePermission permissions={PERMISSIONS.AUDIT_LIST}>
      <AuditLogPage />
    </RequirePermission>
  )
}
