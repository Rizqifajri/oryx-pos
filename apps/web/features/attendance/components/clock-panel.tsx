"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowLeft,
  Coffee,
  Fingerprint,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
  ShieldAlert,
} from "lucide-react"
import { toast } from "sonner"
import { toastApiError } from "@/lib/api-error"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useMe } from "@/features/auth/hooks/use-me"
import {
  useAttendancePasskeys,
  useAttendanceSettings,
  useAttendanceShifts,
  useBreakEnd,
  useBreakStart,
  useClockIn,
  useClockOut,
  type AttendanceSession,
} from "../hooks/use-attendance"
import {
  checkGpsQuality,
  haversineMeters,
  readCurrentGps,
  type GpsReading,
} from "../lib/geo"
import { SelfieCamera } from "./selfie-camera"
import { SelfiePrepGuide } from "./selfie-prep-guide"

interface ClockPanelProps {
  activeSession: AttendanceSession | null
  sessions: AttendanceSession[]
}

function formatDuration(minutes: number): string {
  if (minutes <= 0) return "0m"
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}m`
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

function getWeekStartIso(): string {
  const now = new Date()
  const day = now.getDay()
  const diff = day === 0 ? -6 : 1 - day
  const monday = new Date(now)
  monday.setDate(now.getDate() + diff)
  return monday.toISOString().slice(0, 10)
}

export function ClockPanel({ activeSession, sessions }: ClockPanelProps) {
  const [now, setNow] = useState(() => new Date())
  const [selectedShiftId, setSelectedShiftId] = useState<string>("none")
  const [modalAction, setModalAction] = useState<"in" | "out" | null>(null)
  const [modalStep, setModalStep] = useState<"prep" | "camera">("prep")
  const [selfieBlob, setSelfieBlob] = useState<Blob | null>(null)
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null)
  const [gps, setGps] = useState<GpsReading | null>(null)
  const [gpsError, setGpsError] = useState<string | null>(null)
  const [gpsLoading, setGpsLoading] = useState(false)

  const { data: me } = useMe()
  const { data: settings } = useAttendanceSettings()
  const { data: shiftsData } = useAttendanceShifts()
  const { data: passkeysData } = useAttendancePasskeys()

  const shifts = shiftsData?.shifts ?? []
  const passkeys = passkeysData?.passkeys ?? []

  const clockIn = useClockIn()
  const clockOut = useClockOut()
  const breakStart = useBreakStart()
  const breakEnd = useBreakEnd()

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const refreshGps = async () => {
    setGpsLoading(true)
    setGpsError(null)
    try {
      const reading = await readCurrentGps()
      setGps(reading)
    } catch (err) {
      setGpsError(err instanceof Error ? err.message : "GPS unavailable")
    } finally {
      setGpsLoading(false)
    }
  }

  useEffect(() => {
    void refreshGps()
  }, [])

  const myRecords = useMemo(() => {
    if (!me?.id) return sessions
    return sessions.filter((s) => s.userId === me.id)
  }, [sessions, me?.id])

  const weeklyStats = useMemo(() => {
    const weekStart = getWeekStartIso()
    const thisWeek = myRecords.filter((s) => s.workDate >= weekStart)
    const workedMinutes = thisWeek.reduce((acc, s) => acc + s.workMinutes, 0)
    const uniqueDays = new Set(thisWeek.map((s) => s.workDate)).size
    const lateCount = thisWeek.filter((s) => s.lateMinutes > 0).length
    const overtimeMinutes = thisWeek.reduce(
      (acc, s) => acc + s.overtimeMinutes,
      0,
    )
    return { workedMinutes, uniqueDays, lateCount, overtimeMinutes }
  }, [myRecords])

  const distanceMeters =
    gps &&
    settings?.geofenceLat !== null &&
    settings?.geofenceLat !== undefined &&
    settings?.geofenceLng !== null &&
    settings?.geofenceLng !== undefined
      ? haversineMeters(
          gps.lat,
          gps.lng,
          settings.geofenceLat,
          settings.geofenceLng,
        )
      : null

  const gpsQuality = gps
    ? checkGpsQuality(gps, settings?.maxGpsAccuracyMeters ?? 150)
    : null

  const outsideRadius =
    distanceMeters !== null &&
    settings?.requireLocation &&
    distanceMeters > (settings?.geofenceRadiusMeters ?? 100)

  const clearSelfie = () => {
    if (selfiePreview) URL.revokeObjectURL(selfiePreview)
    setSelfieBlob(null)
    setSelfiePreview(null)
  }

  const openActionModal = (action: "in" | "out") => {
    if (settings?.requireLocation && !gps) {
      toast.error("GPS location is required. Click Refresh GPS first.")
      return
    }
    if (gps && gpsQuality && !gpsQuality.ok && settings?.requireLocation) {
      toast.error(gpsQuality.reason || "Invalid GPS reading")
      return
    }

    if (settings?.requireSelfie !== false) {
      clearSelfie()
      setModalStep("prep")
      setModalAction(action)
      return
    }

    submitAction(action, !!settings?.requireBiometric)
  }

  const submitAction = (action: "in" | "out", useBiometric: boolean) => {
    if (settings?.requireSelfie !== false && !selfieBlob) {
      toast.error("Please capture a selfie first.")
      return
    }

    if (action === "in") {
      clockIn.mutate(
        {
          shiftId: selectedShiftId === "none" ? null : selectedShiftId,
          selfieBlob,
          useBiometric,
          lat: gps?.lat,
          lng: gps?.lng,
          accuracyMeters: gps?.accuracyMeters,
        },
        {
          onSuccess: () => {
            toast.success("Clocked in successfully")
            clearSelfie()
            setModalAction(null)
          },
          onError: (err) => toastApiError(err, "Clock in failed"),
        },
      )
      return
    }

    clockOut.mutate(
      {
        selfieBlob,
        useBiometric,
        lat: gps?.lat,
        lng: gps?.lng,
        accuracyMeters: gps?.accuracyMeters,
      },
      {
        onSuccess: () => {
          toast.success("Clocked out successfully")
          clearSelfie()
          setModalAction(null)
        },
        onError: (err) => toastApiError(err, "Clock out failed"),
      },
    )
  }

  const isBusy =
    clockIn.isPending ||
    clockOut.isPending ||
    breakStart.isPending ||
    breakEnd.isPending

  return (
    <>
      <div className="space-y-4 sm:space-y-6">
        {/* Top Pastel KPI Strip: This week */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <div className="rounded-2xl bg-[#D9F17D]/60 p-4">
            <p className="text-xs font-medium text-[#1E2428]">Worked this week</p>
            <p className="mt-1.5 text-xl font-bold text-[#0F171A]">
              {formatDuration(weeklyStats.workedMinutes)}
            </p>
          </div>
          <div className="rounded-2xl bg-[#9CDAD0]/55 p-4">
            <p className="text-xs font-medium text-[#1E2428]">Days present</p>
            <p className="mt-1.5 text-xl font-bold text-[#0F171A]">
              {weeklyStats.uniqueDays}
            </p>
          </div>
          <div className="rounded-2xl bg-[#F4B4B4]/55 p-4">
            <p className="text-xs font-medium text-[#1E2428]">Late arrivals</p>
            <p className="mt-1.5 text-xl font-bold text-[#0F171A]">
              {weeklyStats.lateCount > 0 ? weeklyStats.lateCount : "None"}
            </p>
          </div>
          <div className="rounded-2xl bg-[#E2EBEE]/80 p-4">
            <p className="text-xs font-medium text-[#1E2428]">Overtime</p>
            <p className="mt-1.5 text-xl font-bold text-[#0F171A]">
              {weeklyStats.overtimeMinutes > 0
                ? formatDuration(weeklyStats.overtimeMinutes)
                : "None"}
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:gap-6 xl:grid-cols-12">
          {/* Left Column: Clock Card */}
          <div className="min-w-0 xl:col-span-5">
            <Card>
              <CardContent className="space-y-5 pt-6">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <span
                      className={`size-2 rounded-full ${
                        activeSession ? "bg-emerald-500" : "bg-slate-400"
                      }`}
                    />
                    {activeSession
                      ? activeSession.status === "ON_BREAK"
                        ? "On break"
                        : "Clocked in"
                      : "Not clocked in"}
                  </div>
                  <p className="text-4xl font-bold tracking-tight text-[#0F171A]">
                    {now.toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {now.toLocaleDateString(undefined, {
                      weekday: "long",
                      month: "short",
                      day: "numeric",
                    })}
                    {" · "}
                    {settings?.requireSelfie !== false
                      ? "Selfie required on clock in/out"
                      : "Ready to record attendance"}
                  </p>
                </div>

                {/* GPS Radius Pill */}
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E2EBEE] bg-[#F7FAFB] px-3 py-2 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    {outsideRadius || (gpsQuality && !gpsQuality.ok) ? (
                      <ShieldAlert className="size-3.5 shrink-0 text-destructive" />
                    ) : (
                      <MapPin className="size-3.5 shrink-0 text-emerald-600" />
                    )}
                    <span className="truncate">
                      {gps
                        ? distanceMeters !== null
                          ? `${distanceMeters}m / ${settings?.geofenceRadiusMeters ?? 100}m radius`
                          : `GPS ±${Math.round(gps.accuracyMeters)}m`
                        : gpsError ?? "Locating…"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void refreshGps()}
                    disabled={gpsLoading}
                    className="shrink-0 cursor-pointer text-[11px] font-medium text-foreground underline-offset-4 hover:underline"
                  >
                    <RefreshCw
                      className={`inline size-3 ${gpsLoading ? "animate-spin" : ""}`}
                    />
                  </button>
                </div>

                {!activeSession && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-foreground">Shift</p>
                    <Select
                      value={selectedShiftId}
                      onValueChange={setSelectedShiftId}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="No shift" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No shift</SelectItem>
                        {shifts.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name} ({s.startTime}–{s.endTime})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="space-y-2">
                  {!activeSession ? (
                    <Button
                      type="button"
                      className="h-11 w-full rounded-full text-sm font-semibold"
                      disabled={isBusy || outsideRadius}
                      onClick={() => openActionModal("in")}
                    >
                      <LogIn className="mr-1.5 size-4" />
                      Clock in
                    </Button>
                  ) : (
                    <>
                      {settings?.allowBreak &&
                        activeSession.status !== "ON_BREAK" && (
                          <Button
                            type="button"
                            variant="outline"
                            className="h-11 w-full rounded-full text-sm font-semibold"
                            disabled={isBusy}
                            onClick={() =>
                              breakStart.mutate(undefined, {
                                onSuccess: () => toast.success("Break started"),
                                onError: (err) => toastApiError(err),
                              })
                            }
                          >
                            <Coffee className="mr-1.5 size-4" />
                            Start break
                          </Button>
                        )}
                      {activeSession.status === "ON_BREAK" && (
                        <Button
                          type="button"
                          variant="outline"
                          className="h-11 w-full rounded-full text-sm font-semibold"
                          disabled={isBusy}
                          onClick={() =>
                            breakEnd.mutate(undefined, {
                              onSuccess: () => toast.success("Break ended"),
                              onError: (err) => toastApiError(err),
                            })
                          }
                        >
                          <Coffee className="mr-1.5 size-4" />
                          End break
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="destructive"
                        className="h-11 w-full rounded-full text-sm font-semibold"
                        disabled={isBusy || outsideRadius}
                        onClick={() => openActionModal("out")}
                      >
                        <LogOut className="mr-1.5 size-4" />
                        Clock out
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Biometric Passkey Banner + Your Records */}
          <div className="min-w-0 space-y-4 xl:col-span-7">
            <Card>
              <CardContent className="flex items-center justify-between gap-3 pt-5">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                    <Fingerprint className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F171A]">
                      Biometric passkey
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {passkeys.length > 0
                        ? `Set up on ${passkeys[0]!.deviceName}`
                        : "Not set up yet"}
                    </p>
                  </div>
                </div>
                <Link
                  href="/attendance/devices"
                  className="shrink-0 rounded-full border border-[#E2EBEE] px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-[#F7FAFB]"
                >
                  Manage
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Your records</CardTitle>
              </CardHeader>
              <CardContent>
                {myRecords.length === 0 ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    No attendance records yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E2EBEE]">
                    {myRecords.slice(0, 12).map((rec) => (
                      <div
                        key={rec.id}
                        className="flex items-center justify-between gap-4 py-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-sm font-medium text-[#0F171A]">
                            {rec.workDate}
                            {rec.shiftName ? ` · ${rec.shiftName}` : ""}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(rec.clockInAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}{" "}
                            –{" "}
                            {rec.clockOutAt
                              ? new Date(rec.clockOutAt).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : "Active"}
                            {rec.lateMinutes > 0
                              ? ` · ${rec.lateMinutes}m late`
                              : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              rec.status === "LATE"
                                ? "bg-[#F4B4B4]/70 text-[#7F1D1D]"
                                : rec.status === "COMPLETED"
                                  ? "bg-[#EEF4F6] text-[#475569]"
                                  : "bg-[#9CDAD0]/60 text-[#0F171A]"
                            }`}
                          >
                            {rec.status.replace("_", " ")}
                          </span>
                          <span className="min-w-12 text-right text-sm font-semibold text-[#0F171A]">
                            {formatDuration(rec.workMinutes)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Selfie & Biometric Verification Dialog */}
      <Dialog
        open={modalAction !== null}
        onOpenChange={(open) => {
          if (!open) {
            clearSelfie()
            setModalAction(null)
          }
        }}
      >
        <DialogContent className="top-0 left-0 flex h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-4 rounded-none border-0 bg-white p-5 sm:top-[50%] sm:left-[50%] sm:h-auto sm:w-full sm:max-w-sm sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border">
          <DialogHeader className="relative flex shrink-0 flex-row items-center justify-center">
            {modalStep === "camera" && (
              <button
                type="button"
                aria-label="Back"
                onClick={() => {
                  clearSelfie()
                  setModalStep("prep")
                }}
                className="absolute left-0 flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-[#F4F8F9] hover:text-foreground"
              >
                <ArrowLeft className="size-4" />
              </button>
            )}
            <DialogTitle className="text-center text-base">
              {modalAction === "in" ? "Clock in" : "Clock out"}
            </DialogTitle>
          </DialogHeader>

          {modalStep === "prep" ? (
            <div className="flex flex-1 flex-col justify-center">
              <SelfiePrepGuide
                hasGps={!!gps}
                onReady={() => setModalStep("camera")}
              />
            </div>
          ) : (
            <div className="flex flex-1 flex-col justify-center gap-4">
              {selfiePreview && (
                <p className="text-center text-lg font-bold tracking-tight text-[#0F171A]">
                  Review your selfie
                </p>
              )}

              <SelfieCamera
                autoStart
                capturedPreview={selfiePreview}
                onCapture={(blob, previewUrl) => {
                  setSelfieBlob(blob)
                  setSelfiePreview(previewUrl)
                }}
                disabled={isBusy}
              />

              {selfiePreview && (
                <>
                  <div className="flex flex-col items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2EBEE] bg-[#F7FAFB] px-3 py-1 text-xs font-medium text-[#0F171A]">
                      <MapPin className="size-3.5 text-emerald-600" />
                      {gps
                        ? distanceMeters !== null
                          ? `Inside radius · ${distanceMeters}m (±${Math.round(gps.accuracyMeters)}m)`
                          : `Location verified · ±${Math.round(gps.accuracyMeters)}m`
                        : "Location not attached"}
                    </span>

                    {passkeys.length > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2EBEE] bg-[#F7FAFB] px-3 py-1 text-xs font-medium text-[#0F171A]">
                        <Fingerprint className="size-3.5 text-emerald-600" />
                        {settings?.requireBiometric
                          ? "Fingerprint / Face ID verification next"
                          : "Biometric passkey available"}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11 rounded-full px-5 text-sm font-semibold"
                      disabled={isBusy}
                      onClick={clearSelfie}
                    >
                      Retake
                    </Button>

                    {!settings?.requireBiometric ? (
                      <Button
                        type="button"
                        className="h-11 flex-1 rounded-full text-sm font-semibold"
                        disabled={isBusy}
                        onClick={() =>
                          modalAction && submitAction(modalAction, false)
                        }
                      >
                        {isBusy
                          ? "Submitting…"
                          : modalAction === "in"
                            ? "Clock in"
                            : "Clock out"}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        className="h-11 flex-1 rounded-full text-sm font-semibold"
                        disabled={isBusy}
                        onClick={() =>
                          modalAction && submitAction(modalAction, true)
                        }
                      >
                        <Fingerprint className="mr-1.5 size-4" />
                        {isBusy
                          ? "Verifying…"
                          : modalAction === "in"
                            ? "Verify & Clock in"
                            : "Verify & Clock out"}
                      </Button>
                    )}
                  </div>

                  {!settings?.requireBiometric && passkeys.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="w-full rounded-full text-xs text-muted-foreground"
                      disabled={isBusy}
                      onClick={() =>
                        modalAction && submitAction(modalAction, true)
                      }
                    >
                      <Fingerprint className="mr-1.5 size-3.5" />
                      Also verify with Fingerprint / Face ID
                    </Button>
                  )}
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
