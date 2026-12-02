# Oryx POS — Dashboard Design System

> Visual direction: **Soft Mist & Pill-Driven Operational Workspace**. Inspired by modern high-clarity SaaS workspaces with an ice-mist canvas, crisp pure-white rounded cards, deep obsidian active pills, and soft pastel KPI blocks (Lime, Mint Teal, Soft Coral) harmonized with Oryx's signature lime identity.

---

## 1. Color Palette

### 1.1 Surfaces & Neutrals
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--ds-canvas` | `#EFF5F7` | Main app shell background, sidebar background, right-rail backdrop |
| `--ds-surface` | `#FFFFFF` | Primary cards, top search pill, action pills, modals, floating profile dock |
| `--ds-surface-muted` | `#F5F8FA` | Subtle nested containers, table headers, hover states, skeleton fills |
| `--ds-border` | `#E2EBEE` | Hairline card borders, dividers, input borders |
| `--ds-ink` | `#0F171A` | Primary headings, KPI numbers, active sidebar pill background |
| `--ds-ink-secondary` | `#334155` | Body copy, table cell primary text |
| `--ds-muted` | `#64748B` | Captions, timestamps, helper text, inactive labels |
| `--ds-subtle` | `#94A3B8` | Placeholders, disabled icons, keyboard shortcut hints (`⌘K`) |

### 1.2 Brand & Pastel KPI Palette
| Token | Surface Hex | Ink / Text Hex | Accent Bar Hex | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Oryx Lime** | `#DCF29B` | `#2B4208` | `#C7E86B` | Primary positive KPI card (e.g., Today's Revenue / Completed Orders) |
| **Mint Teal** | `#9CD8CB` | `#0F3D36` | `#7DC8B8` | Secondary metric KPI card (e.g., Active Tables / Guests Seated) |
| **Soft Coral** | `#F3AEAE` | `#5C1919` | `#E89292` | Attention / alert KPI card (e.g., Pending Orders / Kitchen Queue) |

### 1.3 Semantic Status Pills
| Status | Background | Text | Usage |
| :--- | :--- | :--- | :--- |
| **Success / Paid / Active** | `#DCFCE7` | `#166534` | Paid bills, completed orders, active staff |
| **Warning / Pending / New** | `#FEF3C7` | `#92400E` | New orders, invited staff, waiting cashier |
| **Info / Processing** | `#E0F2FE` | `#075985` | Kitchen processing, online payment pending |
| **Danger / Canceled** | `#FEE2E2` | `#991B1B` | Canceled orders, destructive actions |

> **Scope Note:** The guest QR storefront (`/order/[tenantSlug]/[tableToken]`) retains its dedicated `.public-menu` warm café palette (`#F6F4EF` / `#141414`) defined in [apps/web/app/globals.css](file:///c:/Projects/oryx/oryx-pos/apps/web/app/globals.css).

---

## 2. Typography

| Role | Font Family | Weights | Size & Line Height | Tracking |
| :--- | :--- | :--- | :--- | :--- |
| **Page Title (`H1`)** | `Plus Jakarta Sans` | `700`–`800` | `28px–32px` / `1.2` | `-0.03em` |
| **Section Title (`H2`)** | `Plus Jakarta Sans` | `700` | `18px–20px` / `1.3` | `-0.02em` |
| **Card / Widget Title (`H3`)** | `Plus Jakarta Sans` | `600`–`700` | `15px–16px` / `1.4` | `-0.01em` |
| **KPI Hero Number** | `Plus Jakarta Sans` | `700` | `24px–30px` / `1.1` | `-0.02em` + `tabular-nums` |
| **Body / Table Text** | `Plus Jakarta Sans` | `400`–`500` | `14px` / `1.5` | `0` |
| **Caption / Timestamp** | `Plus Jakarta Sans` | `500` | `12px` / `1.4` | `0` |
| **Code / IDs / Shortcuts** | `Geist Mono` | `500` | `12px` / `1.4` | `0` |

- Always apply `font-variant-numeric: tabular-nums` (`tabular-nums`) to currency amounts, counts, order references, and timestamps.

---

## 3. Shape, Radii & Materials

| Element | Border Radius | Surface & Shadow |
| :--- | :--- | :--- |
| **Outer Section Cards** | `24px` (`rounded-3xl`) | `#FFFFFF`, `1px solid #E2EBEE`, `0 2px 12px rgb(15 23 42 / 0.03)` |
| **Pastel KPI Cards & Feed Items** | `16px` (`rounded-2xl`) | Pastel fill or `#F8FAFC`, no heavy shadow |
| **Floating Profile Dock (Sidebar)** | `20px` (`rounded-2xl`) | `#FFFFFF`, `1px solid #E2EBEE`, `0 8px 24px rgb(15 23 42 / 0.06)` |
| **Buttons, Search Bar, Badges, Nav Pills** | `9999px` (`rounded-full`) | Pill geometry across all interactive controls |
| **Circular Icon Buttons** | `9999px` (`rounded-full`) | `32px–36px` (`size-8` / `size-9`), `#F5F8FA` or `#FFFFFF` |

---

## 4. Layout & Spatial Architecture

### 4.1 Three-Zone Shell (`/dashboard` and Dashboard Layout)
1. **Left Navigation Rail (`240px`, collapsible to `72px`):**
   - Top: Oryx POS brand mark + collapse toggle.
   - Groups: Collapsible/clean sections (*Overview*, *Operations*, *Team Management*, *Administration*).
   - Item anatomy: `32px` circular icon container + label. Active item becomes a full-width `#0F171A` pill with `#FFFFFF` text.
   - Bottom: **Floating User & Quick-Tools Card** with quick-action icon row (e.g. POS Cashier, Kitchen TV, Orders badge, Logout) above user avatar, name, and email.
2. **Top Header Bar (`64px` height, transparent over `#EFF5F7` canvas):**
   - Left/Center: Pill search bar (`max-w-md`, white surface, `⌘K` hint).
   - Right: Pill controls — Branch Switcher, Store QR Ordering status pill, quick staff/online indicator.
3. **Main Workspace Canvas:**
   - **Standard CRUD Pages** (`/menu`, `/order`, `/tables`, `/users`, `/payments`, `/feedbacks`, etc.): Single fluid column (`max-w-7xl`, `p-6`, `gap-6`) using `24px`-rounded white cards for filters and tables.
   - **Overview Dashboard (`/dashboard`):** Two-column asymmetric grid on `xl:` screens:
     - **Primary Column (`flex-1`):** Outlet/Owner Summary Hero Card (with 3-color bottom progress/accent bars) → *My Summary* (3 pastel KPI cards: Lime, Mint, Coral) → *Recent Orders / Top Menu* visual card grid.
     - **Right Live Feed Rail (`340px`–`360px`):** `Now active` header + vertical timeline *Live Feed* card showing real-time orders, service requests, and customer feedbacks with timestamps and status pills.

---

## 5. Iconography & Motion
- **Icons:** `lucide-react` (`1.75px` stroke width, `16px–18px` inside `32px` circular containers).
- **Transitions:** Subtle `150ms–200ms ease-out` hover elevation and pill color transitions; respect `prefers-reduced-motion`.
