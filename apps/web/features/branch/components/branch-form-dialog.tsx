"use client"

import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toastApiError } from "@/lib/api-error"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FieldError, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

import { type Branch, useCreateBranch, useUpdateBranch } from "../hooks/use-branches"

const branchSchema = z.object({
  name: z.string().min(2, "At least 2 characters").max(100, "Max 100 characters"),
  slug: z
    .string()
    .max(100)
    .regex(/^[a-z0-9-]*$/, "Only lowercase letters, numbers, and hyphens"),
  address: z.string().max(255),
  city: z.string().max(100),
  province: z.string().max(100),
  copyMenu: z.boolean(),
})

type BranchValues = z.infer<typeof branchSchema>

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  editTarget?: Branch
}

export function BranchFormDialog({ open, onOpenChange, editTarget }: Props) {
  const isEdit = !!editTarget
  const { mutate: create, isPending: creating } = useCreateBranch()
  const { mutate: update, isPending: updating } = useUpdateBranch()
  const isPending = creating || updating

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BranchValues>({ resolver: zodResolver(branchSchema) })

  useEffect(() => {
    reset({
      name: editTarget?.name ?? "",
      slug: editTarget?.slug ?? "",
      address: editTarget?.address ?? "",
      city: editTarget?.city ?? "",
      province: editTarget?.province ?? "",
      copyMenu: true,
    })
  }, [editTarget, open, reset])

  function onSubmit({ copyMenu, ...values }: BranchValues) {
    // Empty slug → the API derives one from the master slug + branch name.
    const payload = { ...values, slug: values.slug || undefined }
    const done = { onSuccess: () => onOpenChange(false), onError: (e: Error) => toastApiError(e) }
    if (isEdit) update({ id: editTarget.id, ...payload }, done)
    else create({ ...payload, copyMenu }, done)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Branch" : "Add Branch"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <FieldSet disabled={isPending}>
            <FieldGroup>
              <Field data-invalid={!!errors.name}>
                <FieldLabel htmlFor="branch-name">Name</FieldLabel>
                <Input id="branch-name" placeholder="e.g. Cabang Kemang" aria-invalid={!!errors.name} {...register("name")} />
                <FieldError errors={[errors.name]} />
              </Field>
              <Field data-invalid={!!errors.slug}>
                <FieldLabel htmlFor="branch-slug">Slug (used in the guest QR link)</FieldLabel>
                <Input id="branch-slug" placeholder="Leave empty to generate" aria-invalid={!!errors.slug} {...register("slug")} />
                <FieldError errors={[errors.slug]} />
              </Field>
              <Field>
                <FieldLabel htmlFor="branch-address">Address</FieldLabel>
                <Input id="branch-address" {...register("address")} />
              </Field>
              <Field>
                <FieldLabel htmlFor="branch-city">City</FieldLabel>
                <Input id="branch-city" {...register("city")} />
              </Field>
              <Field>
                <FieldLabel htmlFor="branch-province">Province</FieldLabel>
                <Input id="branch-province" {...register("province")} />
              </Field>
              {!isEdit && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4" {...register("copyMenu")} />
                  Copy categories and menus from the main outlet
                </label>
              )}
            </FieldGroup>
          </FieldSet>
          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
