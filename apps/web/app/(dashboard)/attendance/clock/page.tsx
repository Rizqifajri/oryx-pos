import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { AttendancePage } from "@/features/attendance/pages/attendance-page"

export default function AttendanceClockPage() {
  return (
    <RequirePermission permissions={[PERMISSIONS.ATTENDANCE_CLOCK]}>
      <AttendancePage initialSection="clock" />
    </RequirePermission>
  )
}
