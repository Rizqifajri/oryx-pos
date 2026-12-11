"use client"

import { useState } from "react"
import { AlertTriangle, Clock, MapPin, Pencil, Users } from "lucide-react"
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
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  useAdjustSession,
  useAttendanceSessions,
  type AttendanceSession,
} from "../hooks/use-attendance"

interface RecordsTabProps {
  canManage: boolean
}

export function RecordsTab({ canManage }: RecordsTabProps) {
  const [statusFilter, setStatusFilter] = useState("ALL")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [editing, setEditing] = useState<AttendanceSession | null>(null)
  const [editStatus, setEditStatus] =
    useState<AttendanceSession["status"]>("COMPLETED")
  const [editNotes, setEditNotes] = useState("")

  const { data, isLoading } = useAttendanceSessions({
    status: statusFilter,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  })
  const adjustSession = useAdjustSession()
  const sessions = data?.sessions ?? []

  const totalPresent = sessions.length
  const totalLate = sessions.filter((s) => s.lateMinutes > 0).length
  const totalSuspicious = sessions.filter((s) => s.isSuspiciousGps).length
  const totalWorkHours = Math.round(
    sessions.reduce((acc, s) => acc + s.workMinutes, 0) / 60,
  )

  return (
    <div className="space-y-6">
      {/* Pastel KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-[#D9F17D]/60 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#1E2428]">
            <span>Total Sessions</span>
            <Users className="size-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F171A]">
            {totalPresent}
          </p>
        </div>
        <div className="rounded-2xl bg-[#9CDAD0]/55 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#1E2428]">
            <span>Total Work Hours</span>
            <Clock className="size-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F171A]">
            {totalWorkHours}h
          </p>
        </div>
        <div className="rounded-2xl bg-[#F4B4B4]/55 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#1E2428]">
            <span>Late Arrivals</span>
            <Clock className="size-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F171A]">{totalLate}</p>
        </div>
        <div className="rounded-2xl bg-[#FDE68A]/60 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#1E2428]">
            <span>GPS Flags</span>
            <AlertTriangle className="size-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#0F171A]">
            {totalSuspicious}
          </p>
        </div>
      </div>

      {/* Filters & Table */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">Attendance Records</CardTitle>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full sm:w-36"
              aria-label="From date"
            />
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full sm:w-36"
              aria-label="To date"
            />
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="col-span-2 w-full sm:w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="CLOCKED_IN">Clocked In</SelectItem>
                <SelectItem value="ON_BREAK">On Break</SelectItem>
                <SelectItem value="LATE">Late</SelectItem>
                <SelectItem value="COMPLETED">Completed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Loading records…
            </p>
          ) : sessions.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No attendance records found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2EBEE] text-xs text-muted-foreground">
                    <th className="py-2.5 pr-4 font-medium">Staff</th>
                    <th className="py-2.5 pr-4 font-medium">Date &amp; Shift</th>
                    <th className="py-2.5 pr-4 font-medium">Clock In / Out</th>
                    <th className="py-2.5 pr-4 font-medium">Selfies</th>
                    <th className="py-2.5 pr-4 font-medium">GPS &amp; Radius</th>
                    <th className="py-2.5 pr-4 font-medium">Work / Break</th>
                    <th className="py-2.5 pr-4 font-medium">Status</th>
                    {canManage && <th className="py-2.5 text-right font-medium">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2EBEE]">
                  {sessions.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 pr-4">
                        <p className="font-medium">{s.userName ?? "Staff"}</p>
                        <p className="text-xs text-muted-foreground">
                          {s.clockInMethod.replace("_", " + ")}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        <p className="font-medium">{s.workDate}</p>
                        <p className="text-muted-foreground">
                          {s.shiftName ?? "Unassigned shift"}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        <p>
                          In:{" "}
                          {new Date(s.clockInAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                        <p className="text-muted-foreground">
                          Out:{" "}
                          {s.clockOutAt
                            ? new Date(s.clockOutAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "—"}
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex gap-1.5">
                          {s.clockInSelfieUrl && (
                            <button
                              type="button"
                              onClick={() => setPreviewUrl(s.clockInSelfieUrl)}
                              className="overflow-hidden rounded-lg border border-[#E2EBEE]"
                              title="Clock-in selfie"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={s.clockInSelfieUrl}
                                alt="In"
                                className="size-9 object-cover"
                              />
                            </button>
                          )}
                          {s.clockOutSelfieUrl && (
                            <button
                              type="button"
                              onClick={() => setPreviewUrl(s.clockOutSelfieUrl)}
                              className="overflow-hidden rounded-lg border border-[#E2EBEE]"
                              title="Clock-out selfie"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={s.clockOutSelfieUrl}
                                alt="Out"
                                className="size-9 object-cover"
                              />
                            </button>
                          )}
                          {!s.clockInSelfieUrl && !s.clockOutSelfieUrl && (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        {s.clockInDistanceMeters !== null ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3.5 text-emerald-600" />
                            {s.clockInDistanceMeters}m
                          </span>
                        ) : (
                          <span className="text-muted-foreground">No GPS</span>
                        )}
                        {s.isSuspiciousGps && (
                          <p className="mt-0.5 text-[11px] font-medium text-destructive">
                            {s.gpsFlagReason || "Suspicious GPS"}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        <p>{s.workMinutes}m work</p>
                        <p className="text-muted-foreground">
                          {s.breakMinutes}m break
                          {s.overtimeMinutes > 0 ? ` · +${s.overtimeMinutes}m OT` : ""}
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            s.status === "LATE"
                              ? "bg-[#F4B4B4]/70 text-[#7F1D1D]"
                              : s.status === "COMPLETED"
                                ? "bg-[#EEF4F6] text-[#475569]"
                                : "bg-[#9CDAD0]/60 text-[#0F171A]"
                          }`}
                        >
                          {s.status.replace("_", " ")}
                        </span>
                      </td>
                      {canManage && (
                        <td className="py-3 text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setEditing(s)
                              setEditStatus(s.status)
                              setEditNotes(s.notes ?? "")
                            }}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Selfie Preview Lightbox */}
      <Dialog open={!!previewUrl} onOpenChange={() => setPreviewUrl(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Attendance Selfie</DialogTitle>
          </DialogHeader>
          {previewUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt="Attendance selfie preview"
              className="w-full rounded-xl object-cover"
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Manager Adjust Dialog */}
      <Dialog open={!!editing} onOpenChange={() => setEditing(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Adjust Attendance Record</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Select
              value={editStatus}
              onValueChange={(v) =>
                setEditStatus(v as AttendanceSession["status"])
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CLOCKED_IN">Clocked In</SelectItem>
                <SelectItem value="ON_BREAK">On Break</SelectItem>
                <SelectItem value="LATE">Late</SelectItem>
                <SelectItem value="COMPLETED">Completed</SelectItem>
                <SelectItem value="ABSENT">Absent</SelectItem>
              </SelectContent>
            </Select>
            <Input
              placeholder="Manager notes"
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
            />
            <Button
              type="button"
              className="w-full"
              disabled={adjustSession.isPending}
              onClick={() => {
                if (!editing) return
                adjustSession.mutate(
                  { id: editing.id, status: editStatus, notes: editNotes || null },
                  {
                    onSuccess: () => {
                      toast.success("Attendance record updated")
                      setEditing(null)
                    },
                    onError: (err) => toastApiError(err),
                  },
                )
              }}
            >
              Save Changes
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
