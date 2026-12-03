import { Inter, Playfair_Display, Plus_Jakarta_Sans, Poppins } from "next/font/google"

// Only the default font is preloaded; the browser fetches the others only
// when a tenant's theme actually uses them.
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] })
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], preload: false })
const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], preload: false })
const playfair = Playfair_Display({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], preload: false })

/** `--font-pm-<id>` for every theme font; `--font-pm` picks one (see theme.ts). */
export const MENU_FONT_VARS: Record<string, string> = {
  "--font-pm-jakarta": jakarta.style.fontFamily,
  "--font-pm-inter": inter.style.fontFamily,
  "--font-pm-poppins": poppins.style.fontFamily,
  "--font-pm-playfair": playfair.style.fontFamily,
}
