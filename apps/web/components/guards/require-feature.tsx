"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useMe } from "@/features/auth/hooks/use-me"
import { useFeature } from "@/features/subscription/hooks/use-subscription"
import { FEATURE_LABELS, type FeatureKey } from "@/features/subscription/types"
import { AccessDenied } from "./access-denied"

/** Page-level lock for a subscription feature, with a way to ask for an upgrade. */
export function RequireFeature({ feature, children }: { feature: FeatureKey; children: ReactNode }) {
  const { enabled, isLoading } = useFeature(feature)
  const { data: me } = useMe()

  if (isLoading) {
    return (
      <div className="space-y-3 p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>
    )
  }
  if (me?.scope === "GLOBAL") return <AccessDenied message="Platform admins manage tenants; tenant tools are for the restaurant's own team." />
  if (enabled) return <>{children}</>

  return (
    <div className="flex min-h-[400px] w-full flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="rounded-full bg-[#DCF29B] p-4 text-[#2B4208]">
        <Lock className="size-10" />
      </div>
      <div className="space-y-2">
        <h2 className="text-2xl font-bold">{FEATURE_LABELS[feature]} isn&apos;t in your plan</h2>
        <p className="max-w-md text-muted-foreground">
          Your {me?.subscription?.planName ?? "current"} plan doesn&apos;t include this feature. Ask the Oryx
          team to upgrade and it unlocks right away.
        </p>
      </div>
      <Button asChild>
        <Link href="/subscription">See plans</Link>
      </Button>
    </div>
  )
}
