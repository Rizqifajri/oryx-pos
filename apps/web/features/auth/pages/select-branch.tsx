"use client"

import { Suspense, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { ArrowRight, Building2, Loader2, LogOut, Store } from "lucide-react"

import { AuthShell } from "../components/auth-shell"
import { useMe } from "../hooks/use-me"
import { useLogout } from "../hooks/use-auth"
import { setActiveTenantId } from "@/lib/api"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

function SelectBranchInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const { data: me, isLoading } = useMe()
  const { mutate: logout, isPending: loggingOut } = useLogout()
  const [selecting, setSelecting] = useState<string | null>(null)

  const rawCallback = searchParams.get("callbackUrl")
  const callbackUrl =
    rawCallback && !rawCallback.startsWith("/select-branch")
      ? rawCallback
      : "/dashboard"

  useEffect(() => {
    if (!isLoading && me && !me.branches?.length) {
      setActiveTenantId(null)
      router.replace(callbackUrl)
    }
  }, [isLoading, me, callbackUrl, router])

  const handleSelect = (branchId: string | null) => {
    setSelecting(branchId ?? "main")
    setActiveTenantId(branchId)
    queryClient.clear()
    router.replace(callbackUrl)
  }

  return (
    <AuthShell
      title="Choose a branch"
      description={
        me
          ? `Signed in as ${me.name} (${me.email}). Select which outlet you want to open.`
          : "Select which outlet or branch you want to open."
      }
      className="max-w-md"
      footer={
        <button
          type="button"
          onClick={() => logout()}
          disabled={loggingOut || selecting !== null}
          className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-foreground underline-offset-4 hover:underline disabled:opacity-50"
        >
          <LogOut className="size-3.5" aria-hidden />
          {loggingOut ? "Signing out…" : "Sign in with another account"}
        </button>
      }
    >
      {isLoading || !me ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
        </div>
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            disabled={selecting !== null}
            onClick={() => handleSelect(null)}
            className={cn(
              "group flex w-full cursor-pointer items-center justify-between rounded-2xl border border-border bg-card px-4 py-3.5 text-left transition-all hover:border-foreground/30 hover:bg-muted/40 disabled:cursor-not-allowed disabled:opacity-60",
              selecting === "main" && "border-foreground/40 bg-muted/50",
            )}
          >
            <div className="flex items-center gap-3.5">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-foreground text-background">
                <Building2 className="size-4.5" aria-hidden />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Main outlet</p>
                <p className="text-xs text-muted-foreground">Primary outlet &amp; headquarters</p>
              </div>
            </div>
            {selecting === "main" ? (
              <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden />
            ) : (
              <ArrowRight
                className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                aria-hidden
              />
            )}
          </button>

          {me.branches.map((branch) => {
            const isSelected = selecting === branch.id
            return (
              <button
                key={branch.id}
                type="button"
                disabled={selecting !== null}
                onClick={() => handleSelect(branch.id)}
                className={cn(
                  "group flex w-full cursor-pointer items-center justify-between rounded-2xl border border-border bg-card px-4 py-3.5 text-left transition-all hover:border-foreground/30 hover:bg-muted/40 disabled:cursor-not-allowed disabled:opacity-60",
                  isSelected && "border-foreground/40 bg-muted/50",
                )}
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
                    <Store className="size-4.5" aria-hidden />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{branch.name}</p>
                    <p className="text-xs text-muted-foreground">/{branch.slug}</p>
                  </div>
                </div>
                {isSelected ? (
                  <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden />
                ) : (
                  <ArrowRight
                    className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                    aria-hidden
                  />
                )}
              </button>
            )
          })}
        </div>
      )}
    </AuthShell>
  )
}

export default function SelectBranch() {
  return (
    <Suspense fallback={null}>
      <SelectBranchInner />
    </Suspense>
  )
}
