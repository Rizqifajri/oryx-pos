"use client"

import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { CircleAlert, CircleCheck } from "lucide-react"
import { AuthShell } from "@/features/auth/components/auth-shell"
import { useForgotPassword } from "@/features/auth/hooks/use-auth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FieldError, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field"

const schema = z.object({
  email: z.string().email("Enter a valid email address"),
})

type FormValues = z.infer<typeof schema>

export default function ForgotPasswordPage() {
  const { mutate: sendReset, isPending, isSuccess, error } = useForgotPassword()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const onSubmit = (data: FormValues) => sendReset(data)

  return (
    <AuthShell
      title="Forgot password"
      description="Enter your email and we’ll send you a reset link."
      className="max-w-sm"
      footer={
        <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
          Back to Sign in
        </Link>
      }
    >
      {isSuccess ? (
        <div className="space-y-4">
          <p role="status" className="flex items-start gap-2 border border-green-600/30 bg-green-600/10 px-3 py-2 text-sm text-green-700 dark:text-green-400">
            <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            If an account with that email exists, we’ve sent a password reset link.
          </p>
          <Button asChild variant="outline" className="w-full">
            <Link href="/login">Return to Sign in</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <FieldSet disabled={isPending} className="gap-6">
            {error && (
              <p role="alert" className="flex items-start gap-2 border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                {error.message}
              </p>
            )}
            <FieldGroup>
              <Field data-invalid={!!errors.email}>
                <FieldLabel htmlFor="forgot-email">Email</FieldLabel>
                <Input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  aria-invalid={!!errors.email}
                  {...register("email")}
                />
                <FieldError errors={[errors.email]} />
              </Field>
            </FieldGroup>
            <Button type="submit" size="lg" className="w-full" disabled={isPending}>
              {isPending ? "Sending…" : "Send reset link"}
            </Button>
          </FieldSet>
        </form>
      )}
    </AuthShell>
  )
}
