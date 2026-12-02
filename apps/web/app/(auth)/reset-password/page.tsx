"use client"

import { Suspense } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { CircleAlert } from "lucide-react"
import { AuthShell } from "@/features/auth/components/auth-shell"
import { PasswordInput } from "@/features/auth/components/password-input"
import { useResetPassword } from "@/features/auth/hooks/use-auth"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field"

const schema = z
  .object({
    password: z
      .string()
      .min(8, "Minimum 8 characters")
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
        "Password must contain uppercase, lowercase, and digit",
      ),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  })

type FormValues = z.infer<typeof schema>

function ResetPasswordInner() {
  const searchParams = useSearchParams()
  const token = searchParams.get("token") ?? ""
  const isInvited = searchParams.get("invited") === "true"

  const { mutate: resetPassword, isPending, error } = useResetPassword()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  if (!token) {
    return (
      <div className="space-y-4 text-center">
        <CircleAlert className="mx-auto size-10 text-destructive" />
        <p className="text-sm text-destructive">Missing or invalid reset token.</p>
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Back to Sign in</Link>
        </Button>
      </div>
    )
  }

  const onSubmit = (data: FormValues) => {
    resetPassword({ token, password: data.password })
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldSet disabled={isPending} className="gap-6">
        {error && (
          <p role="alert" className="flex items-start gap-2 border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {error.message}
          </p>
        )}

        <FieldGroup>
          <Field data-invalid={!!errors.password}>
            <FieldLabel htmlFor="new-password">New Password</FieldLabel>
            <PasswordInput
              id="new-password"
              autoComplete="new-password"
              aria-invalid={!!errors.password}
              {...register("password")}
            />
            <FieldDescription className="text-xs">
              At least 8 characters with uppercase, lowercase, and a number.
            </FieldDescription>
            <FieldError errors={[errors.password]} />
          </Field>

          <Field data-invalid={!!errors.confirmPassword}>
            <FieldLabel htmlFor="confirm-password">Confirm Password</FieldLabel>
            <PasswordInput
              id="confirm-password"
              autoComplete="new-password"
              aria-invalid={!!errors.confirmPassword}
              {...register("confirmPassword")}
            />
            <FieldError errors={[errors.confirmPassword]} />
          </Field>
        </FieldGroup>

        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending
            ? "Saving…"
            : isInvited
              ? "Set password & activate account"
              : "Reset password"}
        </Button>
      </FieldSet>
    </form>
  )
}

function ResetPasswordShell() {
  const searchParams = useSearchParams()
  const isInvited = searchParams.get("invited") === "true"
  return (
    <AuthShell
      title={isInvited ? "Accept invitation" : "Create new password"}
      description={
        isInvited
          ? "Set a password to activate your Oryx POS account."
          : "Create a new password for your account, then sign in again."
      }
      className="max-w-sm"
      footer={
        <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
          Back to Sign in
        </Link>
      }
    >
      <ResetPasswordInner />
    </AuthShell>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordShell />
    </Suspense>
  )
}
