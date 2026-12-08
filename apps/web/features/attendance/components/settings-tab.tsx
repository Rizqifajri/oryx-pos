"use client"

import { useEffect, useState } from "react"
import { MapPin, Save } from "lucide-react"
import { toast } from "sonner"
import { toastApiError } from "@/lib/api-error"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  useAttendanceSettings,
  useUpdateAttendanceSettings,
} from "../hooks/use-attendance"
import { readCurrentGps } from "../lib/geo"

function ToggleSwitch({
  checked,
  onCheckedChange,
  label,
}: {
  checked: boolean
  onCheckedChange: (val: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onCheckedChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
        checked ? "bg-[#0F171A]" : "bg-[#CBD5E1]"
      }`}
    >
      <span
        className={`inline-block size-4 transform rounded-full bg-white transition-transform ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  )
}

export function SettingsTab() {
  const { data: settings, isLoading } = useAttendanceSettings()
  const updateSettings = useUpdateAttendanceSettings()

  const [requireSelfie, setRequireSelfie] = useState(true)
  const [requireBiometric, setRequireBiometric] = useState(false)
  const [allowBreak, setAllowBreak] = useState(true)
  const [requireLocation, setRequireLocation] = useState(false)
  const [geofenceLat, setGeofenceLat] = useState("")
  const [geofenceLng, setGeofenceLng] = useState("")
  const [geofenceRadiusMeters, setGeofenceRadiusMeters] = useState("100")
  const [maxGpsAccuracyMeters, setMaxGpsAccuracyMeters] = useState("150")
  const [lateGraceMinutes, setLateGraceMinutes] = useState("15")

  useEffect(() => {
    if (!settings) return
    setRequireSelfie(settings.requireSelfie)
    setRequireBiometric(settings.requireBiometric)
    setAllowBreak(settings.allowBreak)
    setRequireLocation(settings.requireLocation)
    setGeofenceLat(
      settings.geofenceLat !== null ? String(settings.geofenceLat) : "",
    )
    setGeofenceLng(
      settings.geofenceLng !== null ? String(settings.geofenceLng) : "",
    )
    setGeofenceRadiusMeters(String(settings.geofenceRadiusMeters))
    setMaxGpsAccuracyMeters(String(settings.maxGpsAccuracyMeters))
    setLateGraceMinutes(String(settings.lateGraceMinutes))
  }, [settings])

  const handleUseCurrentLocation = async () => {
    try {
      const gps = await readCurrentGps()
      setGeofenceLat(gps.lat.toFixed(6))
      setGeofenceLng(gps.lng.toFixed(6))
      toast.success("Outlet GPS coordinates captured")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to read GPS")
    }
  }

  const handleSave = () => {
    updateSettings.mutate(
      {
        requireSelfie,
        requireBiometric,
        allowBreak,
        requireLocation,
        geofenceLat: geofenceLat ? Number(geofenceLat) : null,
        geofenceLng: geofenceLng ? Number(geofenceLng) : null,
        geofenceRadiusMeters: Number(geofenceRadiusMeters) || 100,
        maxGpsAccuracyMeters: Number(maxGpsAccuracyMeters) || 150,
        lateGraceMinutes: Number(lateGraceMinutes) || 15,
      },
      {
        onSuccess: () => toast.success("Attendance settings saved"),
        onError: (err) => toastApiError(err),
      },
    )
  }

  if (isLoading) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        Loading attendance settings…
      </p>
    )
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle className="text-base">
          Attendance Policy &amp; Anti-Fake GPS Geofence
        </CardTitle>
        <CardDescription>
          Configure verification requirements and outlet radius for this branch.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-[#E2EBEE] px-4 py-3">
            <div>
              <p className="text-sm font-medium">Require Selfie Photo</p>
              <p className="text-xs text-muted-foreground">
                Staff must capture a live selfie on clock-in and clock-out.
              </p>
            </div>
            <ToggleSwitch
              checked={requireSelfie}
              onCheckedChange={setRequireSelfie}
              label="Require Selfie Photo"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#E2EBEE] px-4 py-3">
            <div>
              <p className="text-sm font-medium">
                Require Biometric (Fingerprint / Face ID)
              </p>
              <p className="text-xs text-muted-foreground">
                Enforce WebAuthn passkey verification on clock-in/out.
              </p>
            </div>
            <ToggleSwitch
              checked={requireBiometric}
              onCheckedChange={setRequireBiometric}
              label="Require Biometric"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#E2EBEE] px-4 py-3">
            <div>
              <p className="text-sm font-medium">Allow Break Tracking</p>
              <p className="text-xs text-muted-foreground">
                Show Start Break / End Break controls during active sessions.
              </p>
            </div>
            <ToggleSwitch
              checked={allowBreak}
              onCheckedChange={setAllowBreak}
              label="Allow Break Tracking"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#E2EBEE] px-4 py-3">
            <div>
              <p className="text-sm font-medium">
                Enforce GPS Radius &amp; Anti-Fake GPS
              </p>
              <p className="text-xs text-muted-foreground">
                Block clock-in/out outside the outlet radius or with low/mock accuracy.
              </p>
            </div>
            <ToggleSwitch
              checked={requireLocation}
              onCheckedChange={setRequireLocation}
              label="Enforce GPS Radius"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel>Outlet Latitude</FieldLabel>
            <Input
              placeholder="-6.200000"
              value={geofenceLat}
              onChange={(e) => setGeofenceLat(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel>Outlet Longitude</FieldLabel>
            <Input
              placeholder="106.816666"
              value={geofenceLng}
              onChange={(e) => setGeofenceLng(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel>Allowed Radius (meters)</FieldLabel>
            <Input
              type="number"
              min={10}
              value={geofenceRadiusMeters}
              onChange={(e) => setGeofenceRadiusMeters(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel>Max GPS Accuracy (meters)</FieldLabel>
            <Input
              type="number"
              min={5}
              value={maxGpsAccuracyMeters}
              onChange={(e) => setMaxGpsAccuracyMeters(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel>Default Late Grace (minutes)</FieldLabel>
            <Input
              type="number"
              min={0}
              value={lateGraceMinutes}
              onChange={(e) => setLateGraceMinutes(e.target.value)}
            />
          </Field>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => void handleUseCurrentLocation()}
          >
            <MapPin className="mr-1.5 size-4" />
            Use Current Location
          </Button>
          <Button
            type="button"
            className="w-full sm:w-auto"
            disabled={updateSettings.isPending}
            onClick={handleSave}
          >
            <Save className="mr-1.5 size-4" />
            {updateSettings.isPending ? "Saving…" : "Save Settings"}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
