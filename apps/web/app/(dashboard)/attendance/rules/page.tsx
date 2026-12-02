import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { AttendancePage } from "@/features/attendance/pages/attendance-page"

export default function AttendanceRulesPage() {
  return (
    <RequirePermission permissions={[PERMISSIONS.ATTENDANCE_MANAGE]}>
      <AttendancePage initialSection="rules" />
    </RequirePermission>
  )
}
