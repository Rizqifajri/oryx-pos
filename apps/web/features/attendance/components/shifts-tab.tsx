"use client"

import { useState } from "react"
import { CalendarClock, Plus, Trash2, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { toastApiError } from "@/lib/api-error"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useUsers } from "@/features/user/hooks/use-users"
import {
  useAssignShift,
  useAttendanceShifts,
  useCreateShift,
  useDeleteShift,
} from "../hooks/use-attendance"

interface ShiftsTabProps {
  canManage: boolean
}

export function ShiftsTab({ canManage }: ShiftsTabProps) {
  const { data, isLoading } = useAttendanceShifts()
  const { data: users = [] } = useUsers()
  const createShift = useCreateShift()
  const assignShift = useAssignShift()
  const deleteShift = useDeleteShift()

  const [name, setName] = useState("")
  const [startTime, setStartTime] = useState("08:00")
  const [endTime, setEndTime] = useState("16:00")
  const [graceMinutes, setGraceMinutes] = useState("15")
  const [breakMinutes, setBreakMinutes] = useState("60")

  const [selectedUserId, setSelectedUserId] = useState("")
  const [selectedShiftId, setSelectedShiftId] = useState("")

  const shifts = data?.shifts ?? []
  const assignments = data?.assignments ?? []

  const handleCreateShift = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    createShift.mutate(
      {
        name: name.trim(),
        startTime,
        endTime,
        graceMinutes: Number(graceMinutes) || 15,
        breakMinutes: Number(breakMinutes) || 60,
      },
      {
        onSuccess: () => {
          toast.success("Shift created")
          setName("")
        },
        onError: (err) => toastApiError(err),
      },
    )
  }

  const handleAssign = () => {
    if (!selectedUserId || !selectedShiftId) {
      toast.error("Select both a staff member and a shift")
      return
    }
    assignShift.mutate(
      { userId: selectedUserId, shiftId: selectedShiftId },
      {
        onSuccess: () => toast.success("Shift assigned"),
        onError: (err) => toastApiError(err),
      },
    )
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Card className="lg:col-span-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarClock className="size-4" />
            Shift Templates
          </CardTitle>
          <CardDescription>
            Define working hours, late grace threshold, and expected break duration.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {canManage && (
            <form onSubmit={handleCreateShift} className="grid gap-2.5 sm:grid-cols-2">
              <Input
                placeholder="Shift name (e.g. Morning)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="sm:col-span-2"
              />
              <Input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                aria-label="Start time"
              />
              <Input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                aria-label="End time"
              />
              <Input
                type="number"
                min={0}
                placeholder="Grace mins"
                value={graceMinutes}
                onChange={(e) => setGraceMinutes(e.target.value)}
              />
              <Input
                type="number"
                min={0}
                placeholder="Break mins"
                value={breakMinutes}
                onChange={(e) => setBreakMinutes(e.target.value)}
              />
              <Button
                type="submit"
                className="sm:col-span-2"
                disabled={createShift.isPending}
              >
                <Plus className="mr-1.5 size-4" />
                Add Shift
              </Button>
            </form>
          )}

          {isLoading ? (
            <p className="text-xs text-muted-foreground">Loading shifts…</p>
          ) : shifts.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#E2EBEE] p-4 text-center text-xs text-muted-foreground">
              No shifts configured yet.
            </p>
          ) : (
            <div className="space-y-2">
              {shifts.map((shift) => (
                <div
                  key={shift.id}
                  className="flex items-center justify-between rounded-xl border border-[#E2EBEE] bg-[#F7FAFB] px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-sm font-medium">{shift.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {shift.startTime} – {shift.endTime} · {shift.graceMinutes}m grace ·{" "}
                      {shift.breakMinutes}m break
                    </p>
                  </div>
                  {canManage && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        deleteShift.mutate(shift.id, {
                          onSuccess: () => toast.success("Shift archived"),
                          onError: (err) => toastApiError(err),
                        })
                      }
                    >
                      <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserPlus className="size-4" />
            Staff Shift Assignments
          </CardTitle>
          <CardDescription>
            Assign shifts so late arrivals and overtime are calculated automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {canManage && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder="Select staff" />
                </SelectTrigger>
                <SelectContent>
                  {users.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={selectedShiftId} onValueChange={setSelectedShiftId}>
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder="Select shift" />
                </SelectTrigger>
                <SelectContent>
                  {shifts.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} ({s.startTime}–{s.endTime})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button
                type="button"
                disabled={assignShift.isPending}
                onClick={handleAssign}
              >
                Assign
              </Button>
            </div>
          )}

          <div className="space-y-2">
            {assignments.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#E2EBEE] p-4 text-center text-xs text-muted-foreground">
                No shift assignments yet.
              </p>
            ) : (
              assignments.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-xl border border-[#E2EBEE] bg-[#F7FAFB] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="text-sm font-medium">{a.userName}</p>
                    <p className="text-muted-foreground">{a.userEmail}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">{a.shiftName}</p>
                    <p className="text-muted-foreground">
                      {a.startTime} – {a.endTime}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
