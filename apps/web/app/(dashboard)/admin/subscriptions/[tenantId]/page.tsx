import { AdminSubscriptionDetailPage } from "@/features/subscription/pages/admin-subscription-detail-page"

export default async function Page({ params }: { params: Promise<{ tenantId: string }> }) {
  const { tenantId } = await params
  return <AdminSubscriptionDetailPage tenantId={tenantId} />
}
