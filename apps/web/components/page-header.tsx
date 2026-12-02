import type { ReactNode } from "react"

/**
 * The one header every dashboard page uses: title, one-line description and
 * right-aligned actions (tenant filter, primary button…).
 */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F171A]">
          {title}
        </h1>
        {description && (
          <p className="mt-0.5 text-sm text-[#64748B]">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
