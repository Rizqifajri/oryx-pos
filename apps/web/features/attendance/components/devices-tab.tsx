"use client"

import { useState } from "react"
import { Fingerprint, ShieldCheck, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { toastApiError } from "@/lib/api-error"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  useAttendancePasskeys,
  useDeletePasskey,
  useRegisterPasskey,
} from "../hooks/use-attendance"

export function DevicesTab() {
  const [deviceName, setDeviceName] = useState("")
  const { data: passkeysData, isLoading } = useAttendancePasskeys()
  const passkeys = passkeysData?.passkeys ?? []

  const registerPasskey = useRegisterPasskey()
  const deletePasskey = useDeletePasskey()

  const handleRegisterPasskey = () => {
    const label = deviceName.trim() || "My Device Biometric"
    registerPasskey.mutate(
      { deviceName: label },
      {
        onSuccess: () => {
          toast.success("Biometric device registered")
          setDeviceName("")
        },
        onError: (err) => toastApiError(err, "Failed to register biometric passkey"),
      },
    )
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldCheck className="size-4 text-emerald-600" />
          Biometric Devices (Fingerprint / Face ID)
        </CardTitle>
        <CardDescription>
          Enroll this device&apos;s Touch ID, Face ID, Windows Hello, or
          Fingerprint passkey for biometric attendance verification.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            placeholder="Device name (e.g. iPhone Face ID)"
            value={deviceName}
            onChange={(e) => setDeviceName(e.target.value)}
            className="flex-1"
          />
          <Button
            type="button"
            className="w-full sm:w-auto"
            disabled={registerPasskey.isPending}
            onClick={handleRegisterPasskey}
          >
            <Fingerprint className="mr-1.5 size-4" />
            {registerPasskey.isPending ? "Enrolling…" : "Enroll Device"}
          </Button>
        </div>

        <div className="space-y-2">
          {isLoading ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              Loading registered devices…
            </p>
          ) : passkeys.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#E2EBEE] p-4 text-center text-xs text-muted-foreground">
              No biometric devices enrolled yet.
            </p>
          ) : (
            passkeys.map((pk) => (
              <div
                key={pk.id}
                className="flex items-center justify-between rounded-xl border border-[#E2EBEE] bg-[#F7FAFB] px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {pk.deviceName}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Added {new Date(pk.createdAt).toLocaleDateString()}
                    {pk.lastUsedAt
                      ? ` · Last used ${new Date(pk.lastUsedAt).toLocaleDateString()}`
                      : ""}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={deletePasskey.isPending}
                  onClick={() =>
                    deletePasskey.mutate(pk.id, {
                      onSuccess: () => toast.success("Passkey removed"),
                      onError: (err) => toastApiError(err),
                    })
                  }
                >
                  <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
                </Button>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  )
}
