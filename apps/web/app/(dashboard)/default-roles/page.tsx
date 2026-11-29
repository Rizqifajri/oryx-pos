import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { DefaultRolesPage } from "@/features/role/pages/default-roles"

export default function Page() {
  return (
    <RequirePermission permissions={PERMISSIONS.ROLE_LIST}>
      <DefaultRolesPage />
    </RequirePermission>
  )
}
