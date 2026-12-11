"use client"

import { useState } from "react"
import { Check, CreditCard, Download, FileText, Inbox, Loader2, Lock, Send } from "lucide-react"
import { toast } from "sonner"
import { toastApiError } from "@/lib/api-error"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { openInvoiceFile, useCreateSubscriptionRequest, useMySubscription } from "../hooks/use-subscription"
import {
  type BillingCycle,
  FEATURE_KEYS,
  FEATURE_LABELS,
  formatDay,
  formatRupiah,
  LIMIT_KEYS,
  LIMIT_LABELS,
  STATE_LABEL,
  STATUS_LABEL,
} from "../types"
import { StateBadge } from "../components/state-badge"

const REQUEST_STATUS: Record<string, string> = {
  new: "Sent",
  contacted: "Contacted",
  invoiced: "Invoiced",
  done: "Done",
  rejected: "Declined",
}

/** The tenant's plan, usage, invoices, and a form to ask Oryx for an upgrade or renewal. */
export function SubscriptionPage() {
  const { data: sub, isLoading } = useMySubscription()
  const create = useCreateSubscriptionRequest()
  const [planId, setPlanId] = useState<string | null>(null)
  const [cycle, setCycle] = useState<BillingCycle | null>(null)
  const [message, setMessage] = useState("")

  if (isLoading || !sub) {
    return (
      <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full rounded-3xl" />
      </div>
    )
  }

  const selectedPlanId = planId ?? sub.planId
  const selectedCycle = cycle ?? sub.billingCycle
  const kind = selectedPlanId === sub.planId ? "renewal" : "upgrade"
  const pending = sub.requests.some((r) => r.status === "new" || r.status === "contacted" || r.status === "invoiced")

  function submit() {
    if (!selectedPlanId) return
    create.mutate(
      { planId: selectedPlanId, billingCycle: selectedCycle, kind, message: message.trim() || undefined },
      {
        onSuccess: () => {
          setMessage("")
          toast.success("Request sent. The Oryx team will contact you and send the official invoice.")
        },
        onError: (err) => toastApiError(err),
      },
    )
  }

  return (
    <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6">
      <PageHeader title="Subscription" description="Your Oryx POS plan, usage and invoices." />

      <div className="grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <Card icon={CreditCard} title="Current plan">
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-2xl font-bold text-[#0F171A]">{sub.planName}</p>
              <StateBadge state={sub.state} status={sub.status} />
            </div>
            <dl className="grid gap-3 text-sm sm:grid-cols-3">
              <Info label="Status" value={STATUS_LABEL[sub.status]} />
              <Info label="Billing" value={sub.billingCycle === "yearly" ? "Yearly" : "Monthly"} />
              <Info
                label={sub.status === "trial" ? "Trial ends" : "Paid until"}
                value={sub.endsAt ? formatDay(sub.endsAt) : "No end date"}
              />
            </dl>
            {sub.state !== "active" && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
                {STATE_LABEL[sub.state]}: send a renewal request below and the team will get back to you.
              </p>
            )}
            {sub.isBranch && (
              <p className="text-xs text-[#64748B]">
                This branch uses the main outlet&apos;s subscription. Plan changes are requested from the main outlet.
              </p>
            )}
          </Card>

          <Card icon={Check} title="Features">
            <ul className="grid gap-2 sm:grid-cols-2">
              {FEATURE_KEYS.map((f) => {
                const on = sub.features.includes(f)
                return (
                  <li key={f} className={cn("flex items-center gap-2 text-sm", !on && "text-[#94A3B8]")}>
                    {on ? <Check className="size-4 text-[#4E7A12]" /> : <Lock className="size-4" />}
                    {FEATURE_LABELS[f]}
                  </li>
                )
              })}
            </ul>
          </Card>

          <Card icon={Inbox} title="Usage">
            <div className="grid gap-4 sm:grid-cols-2">
              {LIMIT_KEYS.map((k) => {
                const limit = sub.limits[k]
                const used = sub.usage[k]
                const pct = limit === null ? 0 : limit === 0 ? 100 : Math.min(100, (used / limit) * 100)
                return (
                  <div key={k} className="space-y-1.5">
                    <div className="flex justify-between text-sm">
                      <span className="text-[#0F171A]">{LIMIT_LABELS[k]}</span>
                      <span className="tabular-nums text-[#64748B]">
                        {used} / {limit === null ? "∞" : limit}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#F1F5F9]">
                      <div
                        className={cn("h-full rounded-full", pct >= 100 ? "bg-red-400" : "bg-[#9BC53D]")}
                        style={{ width: `${limit === null ? 4 : pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>

          <Card icon={FileText} title="Invoices">
            {sub.invoices.length === 0 ? (
              <p className="text-sm text-[#64748B]">No invoices yet. The Oryx team sends the official invoice by email.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-[#64748B]">
                      <th className="py-2 pr-3 font-medium">Invoice</th>
                      <th className="py-2 pr-3 font-medium">Period</th>
                      <th className="py-2 pr-3 font-medium">Amount</th>
                      <th className="py-2 pr-3 font-medium">Status</th>
                      <th className="py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {sub.invoices.map((inv) => (
                      <tr key={inv.id} className="border-b last:border-0">
                        <td className="py-2 pr-3 font-medium">{inv.invoiceNumber}</td>
                        <td className="py-2 pr-3 whitespace-nowrap">
                          {formatDay(inv.periodStart)} – {formatDay(inv.periodEnd)}
                        </td>
                        <td className="py-2 pr-3 tabular-nums">{formatRupiah(inv.amount)}</td>
                        <td className="py-2 pr-3 capitalize">{inv.status === "sent" ? "Unpaid" : inv.status}</td>
                        <td className="py-2 text-right">
                          {inv.hasFile && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openInvoiceFile(inv.id).catch((e: Error) => toastApiError(e))}
                            >
                              <Download className="size-3.5" /> PDF
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {!sub.isBranch && (
          <div className="space-y-6">
            <Card icon={Send} title={kind === "renewal" ? "Renew or change plan" : "Request an upgrade"}>
              <p className="text-xs text-[#64748B]">
                There&apos;s no online payment yet: your request is emailed to the Oryx team with the plan details.
                They&apos;ll contact you and send an official invoice.
              </p>
              <div className="space-y-2">
                {sub.plans.map((plan) => {
                  const selected = plan.id === selectedPlanId
                  const price = selectedCycle === "yearly" ? plan.priceYearly : plan.priceMonthly
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setPlanId(plan.id)}
                      aria-pressed={selected}
                      className={cn(
                        "w-full rounded-2xl border p-3 text-left transition-colors",
                        selected ? "border-[#9BC53D] bg-[#F4FBE3]" : "border-[#E2EBEE] hover:bg-[#F8FAFB]",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#0F171A]">
                          {plan.name}
                          {plan.id === sub.planId && (
                            <span className="ml-2 text-xs font-normal text-[#64748B]">current</span>
                          )}
                        </span>
                        <span className="text-sm font-semibold tabular-nums">
                          {formatRupiah(price)}
                          <span className="font-normal text-[#64748B]">/{selectedCycle === "yearly" ? "yr" : "mo"}</span>
                        </span>
                      </div>
                      {plan.description && <p className="mt-0.5 text-xs text-[#64748B]">{plan.description}</p>}
                      <p className="mt-1 text-xs text-[#64748B]">
                        {plan.features.map((f) => FEATURE_LABELS[f]).join(" · ") || "Core POS"}
                      </p>
                    </button>
                  )
                })}
              </div>
              <div role="radiogroup" className="inline-flex rounded-xl bg-[#F1F5F9] p-1">
                {(["monthly", "yearly"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={selectedCycle === c}
                    onClick={() => setCycle(c)}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-sm font-medium text-[#64748B]",
                      selectedCycle === c && "bg-white text-[#0F171A] shadow-2xs",
                    )}
                  >
                    {c === "monthly" ? "Monthly" : "Yearly"}
                  </button>
                ))}
              </div>
              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-[#0F171A]">Message (optional)</span>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={1000}
                  rows={3}
                  placeholder="E.g. we need 3 more branches, or a custom quota"
                  className="w-full rounded-xl border border-[#E2EBEE] px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#9BC53D]"
                />
              </label>
              <Button className="w-full" onClick={submit} disabled={create.isPending || !selectedPlanId}>
                {create.isPending && <Loader2 className="size-4 animate-spin" />}
                {kind === "renewal" ? "Request renewal" : "Request upgrade"}
              </Button>
              {pending && (
                <p className="text-xs text-[#64748B]">You already have a request in progress; the team will follow up.</p>
              )}
            </Card>

            {sub.requests.length > 0 && (
              <Card icon={Inbox} title="Your requests">
                <ul className="space-y-2 text-sm">
                  {sub.requests.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2">
                      <span>
                        {r.plan.name} · {r.kind === "new" ? "Sign-up" : r.kind === "upgrade" ? "Upgrade" : "Renewal"}
                        <span className="block text-xs text-[#64748B]">{formatDay(r.createdAt)}</span>
                      </span>
                      <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-xs font-semibold text-[#64748B]">
                        {REQUEST_STATUS[r.status]}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function Card({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-4 rounded-3xl border border-[#E2EBEE] bg-white p-6 shadow-2xs">
      <div className="flex items-center gap-2">
        <span className="grid size-9 place-items-center rounded-full bg-[#DCF29B] text-[#2B4208]">
          <Icon className="size-4" />
        </span>
        <h2 className="text-base font-bold text-[#0F171A]">{title}</h2>
      </div>
      {children}
    </section>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-[#64748B]">{label}</dt>
      <dd className="font-medium text-[#0F171A]">{value}</dd>
    </div>
  )
}
