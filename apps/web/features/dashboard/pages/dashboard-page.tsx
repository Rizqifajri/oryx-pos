"use client"

import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { useMe } from "@/features/auth/hooks/use-me"
import { getActiveTenantId } from "@/lib/api"
import { BranchesOverview } from "../components/branches-overview"
import { SuperAdminDashboardPage } from "./super-admin-dashboard"
import { TenantDashboardPage } from "./tenant-dashboard"

export function DashboardPage() {
  const { data: me } = useMe()

  if (!me) {
    return (
      <div className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
        Loading dashboard…
      </div>
    )
  }

  if (me.scope === "GLOBAL") {
    return (
      <RequirePermission
        permissions={PERMISSIONS.REPORT_VIEW}
        deniedMessage="Your account has no access to platform reports. Use the menu to open the areas you manage."
      >
        <SuperAdminDashboardPage />
      </RequirePermission>
    )
  }

  // A master outside any branch also sees every outlet at a glance.
  const showOutlets = me.branches.length > 0 && !getActiveTenantId()
  return (
    <>
      {showOutlets && (
        <div className="px-6 pt-6">
          <BranchesOverview />
        </div>
      )}
      <TenantDashboardPage tenantId={me.tenantId ?? ""} permissions={me.permissions} />
    </>
  )
}
