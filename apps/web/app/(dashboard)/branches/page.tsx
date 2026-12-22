import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { BranchesPage } from "@/features/branch/pages/branches"

export default function Page() {
  return (
    <RequirePermission permissions={[PERMISSIONS.BRANCH_LIST, PERMISSIONS.BRANCH_MANAGE]} requireAll={false}>
      <BranchesPage />
    </RequirePermission>
  )
}
