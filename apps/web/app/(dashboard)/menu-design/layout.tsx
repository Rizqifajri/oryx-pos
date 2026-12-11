import { RequireFeature } from "@/components/guards"

// Locked unless the tenant's subscription includes this feature.
export default function Layout({ children }: { children: React.ReactNode }) {
  return <RequireFeature feature="menu_design">{children}</RequireFeature>
}
