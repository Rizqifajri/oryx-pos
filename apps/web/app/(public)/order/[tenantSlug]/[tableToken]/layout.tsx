import type { Metadata, Viewport } from "next"
import { Toaster } from "sonner"
import { GuestCartProvider } from "@/features/table-order/cart-store"
import { MENU_FONT_VARS } from "@/features/table-order/fonts"
import { cssVarsToString } from "@/features/table-order/theme"
import { SessionGate } from "@/features/table-order/components/session-gate"
import { TableSessionProvider } from "@/features/table-order/session-context"

export const metadata: Metadata = {
  title: "Menu Meja",
  description: "Pesan langsung dari meja Anda",
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#F6F4EF",
  colorScheme: "light",
}

/**
 * Public, unauthenticated guest ordering for one table, reached by scanning
 * the table's QR code. The table token (not the table id) identifies the table.
 */
export default async function TableOrderLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ tenantSlug: string; tableToken: string }>
}) {
  const { tenantSlug, tableToken } = await params

  return (
    <div lang="id" className="public-menu min-h-dvh w-full bg-pm-bg text-pm-ink">
      {/* Sheets and dialogs portal to <body>, outside this wrapper, so the
          font variables are defined at the root for them. */}
      <style>{`:root{${cssVarsToString(MENU_FONT_VARS)}}`}</style>
      <TableSessionProvider tenantSlug={tenantSlug} tableToken={tableToken}>
        <GuestCartProvider tableToken={tableToken}>
          <SessionGate>{children}</SessionGate>
        </GuestCartProvider>
      </TableSessionProvider>
      <Toaster
        position="top-center"
        theme="light"
        toastOptions={{ className: "public-menu", style: { fontFamily: "var(--font-pm, var(--font-pm-jakarta))" } }}
        offset={{ top: "calc(64px + env(safe-area-inset-top))" }}
      />
    </div>
  )
}
