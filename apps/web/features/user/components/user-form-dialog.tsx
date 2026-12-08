"use client"

import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import { toast } from "sonner"
import { toastApiError } from "@/lib/api-error"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { useRoles } from "@/features/role/hooks/use-roles"
import { sortRoles, withinOwnAccess } from "@/features/role/lib/access"
import { useMe } from "@/features/auth/hooks/use-me"

import {
  createUserSchema,
  updateUserSchema,
  type CreateUserValues,
  type UpdateUserValues,
} from "../schemas/user"
import { useCreateUser, useUpdateUser } from "../hooks/use-users"
import type { User } from "../types"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  editTarget?: User
  filterTenantId?: string | null
}

const selectClass =
  "h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"

export function UserFormDialog({ open, onOpenChange, editTarget, filterTenantId }: Props) {
  const isEdit = !!editTarget
  const { mutate: create, isPending: creating } = useCreateUser(filterTenantId)
  const { mutate: update, isPending: updating } = useUpdateUser()
  const { data: allRoles = [] } = useRoles(filterTenantId)
  const { data: me } = useMe()
  // Only roles within the caller's own access can be given (the API enforces it too).
  const isSelf = isEdit && editTarget.id === me?.id
  const roles = isSelf
    ? allRoles.filter((r) => r.id === editTarget.roleId) // your own role is fixed
    : sortRoles(allRoles.filter((r) => withinOwnAccess(r, me)))
  const isPending = creating || updating

  const createForm = useForm<CreateUserValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { name: "", email: "", password: "", roleId: "" },
  })

  const updateForm = useForm<UpdateUserValues>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: { name: "", email: "", roleId: "", password: "" },
  })

  const { register, handleSubmit, reset, formState: { errors } } = isEdit ? updateForm : createForm

  useEffect(() => {
    if (isEdit) {
      updateForm.reset({
        name: editTarget.name,
        email: editTarget.email,
        roleId: editTarget.roleId,
        password: "",
      })
    } else {
      createForm.reset({ name: "", email: "", password: "", roleId: "" })
    }
  }, [editTarget, open])

  function onSubmit(values: CreateUserValues | UpdateUserValues) {
    if (isEdit) {
      const v = values as UpdateUserValues
      update(
        { id: editTarget.id, name: v.name, email: v.email, roleId: v.roleId, password: v.password },
        {
          onSuccess: () => onOpenChange(false),
          onError: (err) => toastApiError(err, "Failed to update user"),
        },
      )
    } else {
      create(values as CreateUserValues, {
        onSuccess: (res) => {
          if (res.emailSent) {
            toast.success("User created and invitation email sent")
          } else if (res.inviteUrl) {
            navigator.clipboard?.writeText(res.inviteUrl).catch(() => {})
            toast.success("User created! Invite link copied to clipboard", {
              description: "Share the activation link with this staff member.",
              action: {
                label: "Copy Link",
                onClick: () => {
                  navigator.clipboard?.writeText(res.inviteUrl!).catch(() => {})
                },
              },
              duration: 10000,
            })
          } else {
            toast.success("User created")
          }
          onOpenChange(false)
        },
        onError: (err) => toastApiError(err, "Failed to create user"),
      })
    }
  }

  const scopeBadge = (roleId: string) => {
    const role = roles.find((r) => r.id === roleId)
    if (!role) return null
    if (role.presetKey) {
      return (
        <p className="text-xs text-muted-foreground">
          {role.presetDescription ?? "Default role"}
        </p>
      )
    }
    return (
      <span className={cn(
        "ml-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        role.scope === "GLOBAL"
          ? "bg-purple-50 text-purple-700 ring-purple-600/20"
          : "bg-blue-50 text-blue-700 ring-blue-600/20",
      )}>
        {role.scope === "GLOBAL" ? "Global" : "Tenant"}
      </span>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit User" : "Add User"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit as never)} noValidate>
          <FieldSet disabled={isPending}>
            <FieldGroup>
              <Field data-invalid={!!errors.name}>
                <FieldLabel htmlFor="user-name">Name</FieldLabel>
                <Input
                  id="user-name"
                  placeholder="e.g. John Doe"
                  aria-invalid={!!errors.name}
                  {...register("name")}
                />
                <FieldError errors={[errors.name]} />
              </Field>

              <Field data-invalid={!!errors.email}>
                <FieldLabel htmlFor="user-email">Email</FieldLabel>
                <Input
                  id="user-email"
                  type="email"
                  placeholder="john@example.com"
                  aria-invalid={!!errors.email}
                  {...register("email")}
                />
                <FieldError errors={[errors.email]} />
              </Field>

              <Field data-invalid={!!errors.password}>
                <FieldLabel htmlFor="user-password">
                  Password
                  <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                    {isEdit ? "(leave blank to keep current)" : "(optional — invited via email)"}
                  </span>
                </FieldLabel>
                <Input
                  id="user-password"
                  type="password"
                  placeholder={isEdit ? "••••••••" : "Leave blank to let user set via email"}
                  aria-invalid={!!errors.password}
                  {...register("password")}
                />
                <FieldDescription className="text-xs">
                  {isEdit
                    ? "Must be at least 8 characters and include uppercase, lowercase, and a number."
                    : "An invitation email will be sent so the user can set their password and activate their account."}
                </FieldDescription>
                <FieldError errors={[errors.password]} />
              </Field>

              <Field data-invalid={!!errors.roleId}>
                <FieldLabel htmlFor="user-role">Role</FieldLabel>
                <div className="space-y-1">
                  <select
                    id="user-role"
                    aria-invalid={!!errors.roleId}
                    className={cn(selectClass, errors.roleId && "border-destructive")}
                    {...register("roleId")}
                  >
                    <option value="">Select a role</option>
                    {/* Picking a default role is all a new staff account needs. */}
                    {roles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.name}
                        {role.presetKey ? " (default)" : role.scope === "GLOBAL" ? " (Global — full access)" : " (custom)"}
                      </option>
                    ))}
                  </select>
                  {isSelf && (
                    <p className="text-xs text-muted-foreground">You can&apos;t change your own role.</p>
                  )}
                  {/* Scope hint */}
                  {(() => {
                    const watchedRoleId = isEdit
                      ? updateForm.watch("roleId")
                      : createForm.watch("roleId")
                    return scopeBadge(watchedRoleId)
                  })()}
                </div>
                <FieldError errors={[errors.roleId]} />
              </Field>
            </FieldGroup>
          </FieldSet>

          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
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
