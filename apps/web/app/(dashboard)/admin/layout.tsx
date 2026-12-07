import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"

// Oryx admin panel (GLOBAL users); the API also enforces GLOBAL scope.
export default function Layout({ children }: { children: React.ReactNode }) {
  return <RequirePermission permissions={PERMISSIONS.TENANT_LIST}>{children}</RequirePermission>
}
