import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { AttendancePage } from "@/features/attendance/pages/attendance-page"

export default function AttendanceDevicesPage() {
  return (
    <RequirePermission
      permissions={[PERMISSIONS.ATTENDANCE_CLOCK, PERMISSIONS.ATTENDANCE_MANAGE]}
      requireAll={false}
    >
      <AttendancePage initialSection="devices" />
    </RequirePermission>
  )
}
