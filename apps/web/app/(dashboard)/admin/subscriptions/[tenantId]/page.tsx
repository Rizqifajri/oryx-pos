import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { AdminSubscriptionDetailPage } from "@/features/subscription/pages/admin-subscription-detail-page"

export default async function Page({ params }: { params: Promise<{ tenantId: string }> }) {
  const { tenantId } = await params
  return (
    <RequirePermission permissions={[PERMISSIONS.SUBSCRIPTION_LIST, PERMISSIONS.SUBSCRIPTION_MANAGE]} requireAll={false}>
      <AdminSubscriptionDetailPage tenantId={tenantId} />
    </RequirePermission>
  )
}
