import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { AdminSubscriptionsPage } from "@/features/subscription/pages/admin-subscriptions-page"

export default function Page() {
  return (
    <RequirePermission permissions={[PERMISSIONS.SUBSCRIPTION_LIST, PERMISSIONS.SUBSCRIPTION_MANAGE]} requireAll={false}>
      <AdminSubscriptionsPage />
    </RequirePermission>
  )
}
