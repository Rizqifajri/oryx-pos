import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { AdminPlansPage } from "@/features/subscription/pages/admin-plans-page"

export default function Page() {
  return (
    <RequirePermission permissions={[PERMISSIONS.PLAN_LIST, PERMISSIONS.PLAN_MANAGE]} requireAll={false}>
      <AdminPlansPage />
    </RequirePermission>
  )
}
