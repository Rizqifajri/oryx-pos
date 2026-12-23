import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { BranchDetailPage } from "@/features/branch/pages/branch-detail"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <RequirePermission permissions={[PERMISSIONS.BRANCH_LIST, PERMISSIONS.BRANCH_MANAGE]} requireAll={false}>
      <BranchDetailPage id={id} />
    </RequirePermission>
  )
}
