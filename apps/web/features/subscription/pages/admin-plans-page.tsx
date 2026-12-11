"use client"

import { useState } from "react"
import { Loader2, Pencil, Plus } from "lucide-react"
import { toast } from "sonner"
import { toastApiError } from "@/lib/api-error"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { type PlanInput, useAdminPlans, useSavePlan } from "../hooks/use-admin-subscriptions"
import { FEATURE_KEYS, FEATURE_LABELS, formatRupiah, LIMIT_KEYS, LIMIT_LABELS, type Plan } from "../types"

const EMPTY: PlanInput = {
  code: "",
  name: "",
  description: "",
  priceMonthly: 0,
  priceYearly: 0,
  features: [],
  limits: {},
  isPublic: true,
  sortOrder: 0,
}

/** GLOBAL: the plan catalog shown at registration and on the tenant upgrade form. */
export function AdminPlansPage() {
  const { data: plans = [], isLoading } = useAdminPlans()
  const [editing, setEditing] = useState<{ id?: string; input: PlanInput } | null>(null)

  return (
    <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6">
      <PageHeader
        title="Plans"
        description="Prices, features and quotas. Changes apply to every tenant on the plan; use a tenant's subscription page for one-off terms."
        actions={
          <Button onClick={() => setEditing({ input: { ...EMPTY, sortOrder: plans.length + 1 } })}>
            <Plus className="size-4" /> New plan
          </Button>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {isLoading && Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-64 rounded-3xl" />)}
        {plans.map((plan) => (
          <section key={plan.id} className="space-y-3 rounded-3xl border border-[#E2EBEE] bg-white p-6 shadow-2xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#0F171A]">
                  {plan.name}
                  {!plan.isPublic && (
                    <span className="ml-2 rounded-full bg-[#F1F5F9] px-2 py-0.5 text-xs font-semibold text-[#64748B]">
                      private
                    </span>
                  )}
                </h2>
                <p className="font-mono text-xs text-[#64748B]">{plan.code}</p>
              </div>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`Edit ${plan.name}`}
                onClick={() => setEditing({ id: plan.id, input: toInput(plan) })}
              >
                <Pencil />
              </Button>
            </div>
            {plan.description && <p className="text-sm text-[#64748B]">{plan.description}</p>}
            <p className="text-sm">
              <b>{formatRupiah(plan.priceMonthly)}</b>/month · <b>{formatRupiah(plan.priceYearly)}</b>/year
            </p>
            <ul className="space-y-0.5 text-sm">
              {plan.features.map((f) => (
                <li key={f}>✓ {FEATURE_LABELS[f]}</li>
              ))}
            </ul>
            <p className="text-xs text-[#64748B]">
              {LIMIT_KEYS.map((k) => `${LIMIT_LABELS[k]}: ${plan.limits[k] ?? "∞"}`).join(" · ")}
            </p>
          </section>
        ))}
      </div>

      {editing && <PlanDialog key={editing.id ?? "new"} editing={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function toInput(plan: Plan): PlanInput {
  return {
    code: plan.code,
    name: plan.name,
    description: plan.description,
    priceMonthly: plan.priceMonthly,
    priceYearly: plan.priceYearly,
    features: plan.features,
    limits: plan.limits,
    isPublic: plan.isPublic,
    sortOrder: plan.sortOrder,
  }
}

function PlanDialog({
  editing,
  onClose,
}: {
  editing: { id?: string; input: PlanInput }
  onClose: () => void
}) {
  const save = useSavePlan()
  const [form, setForm] = useState<PlanInput>(editing.input)
  const set = (patch: Partial<PlanInput>) => setForm({ ...form, ...patch })

  function submit() {
    save.mutate(
      { id: editing.id, input: { ...form, description: form.description?.trim() || null } },
      {
        onSuccess: () => {
          toast.success("Plan saved")
          onClose()
        },
        onError: (err) => toastApiError(err),
      },
    )
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing.id ? `Edit ${editing.input.name}` : "New plan"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Labeled label="Name">
            <Input value={form.name} onChange={(e) => set({ name: e.target.value })} />
          </Labeled>
          <Labeled label="Code" hint="Lowercase, used at registration">
            <Input value={form.code} onChange={(e) => set({ code: e.target.value.toLowerCase() })} />
          </Labeled>
          <Labeled label="Monthly price (Rp)">
            <Input
              type="number"
              min={0}
              value={form.priceMonthly}
              onChange={(e) => set({ priceMonthly: Math.max(0, Number(e.target.value)) })}
            />
          </Labeled>
          <Labeled label="Yearly price (Rp)">
            <Input
              type="number"
              min={0}
              value={form.priceYearly}
              onChange={(e) => set({ priceYearly: Math.max(0, Number(e.target.value)) })}
            />
          </Labeled>
        </div>
        <Labeled label="Description">
          <Input value={form.description ?? ""} onChange={(e) => set({ description: e.target.value })} />
        </Labeled>
        <div>
          <p className="mb-1.5 text-sm font-medium">Features</p>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {FEATURE_KEYS.map((f) => (
              <label key={f} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4"
                  checked={form.features.includes(f)}
                  onChange={(e) =>
                    set({
                      features: e.target.checked ? [...form.features, f] : form.features.filter((x) => x !== f),
                    })
                  }
                />
                {FEATURE_LABELS[f]}
              </label>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {LIMIT_KEYS.map((k) => (
            <Labeled key={k} label={LIMIT_LABELS[k]} hint="Empty = unlimited">
              <Input
                type="number"
                min={0}
                value={form.limits[k] ?? ""}
                onChange={(e) =>
                  set({
                    limits: {
                      ...form.limits,
                      [k]: e.target.value === "" ? null : Math.max(0, Number(e.target.value)),
                    },
                  })
                }
              />
            </Labeled>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.isPublic} onChange={(e) => set({ isPublic: e.target.checked })} />
            Shown at registration and on the upgrade form
          </label>
          <Labeled label="Order">
            <Input
              type="number"
              className="w-20"
              value={form.sortOrder}
              onChange={(e) => set({ sortOrder: Number(e.target.value) })}
            />
          </Labeled>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={save.isPending || !form.name.trim() || !form.code.trim()}>
            {save.isPending && <Loader2 className="size-4 animate-spin" />}
            Save plan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Labeled({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  )
}
