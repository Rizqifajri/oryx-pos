"use client"

import { PageHeader } from "@/components/page-header"
import { BranchSection } from "../components/branch-section"

export function BranchesPage() {
  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Branches"
        description="Outlets managed by your main tenant. Use the switcher in the header to work inside one."
      />
      <BranchSection />
    </div>
  )
}
