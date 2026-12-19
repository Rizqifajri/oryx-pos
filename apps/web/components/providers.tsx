"use client"

import { useState } from "react"
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { isPlanError } from "@/lib/api-error"

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => {
    // A plan denial means the plan in /auth/me is out of date (an admin just
    // changed it): refetch so the sidebar and page locks match the API now.
    const onError = (error: unknown) => {
      if (isPlanError(error)) void client.invalidateQueries({ queryKey: ["auth", "me"] })
    }
    const client: QueryClient = new QueryClient({
      queryCache: new QueryCache({ onError }),
      mutationCache: new MutationCache({ onError }),
    })
    return client
  })

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  )
}
