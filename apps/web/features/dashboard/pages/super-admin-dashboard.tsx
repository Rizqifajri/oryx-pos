"use client"

import { Building2, UserPlus, Users } from "lucide-react"
import { PageHeader } from "@/components/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { useSuperAdminDashboardStats } from "../hooks/use-super-admin-dashboard-stats"
import { StackedBarChart } from "../components/stacked-bar-chart"
import { StatCard } from "../components/stat-card"
import { TenantListCard } from "../components/tenant-list-card"

export function SuperAdminDashboardPage() {
  const { stats, isLoading, isError } = useSuperAdminDashboardStats()

  return (
    <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6">
      <PageHeader title="Platform" description="Every restaurant running on Oryx, at a glance." />

      {isError && (
        <div className="rounded-2xl border border-destructive/30 bg-white px-4 py-3 text-sm text-destructive">
          Failed to load platform data. Check your connection and try again.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Restaurants"
          value={stats.tenantCount}
          description="Registered tenants"
          icon={Building2}
          loading={isLoading}
          href="/tenants"
          tone="lime"
        />
        <StatCard
          title="Staff accounts"
          value={stats.userCount}
          description="Across all restaurants"
          icon={Users}
          loading={isLoading}
          href="/users"
          tone="mint"
        />
        <StatCard
          title="New this month"
          value={stats.tenantsThisMonth}
          description="Restaurants that signed up"
          icon={UserPlus}
          loading={isLoading}
          href="/tenants"
          tone="coral"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <TenantListCard tenants={stats.tenantList} loading={isLoading} />
        <div className="rounded-3xl border border-[#E2EBEE] bg-white p-6 shadow-2xs lg:col-span-2">
          {isLoading ? (
            <Skeleton className="h-[220px] w-full rounded-2xl" />
          ) : (
            <StackedBarChart
              title="Staff per restaurant"
              segments={stats.usersByTenantSegments}
              emptyMessage="No staff assigned to restaurants yet"
            />
          )}
        </div>
      </div>
    </div>
  )
}
