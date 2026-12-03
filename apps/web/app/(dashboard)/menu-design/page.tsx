import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { MenuDesignPage } from "@/features/menu-design/pages/menu-design-page"

export default function Page() {
  return (
    <RequirePermission permissions={PERMISSIONS.TENANT_MANAGE_OWN}>
      <MenuDesignPage />
    </RequirePermission>
  )
}
