"use client"

import { PageHeader } from "@/components/page-header"
import { PERMISSIONS, type Permission } from "@/constants/permissions"
import { useUserPermissions } from "@/features/auth/hooks/use-permissions"
import { ClockPanel } from "../components/clock-panel"
import { DevicesTab } from "../components/devices-tab"
import { RecordsTab } from "../components/records-tab"
import { SettingsTab } from "../components/settings-tab"
import { ShiftsTab } from "../components/shifts-tab"
import { useAttendanceSessions } from "../hooks/use-attendance"

export type AttendanceSection = "clock" | "records" | "shifts" | "devices" | "rules"

const SECTION_META: Record<
  AttendanceSection,
  { title: string; description: string }
> = {
  clock: {
    title: "Clock In / Out",
    description:
      "Selfie & biometric clock-in/out with live GPS outlet radius verification.",
  },
  records: {
    title: "Attendance Records",
    description:
      "Staff attendance logs, selfie proofs, break & overtime summaries, and GPS flags.",
  },
  shifts: {
    title: "Shifts",
    description:
      "Manage shift templates and staff shift assignments for automatic late & overtime tracking.",
  },
  devices: {
    title: "Biometric Devices",
    description:
      "Enroll Fingerprint, Face ID, Touch ID, or Windows Hello passkeys for attendance.",
  },
  rules: {
    title: "Attendance Rules",
    description:
      "Configure selfie, biometric, break policy, grace period, and anti-fake GPS geofence.",
  },
}

export function AttendancePage({
  initialSection = "records",
}: {
  initialSection?: AttendanceSection
}) {
  const { permissions } = useUserPermissions()
  const hasPermission = (p: Permission) => permissions.includes(p)

  const canClock = hasPermission(PERMISSIONS.ATTENDANCE_CLOCK)
  const canListRecords = hasPermission(PERMISSIONS.ATTENDANCE_LIST)
  const canManage = hasPermission(PERMISSIONS.ATTENDANCE_MANAGE)
  const canViewShifts = hasPermission(PERMISSIONS.SHIFT_LIST) || canClock
  const canManageShifts = hasPermission(PERMISSIONS.SHIFT_MANAGE)

  const { data } = useAttendanceSessions()
  const activeSession = data?.activeSession ?? null
  const meta = SECTION_META[initialSection]

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <PageHeader title={meta.title} description={meta.description} />

      {initialSection === "clock" && canClock && (
        <ClockPanel
          activeSession={activeSession}
          sessions={data?.sessions ?? []}
        />
      )}
      {initialSection === "records" && (canClock || canListRecords) && (
        <RecordsTab canManage={canManage} />
      )}
      {initialSection === "shifts" && canViewShifts && (
        <ShiftsTab canManage={canManageShifts} />
      )}
      {initialSection === "devices" && (canClock || canManage) && (
        <DevicesTab />
      )}
      {initialSection === "rules" && canManage && <SettingsTab />}
    </div>
  )
}
