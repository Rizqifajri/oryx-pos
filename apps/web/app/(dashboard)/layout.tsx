import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AppSidebar } from "@/components/side-bar"
import { DashboardHeader } from "@/components/dashboard-header"
import { DashboardTransition } from "@/components/dashboard-transition"
import { SubscriptionBanner } from "@/features/subscription/components/subscription-banner"
import { Toaster } from "@/components/ui/sonner"

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset className="min-h-svh min-w-0 overflow-x-clip bg-[#EFF5F7]">
          <DashboardHeader />
          <SubscriptionBanner />
          <DashboardTransition>{children}</DashboardTransition>
        </SidebarInset>
      </SidebarProvider>
      <Toaster position="top-right" />
    </TooltipProvider>
  )
}
