"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { ArrowLeft, FileUp, Loader2, Plus } from "lucide-react"
import { toast } from "sonner"
import { toastApiError } from "@/lib/api-error"
import { PageHeader } from "@/components/page-header"
import { TenantHub } from "@/features/report/components/tenant-hub"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import {
  type InvoiceInput,
  type SubscriptionPatch,
  uploadInvoicePdf,
  useAdminPlans,
  useAdminSubscription,
  useSaveInvoice,
  useUpdateRequest,
  useUpdateSubscription,
} from "../hooks/use-admin-subscriptions"
import { StateBadge } from "../components/state-badge"
import {
  type BillingCycle,
  FEATURE_KEYS,
  FEATURE_LABELS,
  type FeatureKey,
  formatDay,
  formatRupiah,
  type Invoice,
  type InvoiceStatus,
  LIMIT_KEYS,
  LIMIT_LABELS,
  type Limits,
  type Plan,
  type RequestStatus,
  type SubscriptionRequest,
  type SubscriptionStatus,
} from "../types"

const REQUEST_STATUSES: RequestStatus[] = ["new", "contacted", "invoiced", "done", "rejected"]
const INVOICE_STATUSES: InvoiceStatus[] = ["draft", "sent", "paid", "void"]

/** `<input type="date">` value for a stored timestamp (local day). */
function toDateInput(iso: string | null | undefined) {
  if (!iso) return ""
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

/** End of the chosen local day, so "until 31 Jan" includes 31 Jan. */
function fromDateInput(value: string) {
  return value ? new Date(`${value}T23:59:59`).toISOString() : null
}

function addPeriod(fromIso: string | null, cycle: BillingCycle) {
  const base = new Date(Math.max(Date.now(), fromIso ? new Date(fromIso).getTime() : 0))
  if (cycle === "yearly") base.setFullYear(base.getFullYear() + 1)
  else base.setMonth(base.getMonth() + 1)
  return base.toISOString()
}

/** GLOBAL: one tenant's subscription terms, custom features/limits, invoices and requests. */
export function AdminSubscriptionDetailPage({ tenantId }: { tenantId: string }) {
  const { data, isLoading } = useAdminSubscription(tenantId)
  const { data: plans = [] } = useAdminPlans()
  const update = useUpdateSubscription(tenantId)
  const [draft, setDraft] = useState<SubscriptionPatch | null>(null)

  if (isLoading || !data) {
    return (
      <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full rounded-3xl" />
      </div>
    )
  }

  const saved = data.subscription
  const form = {
    planId: saved?.planId ?? plans[0]?.id ?? "",
    status: saved?.status ?? ("active" as SubscriptionStatus),
    billingCycle: saved?.billingCycle ?? ("monthly" as BillingCycle),
    trialEndsAt: saved?.trialEndsAt ?? null,
    currentPeriodEnd: saved?.currentPeriodEnd ?? null,
    featureOverrides: saved?.featureOverrides ?? {},
    limitOverrides: saved?.limitOverrides ?? {},
    subdomain: saved?.subdomain ?? null,
    notes: saved?.notes ?? null,
    ...draft,
  }
  const plan = plans.find((p) => p.id === form.planId) ?? null
  const set = (patch: SubscriptionPatch) => setDraft({ ...draft, ...patch })

  const planFeatures = new Set<FeatureKey>(plan?.features ?? [])
  const featureOn = (f: FeatureKey) =>
    form.featureOverrides.add?.includes(f) || (planFeatures.has(f) && !form.featureOverrides.remove?.includes(f))

  function toggleFeature(f: FeatureKey, on: boolean) {
    const add = new Set(form.featureOverrides.add ?? [])
    const remove = new Set(form.featureOverrides.remove ?? [])
    add.delete(f)
    remove.delete(f)
    // Only record what differs from the plan.
    if (on && !planFeatures.has(f)) add.add(f)
    if (!on && planFeatures.has(f)) remove.add(f)
    set({ featureOverrides: { add: [...add], remove: [...remove] } })
  }

  function setLimit(key: keyof Limits, value: number | null | undefined) {
    const next = { ...form.limitOverrides }
    if (value === undefined) delete next[key]
    else next[key] = value
    set({ limitOverrides: next })
  }

  function save() {
    update.mutate(form, {
      onSuccess: () => {
        setDraft(null)
        toast.success("Subscription saved. The tenant sees the change within a minute.")
      },
      onError: (err) => toastApiError(err),
    })
  }

  return (
    <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6">
      <Link href="/admin/subscriptions" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline">
        <ArrowLeft className="size-4" /> All subscriptions
      </Link>
      <PageHeader
        title={data.tenant.name}
        description={[
          data.tenant.slug,
          data.tenant.businessType,
          data.tenant.city,
          data.owner ? `${data.owner.name} · ${data.owner.email}${data.owner.phone ? ` · ${data.owner.phone}` : ""}` : null,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <div className="flex items-center gap-3">
            {saved && <StateBadge state={saved.state} status={saved.status} />}
            <Button onClick={save} disabled={!draft || update.isPending || !form.planId}>
              {update.isPending && <Loader2 className="size-4 animate-spin" />}
              Save
            </Button>
          </div>
        }
      />

      <TenantHub tenantId={tenantId} />

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Subscription">
          {!saved && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
              This tenant has no subscription yet (it is treated as Business, no end date). Save to create one.
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Plan">
              <Select value={form.planId} onValueChange={(planId) => set({ planId })}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Choose a plan" />
                </SelectTrigger>
                <SelectContent>
                  {plans.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                      {!p.isPublic && " (private)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Status">
              <Select value={form.status} onValueChange={(v) => set({ status: v as SubscriptionStatus })}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="trial">Trial</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="suspended">Suspended (read-only)</SelectItem>
                  <SelectItem value="cancelled">Cancelled (read-only)</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Billing cycle">
              <Select value={form.billingCycle} onValueChange={(v) => set({ billingCycle: v as BillingCycle })}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Trial ends">
              <Input
                type="date"
                value={toDateInput(form.trialEndsAt)}
                onChange={(e) => set({ trialEndsAt: fromDateInput(e.target.value) })}
              />
            </Field>
            <Field label="Paid until" hint="Empty = no end date. After it: 7 days grace, then read-only.">
              <Input
                type="date"
                value={toDateInput(form.currentPeriodEnd)}
                onChange={(e) => set({ currentPeriodEnd: fromDateInput(e.target.value) })}
              />
              <div className="mt-1.5 flex gap-1.5">
                {(["monthly", "yearly"] as const).map((c) => (
                  <Button
                    key={c}
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => set({ currentPeriodEnd: addPeriod(form.currentPeriodEnd, c) })}
                  >
                    +1 {c === "monthly" ? "month" : "year"}
                  </Button>
                ))}
              </div>
            </Field>
            <Field label="Subdomain" hint="Set up by the team; recorded for reference.">
              <Input
                value={form.subdomain ?? ""}
                placeholder="kopinusantara.oryx.id"
                onChange={(e) => set({ subdomain: e.target.value || null })}
              />
            </Field>
          </div>
          <Field label="Internal notes">
            <textarea
              value={form.notes ?? ""}
              onChange={(e) => set({ notes: e.target.value || null })}
              rows={3}
              maxLength={2000}
              className="w-full rounded-xl border px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </Field>
        </Panel>

        <Panel title="Features & limits" subtitle="Start from the plan; anything you change here applies to this tenant only.">
          <ul className="grid gap-2 sm:grid-cols-2">
            {FEATURE_KEYS.map((f) => {
              const on = featureOn(f)
              const custom = on !== planFeatures.has(f)
              return (
                <li key={f}>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="size-4" checked={on} onChange={(e) => toggleFeature(f, e.target.checked)} />
                    {FEATURE_LABELS[f]}
                    {custom && (
                      <span className="rounded-full bg-violet-100 px-1.5 text-[10px] font-semibold text-violet-800">
                        {on ? "added" : "removed"}
                      </span>
                    )}
                  </label>
                </li>
              )
            })}
          </ul>
          <div className="grid gap-4 sm:grid-cols-2">
            {LIMIT_KEYS.map((k) => {
              const overridden = k in form.limitOverrides
              const value = form.limitOverrides[k]
              const planValue = plan?.limits[k] ?? null
              return (
                <Field
                  key={k}
                  label={LIMIT_LABELS[k]}
                  hint={`Plan: ${planValue === null ? "unlimited" : planValue} · used: ${data.usage[k]}`}
                >
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={0}
                      value={overridden && value !== null && value !== undefined ? value : ""}
                      placeholder={overridden && value === null ? "Unlimited" : "From plan"}
                      disabled={overridden && value === null}
                      onChange={(e) => setLimit(k, e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)))}
                    />
                    <label className="flex shrink-0 items-center gap-1 text-xs">
                      <input
                        type="checkbox"
                        checked={overridden && value === null}
                        onChange={(e) => setLimit(k, e.target.checked ? null : undefined)}
                      />
                      Unlimited
                    </label>
                  </div>
                </Field>
              )
            })}
          </div>
        </Panel>
      </div>

      <InvoicesPanel
        tenantId={tenantId}
        invoices={data.invoices}
        requests={data.requests}
        plan={plan}
        cycle={form.billingCycle}
        currentEnd={saved?.endsAt ?? null}
      />
      <RequestsPanel requests={data.requests} />
    </div>
  )
}

function InvoicesPanel({
  tenantId,
  invoices,
  requests,
  plan,
  cycle,
  currentEnd,
}: {
  tenantId: string
  invoices: Invoice[]
  requests: SubscriptionRequest[]
  plan: Plan | null
  cycle: BillingCycle
  currentEnd: string | null
}) {
  const save = useSaveInvoice(tenantId)
  const [creating, setCreating] = useState<InvoiceInput | null>(null)
  const [uploading, setUploading] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const uploadTarget = useRef<string | "new" | null>(null)

  function startNew() {
    const start = new Date(Math.max(Date.now(), currentEnd ? new Date(currentEnd).getTime() + 1000 : 0))
    const end = new Date(addPeriod(start.toISOString(), cycle))
    end.setDate(end.getDate() - 1)
    const openRequest = requests.find((r) => r.status !== "done" && r.status !== "rejected")
    setCreating({
      invoiceNumber: "",
      amount: plan ? (cycle === "yearly" ? plan.priceYearly : plan.priceMonthly) : 0,
      periodStart: toDateInput(start.toISOString()),
      periodEnd: toDateInput(end.toISOString()),
      status: "sent",
      fileUrl: null,
      requestId: openRequest?.id ?? null,
    })
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ""
    const target = uploadTarget.current
    if (!file || !target) return
    setUploading(target)
    try {
      const fileUrl = await uploadInvoicePdf(tenantId, file)
      if (target === "new") setCreating((c) => (c ? { ...c, fileUrl } : c))
      else
        save.mutate(
          { id: target, input: { fileUrl } },
          { onSuccess: () => toast.success("PDF attached"), onError: (err) => toastApiError(err) },
        )
    } catch (err) {
      toastApiError(err)
    } finally {
      setUploading(null)
    }
  }

  function pickFile(target: string | "new") {
    uploadTarget.current = target
    fileRef.current?.click()
  }

  function setStatus(invoice: Invoice, status: InvoiceStatus) {
    save.mutate(
      { id: invoice.id, input: { status } },
      {
        onSuccess: () =>
          toast.success(
            status === "paid"
              ? "Marked paid: the subscription now runs until the invoice's period end."
              : status === "sent"
                ? "Marked sent: the client was emailed."
                : "Invoice updated",
          ),
        onError: (err) => toastApiError(err),
      },
    )
  }

  function create() {
    if (!creating) return
    save.mutate(
      { input: creating },
      {
        onSuccess: () => {
          setCreating(null)
          toast.success(creating.status === "paid" ? "Invoice saved and subscription extended" : "Invoice saved")
        },
        onError: (err) => toastApiError(err),
      },
    )
  }

  return (
    <Panel
      title="Invoices"
      subtitle="Record the official invoice sent to the client. Marking it paid extends the subscription to its period end."
      action={
        !creating && (
          <Button size="sm" variant="outline" onClick={startNew}>
            <Plus className="size-4" /> New invoice
          </Button>
        )
      }
    >
      <input ref={fileRef} type="file" accept="application/pdf" className="hidden" onChange={onFile} />

      {creating && (
        <div className="space-y-3 rounded-2xl border border-dashed p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Invoice number">
              <Input
                value={creating.invoiceNumber}
                placeholder="INV/2026/12/001"
                onChange={(e) => setCreating({ ...creating, invoiceNumber: e.target.value })}
              />
            </Field>
            <Field label="Amount (Rp)">
              <Input
                type="number"
                min={0}
                value={creating.amount}
                onChange={(e) => setCreating({ ...creating, amount: Math.max(0, Number(e.target.value)) })}
              />
            </Field>
            <Field label="Status">
              <Select
                value={creating.status}
                onValueChange={(v) => setCreating({ ...creating, status: v as InvoiceStatus })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft (hidden from client)</SelectItem>
                  <SelectItem value="sent">Sent (emails the client)</SelectItem>
                  <SelectItem value="paid">Paid (extends subscription)</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Period start">
              <Input
                type="date"
                value={creating.periodStart}
                onChange={(e) => setCreating({ ...creating, periodStart: e.target.value })}
              />
            </Field>
            <Field label="Period end">
              <Input
                type="date"
                value={creating.periodEnd}
                onChange={(e) => setCreating({ ...creating, periodEnd: e.target.value })}
              />
            </Field>
            <Field label="PDF">
              <Button type="button" variant="outline" size="sm" disabled={uploading === "new"} onClick={() => pickFile("new")}>
                {uploading === "new" ? <Loader2 className="size-3.5 animate-spin" /> : <FileUp className="size-3.5" />}
                {creating.fileUrl ? "Replace PDF" : "Upload PDF"}
              </Button>
            </Field>
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={create} disabled={save.isPending || !creating.invoiceNumber.trim()}>
              {save.isPending && <Loader2 className="size-3.5 animate-spin" />}
              Save invoice
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setCreating(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {invoices.length === 0 && !creating ? (
        <p className="text-sm text-muted-foreground">No invoices yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Invoice</th>
                <th className="py-2 pr-3 font-medium">Period</th>
                <th className="py-2 pr-3 font-medium">Amount</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 font-medium">PDF</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id} className="border-b last:border-0">
                  <td className="py-2 pr-3 font-medium">
                    {inv.invoiceNumber}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {inv.paidAt ? `Paid ${formatDay(inv.paidAt)}` : inv.sentAt ? `Sent ${formatDay(inv.sentAt)}` : "Not sent"}
                    </span>
                  </td>
                  <td className="py-2 pr-3 whitespace-nowrap">
                    {formatDay(inv.periodStart)} – {formatDay(inv.periodEnd)}
                  </td>
                  <td className="py-2 pr-3 tabular-nums">{formatRupiah(inv.amount)}</td>
                  <td className="py-2 pr-3">
                    <Select value={inv.status} onValueChange={(v) => setStatus(inv, v as InvoiceStatus)}>
                      <SelectTrigger size="sm" className="w-28 capitalize">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {INVOICE_STATUSES.map((s) => (
                          <SelectItem key={s} value={s} className="capitalize">
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="py-2">
                    <div className="flex gap-1.5">
                      {inv.fileUrl && (
                        <Button asChild size="xs" variant="outline">
                          <a href={inv.fileUrl} target="_blank" rel="noopener noreferrer">
                            View
                          </a>
                        </Button>
                      )}
                      <Button size="xs" variant="ghost" disabled={uploading === inv.id} onClick={() => pickFile(inv.id)}>
                        {uploading === inv.id ? <Loader2 className="size-3 animate-spin" /> : <FileUp className="size-3" />}
                        {inv.hasFile ? "Replace" : "Upload"}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  )
}

function RequestsPanel({ requests }: { requests: SubscriptionRequest[] }) {
  const update = useUpdateRequest()
  return (
    <Panel title="Requests" subtitle="Every plan request from this tenant, as emailed to the team.">
      {requests.length === 0 ? (
        <p className="text-sm text-muted-foreground">No requests.</p>
      ) : (
        <ul className="divide-y">
          {requests.map((r) => (
            <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium">
                  {r.kind === "new" ? "Sign-up" : r.kind === "upgrade" ? "Upgrade" : "Renewal"} · {r.plan.name} ·{" "}
                  {r.billingCycle === "yearly" ? "Yearly" : "Monthly"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDay(r.createdAt)} · {r.contactName} · {r.contactEmail}
                  {r.contactPhone ? ` · ${r.contactPhone}` : ""}
                </p>
                {r.message && <p className="mt-1 whitespace-pre-line text-xs">{r.message}</p>}
              </div>
              <RequestStatusSelect
                value={r.status}
                onChange={(status) =>
                  update.mutate({ id: r.id, status }, { onError: (err) => toastApiError(err) })
                }
              />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

export function RequestStatusSelect({
  value,
  onChange,
}: {
  value: RequestStatus
  onChange: (status: RequestStatus) => void
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as RequestStatus)}>
      <SelectTrigger
        size="sm"
        className={cn("w-32 capitalize", value === "new" && "border-amber-300 bg-amber-50 text-amber-900")}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {REQUEST_STATUSES.map((s) => (
          <SelectItem key={s} value={s} className="capitalize">
            {s}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function Panel({
  title,
  subtitle,
  action,
  children,
}: {
  title: string
  subtitle?: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="space-y-4 rounded-3xl border border-[#E2EBEE] bg-white p-6 shadow-2xs">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#0F171A]">{title}</h2>
          {subtitle && <p className="text-xs text-[#64748B]">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <span className="text-sm font-medium text-[#0F171A]">{label}</span>
      {children}
      {hint && <p className="text-xs text-[#64748B]">{hint}</p>}
    </div>
  )
}
