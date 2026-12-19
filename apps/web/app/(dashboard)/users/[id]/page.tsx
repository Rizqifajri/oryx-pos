import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { UserDetailPage } from "@/features/user/pages/user-detail"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <RequirePermission permissions={PERMISSIONS.USER_VIEW}>
      <UserDetailPage id={id} />
    </RequirePermission>
  )
}
