import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { AdminRequestsPage } from "@/features/subscription/pages/admin-requests-page"

export default function Page() {
  return (
    <RequirePermission permissions={[PERMISSIONS.SUBSCRIPTION_LIST, PERMISSIONS.SUBSCRIPTION_MANAGE]} requireAll={false}>
      <AdminRequestsPage />
    </RequirePermission>
  )
}
