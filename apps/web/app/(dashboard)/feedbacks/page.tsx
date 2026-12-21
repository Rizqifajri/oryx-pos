import { RequirePermission } from "@/components/guards"
import { PERMISSIONS } from "@/constants/permissions"
import { FeedbacksPage } from "@/features/feedback/pages/feedbacks-page"

export default function Page() {
  return (
    <RequirePermission permissions={PERMISSIONS.FEEDBACK_LIST}>
      <FeedbacksPage />
    </RequirePermission>
  )
}

