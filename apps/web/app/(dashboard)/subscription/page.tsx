import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { SubscriptionPage } from "@/features/subscription/pages/subscription-page"

export default function Page() {
  return (
    <RequirePermission permissions={PERMISSIONS.TENANT_MANAGE_OWN}>
      <SubscriptionPage />
    </RequirePermission>
  )
}
