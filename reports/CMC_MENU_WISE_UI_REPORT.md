# CMC CRM — MASTER MENU-WISE UI REPORT
## Complete UI Inspection across Desktop, Mobile Web, Android, and Both Themes

**Project:** CMC — Complete Mobile Care (Ratlam)  
**Workspace:** `C:\CMC`  
**Execution Timestamp:** 2026-11-29

---

## 1. Master Menu UI Matrix

| Menu / Submenu | UI Desktop | UI Mobile Web | UI Android | Light Theme | Dark Theme | Spacing & Alignment | Typography | Status |
|---|---|---|---|---|---|---|---|:---:|
| **Dashboard** (`/`) | Premium grid, responsive KPI cards, repair table overview | Touch cards, horizontally scrollable action buttons | Scaled viewport, native-like scroll | High contrast, clean cards (`#FFFFFF`) | Deep contrast (`#1E222A`) | 16-24px grid gaps | Semi-bold headers, clear muted subtitles | **VERIFIED** |
| **Repair Jobs** (`/repairs`) | Full repairs table, filter bar, modal job sheet intake | Stacked cards, sticky action button, mobile drawer | Responsive touch targets, virtual keyboard adaptive | Sharp form labels, distinct status badges | High readability badges (`bg-emerald-950/60`, etc.) | Balanced input groups | Monospace phone & currency values | **VERIFIED** |
| **Customers** (`/customers`) | Searchable directory, actions menu, history modal | Compact list rows, swipe/touch friendly buttons | Bottom-aligned modals, full touch targets | Slate-900 high contrast text, white card | Dark charcoal card background | Uniform padding (p-4 to p-6) | Clear distinction between names & phones | **VERIFIED** |
| **Billing & Invoices** (`/billing`) | Invoice summary, split invoice-repair selector, receipt view | Responsive billing cards, printable receipt preview | Scaled preview, responsive touch modal | Clean paper-like invoice card | Dark mode contrast invoice card | 12-16px gutters | Tabular numbers for financial balance | **VERIFIED** |
| **Inventory** (`/inventory`) | Spare parts table, low stock indicator, supplier list | Compact part cards, quick stock adjustment buttons | Native scroll container, touch buttons | Red alert badge on low stock, clear borders | Distinct border contrast (`#2E3440`) | Balanced form grids | Bold SKU/quantities | **VERIFIED** |
| **Expenses** (`/expenses`) | Admin-only expense table, category breakdowns, date filter | Responsive filter dropdown, touch addition modal | Fluid scrolling, modal forms | High contrast input fields, light surface | Clean dark card surface | Consistent margin bottom | Monospace amount columns | **VERIFIED** |
| **Campaigns** (`/campaigns`) | Template selector, preview pane, prefilled text viewer | Full-width template cards, click-to-chat button | Touch-to-chat redirection | Clear message bubbles, light background | Distinct WhatsApp emerald badges | Clean card padding | Readable Hindi/English bilingual typography | **VERIFIED** |
| **WhatsApp Logs** (`/whatsapp-logs`) | Admin-only log table, status badges, retry actions | Horizontally scrollable log rows, touch link triggers | Smooth scrolling, clear status indicators | High contrast status pills | High contrast status pills | Standard table padding | Monospace phone & timestamp columns | **VERIFIED** |
| **Contact Import** (`/contacts-import`) | Drag-and-drop file upload, duplicate summary table | File selector button, touch upload workflow | Native file picker invocation | Clear dropzone border, light card | Dashed border with subtle hover accent | Generous dropzone area | Step-by-step guidance text | **VERIFIED** |
| **Reports** (`/reports`) | Turnaround analytics, revenue cards, CSV/PDF export | Stacked metrics, responsive table view | Clean touch layout, export triggers | High contrast analytical figures | Dark analytics cards with clear dividers | Symmetrical card padding | Prominent large KPI numbers | **VERIFIED** |
| **Settings** (`/settings`) | Tabbed configuration, shop profile form, backup controls | Vertical stacked sections, touch backup button | Native input handling, scrollable form | Clean input borders, readable placeholders | High contrast form labels | 16px section spacing | Bold section headings | **VERIFIED** |
| **Login** (`/login`) | Centered card, branded vertical logo, demo login helpers | Full-screen background pattern, touch-friendly inputs | Native keyboard avoidance, responsive card | Crisp logo display, light card with shadow | Hexagonal dark background pattern | Perfectly centered with responsive margins | Crisp headings and secure password input | **VERIFIED** |

---

## 2. Platform-Specific UI Findings

### A. Desktop Web UI
- **Branding & Header:** Features the official CMC logo with proper aspect ratio and responsive header spacing. Navigation items include active indicators with red accent bars.
- **Table Density:** All tables (`customers`, `repairs`, `inventory`, `expenses`, `logs`) implement `truncate` and `overflow-x-auto` to prevent broken horizontal stretching.
- **Modals:** Universal `<Modal />` component provides backdrop blur, responsive max-widths (`max-w-md`, `max-w-2xl`), accessible close button, and independent inner scrolling.

### B. Mobile Web UI (360px - 430px)
- **Safe Area Insets:** Tested with `.pt-safe` and `.pb-safe` to prevent double-spacing and eliminate UI overlap with mobile notches and bottom swipe bars.
- **Bottom Navigation (`MobileNav.tsx`):** Fixed 5 primary tabs with a dedicated "All Menus" button that toggles the off-canvas drawer.
- **Touch Targets:** All primary buttons and table actions maintain minimum 44×44px touch targets.

### C. Android APK UI
- Native WebView renders identical DOM hierarchy with hardware acceleration.
- Launch screen uses the dark CMC branding splash asset (`android/app/src/main/res/drawable/splash.png`).
- Adaptive launcher icons (`ic_launcher.png`, `ic_launcher_foreground.png`, `ic_launcher_round.png`) provide professional branding on Android 8.0 through Android 15.

---

## 3. Light and Dark Theme Contrast Compliance

1. **Light Theme Tokens:**
   - Background: `#F5F7FB` (Light grayish blue)
   - Cards/Surfaces: `#FFFFFF` (Pure white)
   - Primary Text: `#0F172A` (Slate 900, Contrast ratio > 12:1 against white)
   - Secondary Text: `#475467` (Slate 600, Contrast ratio > 5.5:1)
   - Borders: `#DCE3ED` (Subtle, well-defined card boundaries)
2. **Dark Theme Tokens:**
   - Background: `#0F1115` (Deep dark charcoal)
   - Cards/Surfaces: `#1E222A` (Elevated dark card)
   - Primary Text: `#FFFFFF` / `#F3F4F6` (Contrast ratio > 14:1)
   - Secondary Text: `#9CA3AF` (Muted gray)
   - Borders: `#2E3440` (Distinct border definitions)
