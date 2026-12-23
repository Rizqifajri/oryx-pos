"use client"

import { useEffect, useRef, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Camera, CircleCheck, KeyRound, Loader2, Mail, Trash2, User } from "lucide-react"
import { toast } from "sonner"
import { toastApiError } from "@/lib/api-error"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field"
import { Skeleton } from "@/components/ui/skeleton"
import { useMe } from "@/features/auth/hooks/use-me"
import { useForgotPassword, useUpdateProfile } from "@/features/auth/hooks/use-auth"
import { useHasPermission } from "@/features/auth/hooks/use-permissions"
import { OutletSettingsForm } from "@/features/branch/components/outlet-settings-form"
import { useMyTenant, useUpdateMyTenant } from "@/features/table/hooks/use-table-sessions"
import { PERMISSIONS } from "@/constants/permissions"
import { DEFAULT_RATES } from "@/lib/pricing"

const API_BASE = process.env.NEXT_PUBLIC_API_URL
const MAX_AVATAR_BYTES = 5 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
])

async function uploadAvatarFile(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Only JPEG, PNG, WebP, or GIF images are allowed")
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error("Image must be 5 MB or smaller")
  }

  const token =
    typeof window !== "undefined" ? localStorage.getItem("access_token") : null

  const presignRes = await fetch(`${API_BASE}/uploads/avatar`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ contentType: file.type, size: file.size }),
  })

  const presignBody = (await presignRes.json().catch(() => null)) as {
    success: boolean
    data?: { uploadUrl: string; imageUrl: string }
    message?: string
  } | null

  if (
    !presignRes.ok ||
    !presignBody?.success ||
    !presignBody.data?.uploadUrl ||
    !presignBody.data?.imageUrl
  ) {
    throw new Error(presignBody?.message ?? "Failed to prepare avatar upload")
  }

  const uploadRes = await fetch(presignBody.data.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  })
  if (!uploadRes.ok) {
    throw new Error("Failed to upload avatar")
  }

  return presignBody.data.imageUrl
}

const profileSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
})

export function SettingsPage() {
  const { data: me, isLoading } = useMe()
  const { mutateAsync: updateProfile, isPending: savingProfile } = useUpdateProfile()
  const { mutateAsync: sendResetLink, isPending: sendingReset } = useForgotPassword()

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [resetSent, setResetSent] = useState(false)

  const profileForm = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: "" },
  })

  useEffect(() => {
    if (me) {
      profileForm.reset({ name: me.name })
      setAvatarPreview(me.avatarUrl ?? null)
    }
  }, [me, profileForm])

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return

    setUploadingAvatar(true)
    try {
      const imageUrl = await uploadAvatarFile(file)
      const updated = await updateProfile({ avatarUrl: imageUrl })
      setAvatarPreview(updated.avatarUrl ?? imageUrl)
      toast.success("Profile photo updated")
    } catch (err) {
      toastApiError(err, "Failed to update photo")
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleRemoveAvatar = async () => {
    setUploadingAvatar(true)
    try {
      await updateProfile({ avatarUrl: null })
      setAvatarPreview(null)
      toast.success("Profile photo removed")
    } catch (err) {
      toastApiError(err, "Failed to remove photo")
    } finally {
      setUploadingAvatar(false)
    }
  }

  const onSaveProfile = async (values: z.infer<typeof profileSchema>) => {
    try {
      await updateProfile({ name: values.name })
      toast.success("Profile name updated")
    } catch (err) {
      toastApiError(err, "Failed to update profile")
    }
  }

  const handleSendPasswordReset = async () => {
    if (!me?.email) return
    try {
      await sendResetLink({ email: me.email })
      setResetSent(true)
      toast.success(`Reset password link sent to ${me.email}`)
    } catch (err) {
      toastApiError(err, "Failed to send reset link")
    }
  }

  const initials =
    me?.name
      .split(" ")
      .map((n) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || ""

  return (
    <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6">
      <PageHeader
        title="Account Settings"
        description="Manage your profile photo, display name, and password."
      />

      <div className="grid max-w-4xl grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Profile Card */}
        <section className="rounded-3xl border border-[#E2EBEE] bg-white p-6 shadow-2xs space-y-6">
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-full bg-[#DCF29B] text-[#2B4208]">
              <User className="size-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#0F171A]">Profile</h2>
              <p className="text-xs text-[#64748B]">Update your photo and name</p>
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="size-20 rounded-full" />
              <Skeleton className="h-9 w-full rounded-xl" />
            </div>
          ) : (
            <>
              <div className="flex items-center gap-4">
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt={me?.name ?? "Avatar"}
                    className="size-20 rounded-full border border-[#E2EBEE] object-cover"
                  />
                ) : (
                  <div className="grid size-20 place-items-center rounded-full bg-[#DCF29B] text-xl font-extrabold text-[#2B4208]">
                    {initials || <User className="size-7" />}
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      onChange={handleAvatarChange}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploadingAvatar}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {uploadingAvatar ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Camera className="size-3.5" />
                      )}
                      {uploadingAvatar ? "Uploading…" : "Change photo"}
                    </Button>
                    {avatarPreview && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        disabled={uploadingAvatar}
                        onClick={handleRemoveAvatar}
                      >
                        <Trash2 className="size-3.5" />
                        Remove
                      </Button>
                    )}
                  </div>
                  <p className="text-[11px] text-[#64748B]">
                    JPEG, PNG, WebP, or GIF. Max 5 MB.
                  </p>
                </div>
              </div>

              <form onSubmit={profileForm.handleSubmit(onSaveProfile)} noValidate>
                <FieldSet disabled={savingProfile} className="gap-4">
                  <FieldGroup>
                    <Field data-invalid={!!profileForm.formState.errors.name}>
                      <FieldLabel htmlFor="settings-name">Full Name</FieldLabel>
                      <Input
                        id="settings-name"
                        aria-invalid={!!profileForm.formState.errors.name}
                        {...profileForm.register("name")}
                      />
                      <FieldError errors={[profileForm.formState.errors.name]} />
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="settings-email">Email</FieldLabel>
                      <Input
                        id="settings-email"
                        value={me?.email ?? ""}
                        disabled
                        className="bg-[#F5F8FA]"
                      />
                    </Field>
                  </FieldGroup>

                  <Button type="submit" disabled={savingProfile} className="w-full sm:w-auto">
                    {savingProfile ? "Saving…" : "Save changes"}
                  </Button>
                </FieldSet>
              </form>
            </>
          )}
        </section>

        {/* Change Password Card */}
        <section className="flex flex-col justify-between rounded-3xl border border-[#E2EBEE] bg-white p-6 shadow-2xs space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="grid size-9 place-items-center rounded-full bg-[#9CD8CB] text-[#0F3D36]">
                <KeyRound className="size-4" />
              </span>
              <div>
                <h2 className="text-base font-bold text-[#0F171A]">Password</h2>
                <p className="text-xs text-[#64748B]">Reset your password via email verification</p>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[#334155]">
              For your security, clicking <strong>Change Password</strong> sends a reset link to{" "}
              <strong className="text-[#0F171A]">{me?.email ?? "your email"}</strong>. Open the link to
              create a new password and sign in again.
            </p>

            {resetSent && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-2xl border border-green-600/25 bg-green-600/10 px-4 py-3 text-xs font-medium text-green-800"
              >
                <CircleCheck className="mt-0.5 size-4 shrink-0" />
                <span>
                  Reset link sent to <strong>{me?.email}</strong>. Check your inbox to create a new password.
                </span>
              </div>
            )}
          </div>

          <div>
            <Button
              type="button"
              disabled={isLoading || !me?.email || sendingReset}
              onClick={handleSendPasswordReset}
              className="w-full sm:w-auto"
            >
              {sendingReset ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Mail className="size-4" />
              )}
              {sendingReset
                ? "Sending reset link…"
                : resetSent
                  ? "Resend reset link"
                  : "Change Password"}
            </Button>
          </div>
        </section>
      </div>

      <OutletSection />
    </div>
  )
}

/** The outlet being worked in (main, or a branch while switched): contact, hours and rates. */
function OutletSection() {
  const { data: me } = useMe()
  const { data: tenant } = useMyTenant()
  const update = useUpdateMyTenant()
  const { hasPermission: canEdit } = useHasPermission(PERMISSIONS.TENANT_MANAGE_OWN)
  if (!tenant || !me) return null

  return (
    <section className="max-w-4xl space-y-4 rounded-3xl border border-[#E2EBEE] bg-white p-6 shadow-2xs">
      <div>
        <h2 className="text-base font-semibold">Outlet: {tenant.name}</h2>
        <p className="text-sm text-muted-foreground">
          Contact, opening hours and the tax and service charge added to orders here.
          {!canEdit && " Only the owner or a manager can change them."}
        </p>
      </div>
      <OutletSettingsForm
        key={tenant.id}
        value={tenant}
        inherited={me.rates ?? DEFAULT_RATES}
        inheritedFrom={tenant.parentTenantId ? "main outlet's rate" : "default rate"}
        readOnly={!canEdit}
        isPending={update.isPending}
        onSave={(settings) =>
          update.mutate(settings, {
            onSuccess: () => toast.success("Outlet settings saved"),
            onError: (e) => toastApiError(e, "Failed to save outlet settings"),
          })
        }
      />
    </section>
  )
}
