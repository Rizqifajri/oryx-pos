"use client"

import { Suspense, useEffect, useRef } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { CircleAlert, CircleCheck, Loader2 } from "lucide-react"
import { AuthShell } from "@/features/auth/components/auth-shell"
import { useVerifyEmail } from "@/features/auth/hooks/use-auth"
import { Button } from "@/components/ui/button"

function VerifyEmailContent() {
  const searchParams = useSearchParams()
  const token = searchParams.get("token") ?? ""
  const { mutate: verifyEmail, isPending, isSuccess, isError, error } = useVerifyEmail()
  const triggered = useRef(false)

  useEffect(() => {
    if (token && !triggered.current) {
      triggered.current = true
      verifyEmail({ token })
    }
  }, [token, verifyEmail])

  if (!token) {
    return (
      <div className="space-y-4 text-center">
        <CircleAlert className="mx-auto size-10 text-destructive" />
        <p className="text-sm text-destructive">Missing verification token.</p>
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Back to Sign in</Link>
        </Button>
      </div>
    )
  }

  if (isPending || (!isSuccess && !isError)) {
    return (
      <div className="space-y-3 py-4 text-center">
        <Loader2 className="mx-auto size-8 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Verifying your email address…</p>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="space-y-4 text-center">
        <CircleAlert className="mx-auto size-10 text-destructive" />
        <p className="text-sm text-destructive">
          {error?.message || "Invalid or expired verification link."}
        </p>
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Back to Sign in</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4 text-center">
      <CircleCheck className="mx-auto size-10 text-green-600" />
      <p className="text-sm text-foreground">
        Your email has been verified. You can now sign in to your account.
      </p>
      <Button asChild className="w-full">
        <Link href="/login?verified=true">Continue to Sign in</Link>
      </Button>
    </div>
  )
}

export default function VerifyEmailPage() {
  return (
    <AuthShell
      title="Email verification"
      description="Confirming your email address."
      className="max-w-sm"
      footer={
        <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
          Back to Sign in
        </Link>
      }
    >
      <Suspense fallback={null}>
        <VerifyEmailContent />
      </Suspense>
    </AuthShell>
  )
}
