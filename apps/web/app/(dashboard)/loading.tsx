import { Skeleton } from "@/components/ui/skeleton"

export default function DashboardLoading() {
  return (
    <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48 rounded-full bg-white/80" />
        <Skeleton className="h-4 w-72 rounded-full bg-white/60" />
      </div>

      <div className="rounded-3xl border border-[#E2EBEE] bg-white p-6 shadow-2xs space-y-4">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-9 w-56 rounded-full" />
          <Skeleton className="h-9 w-28 rounded-full" />
        </div>
        <div className="space-y-3 pt-2">
          <Skeleton className="h-12 w-full rounded-2xl" />
          <Skeleton className="h-12 w-full rounded-2xl" />
          <Skeleton className="h-12 w-full rounded-2xl" />
          <Skeleton className="h-12 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  )
}
