"use client"

import { useState } from "react"
import { PageHeader } from "@/components/page-header"
import { TenantFilter } from "@/components/tenant-filter"
import { useMe } from "@/features/auth/hooks/use-me"
import { UserSection } from "../components/user-section"

export function UsersPage() {
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null)
  const { data: me } = useMe()

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Users"
        description={
          me?.scope === "GLOBAL"
            ? "Every account: the Oryx team and the staff of every restaurant. Pick a restaurant to add staff to it."
            : "Staff accounts. What each person can do comes from their role."
        }
        actions={me && <TenantFilter value={selectedTenantId} onChange={setSelectedTenantId} outlets />}
      />
      <UserSection tenantId={selectedTenantId} />
    </div>
  )
}
