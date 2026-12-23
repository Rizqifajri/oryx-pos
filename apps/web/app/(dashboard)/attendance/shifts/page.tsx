import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { AttendancePage } from "@/features/attendance/pages/attendance-page"

export default function AttendanceShiftsPage() {
  return (
    <RequirePermission
      permissions={[PERMISSIONS.SHIFT_LIST, PERMISSIONS.ATTENDANCE_CLOCK]}
      requireAll={false}
    >
      <AttendancePage initialSection="shifts" />
    </RequirePermission>
  )
}
