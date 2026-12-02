"use client"

import { useState } from "react"

import { PageHeader } from "@/components/page-header"
import { TenantFilter } from "@/components/tenant-filter"
import { PushMenuButton } from "@/features/branch/components/push-menu-dialog"
import { CategorySection } from "../components/category-section"
import { MenuSection } from "../components/menu-section"

const TABS = ["Products", "Categories"] as const
type Tab = (typeof TABS)[number]

export function MenuPage() {
  const [tab, setTab] = useState<Tab>("Products")
  const [tenantId, setTenantId] = useState<string | null>(null)

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Products"
        description="Products and categories. Changes appear across your storefront and POS instantly."
        actions={
          <div className="flex items-center gap-2">
            <PushMenuButton />
            <TenantFilter value={tenantId} onChange={setTenantId} />
          </div>
        }
      />

      <div className="flex gap-1 border-b">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={
              "px-4 py-2 text-sm font-medium transition-colors " +
              (tab === t
                ? "border-b-2 border-primary text-foreground"
                : "text-muted-foreground hover:text-foreground")
            }
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Products" ? <MenuSection tenantId={tenantId} /> : <CategorySection tenantId={tenantId} />}
    </div>
  )
}
