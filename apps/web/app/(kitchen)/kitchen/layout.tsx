import { RequireFeature } from "@/components/guards"

// Locked unless the tenant's subscription includes this feature.
export default function Layout({ children }: { children: React.ReactNode }) {
  return <RequireFeature feature="kitchen_display">{children}</RequireFeature>
}
