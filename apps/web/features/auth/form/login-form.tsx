"use client"

import { useForm } from "react-hook-form"
import { Suspense } from "react"
import Link from "next/link"
import { zodResolver } from "@hookform/resolvers/zod"
import { useSearchParams } from "next/navigation"
import { CircleAlert, CircleCheck } from "lucide-react"
import { toast } from "sonner"
import { toastApiError } from "@/lib/api-error"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field"

import { loginSchema, type LoginInput } from "../schemas/login"
import { useLogin, useResendVerification } from "../hooks/use-auth"
import { PasswordInput } from "../components/password-input"

function LoginFormInner() {
  const searchParams = useSearchParams()
  const justRegistered = searchParams.get("registered") === "true"
  const justReset = searchParams.get("reset") === "true"
  const justVerified = searchParams.get("verified") === "true"

  const { mutate: login, isPending, error } = useLogin()
  const { mutate: resendVerification, isPending: resending } = useResendVerification()

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = (data: LoginInput) => login(data)

  const handleResend = () => {
    const email = getValues("email")
    if (!email) {
      toast.error("Enter your email address first")
      return
    }
    resendVerification(
      { email },
      {
        onSuccess: () => toast.success("Verification email sent. Check your inbox."),
        onError: (err) => toastApiError(err, "Failed to resend verification email"),
      },
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldSet disabled={isPending} className="gap-6">
        {justRegistered && !error && (
          <p role="status" className="flex items-start gap-2 border border-green-600/30 bg-green-600/10 px-3 py-2 text-sm text-green-700 dark:text-green-400">
            <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            Account created! Check your email to verify your account before signing in.
          </p>
        )}

        {justVerified && !error && (
          <p role="status" className="flex items-start gap-2 border border-green-600/30 bg-green-600/10 px-3 py-2 text-sm text-green-700 dark:text-green-400">
            <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            Email verified. Sign in to continue.
          </p>
        )}

        {justReset && !error && (
          <p role="status" className="flex items-start gap-2 border border-green-600/30 bg-green-600/10 px-3 py-2 text-sm text-green-700 dark:text-green-400">
            <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            Password updated. Sign in with your new password.
          </p>
        )}

        {error && (
          <div role="alert" className="space-y-2 border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            <p className="flex items-start gap-2">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{error.statusCode === 401 ? "Wrong email or password." : error.message}</span>
            </p>
            {error.code === "EMAIL_NOT_VERIFIED" && (
              <button
                type="button"
                onClick={handleResend}
                disabled={resending}
                className="text-xs font-medium underline underline-offset-4 hover:opacity-80"
              >
                {resending ? "Sending…" : "Resend verification email"}
              </button>
            )}
          </div>
        )}

        <FieldGroup>
          <Field data-invalid={!!errors.email}>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              aria-invalid={!!errors.email}
              {...register("email")}
            />
            <FieldError errors={[errors.email]} />
          </Field>

          <Field data-invalid={!!errors.password}>
            <div className="flex items-center justify-between">
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <Link
                href="/forgot-password"
                className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="password"
              autoComplete="current-password"
              aria-invalid={!!errors.password}
              {...register("password")}
            />
            <FieldError errors={[errors.password]} />
          </Field>
        </FieldGroup>

        <Button
          type="submit"
          size="lg"
          className="w-full cursor-pointer bg-foreground text-background hover:bg-foreground/90"
          disabled={isPending}
        >
          {isPending ? "Signing in…" : "Sign in"}
        </Button>
      </FieldSet>
    </form>
  )
}

export function LoginForm() {
  return (
    <Suspense fallback={null}>
      <LoginFormInner />
    </Suspense>
  )
}