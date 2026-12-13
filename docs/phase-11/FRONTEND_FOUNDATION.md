# Phase 11 – Frontend & Responsive Design Foundation

## 1. Design System Tokens (`src/styles/tokens.css`, `src/app/globals.css`)

- Implemented the approved Phase 06 three-layer custom property architecture:
  - **Primitives (`--bmr-*`)**: Cobalt Blue (`#1D4ED8` / `#60A5FA`), Deep Teal (`#0F766E` / `#2DD4BF`), Slate surface ramps (`#F8FAFC` / `#090D16`), semantic status families (`green`, `amber`, `red`, `sky`).
  - **Semantic tokens (`--color-*`)**: Mapped in `:root` (Light default) and `.dark` (`next-themes` class strategy) for background, surface, elevated surface, borders, focus ring, primary/accent actions, and alerts.
  - **Tailwind v4 Theme Bridge (`@theme inline`)**: Exposes semantic tokens cleanly to utility classes (`bg-background`, `bg-surface`, `text-foreground`, `bg-primary`, `text-on-primary`, `bg-info-bg`, etc.).
- **Typography (`src/app/layout.tsx`)**: Self-hosted Google Fonts (`Inter` for UI copy, `Space Grotesk` for display headings, `JetBrains Mono` for technical specs and `.tabular-nums`).

## 2. Reusable Component Primitives (`src/components/ui/`, `src/components/shared/`)

| Component | Accessibility & Responsive Rules Built In |
| --- | --- |
| `Button` (`button.tsx`) | `min-h-11` (`>= 44px` hit target), `min-w-11` for icon buttons, loading spinner + `aria-busy` |
| `Input` (`input.tsx`) | `min-h-11`, `text-base` (`16px`) on mobile `< 768px` preventing iOS Safari zoom |
| `Select` (`select.tsx`) | Radix accessible listbox, `min-h-11` triggers & items |
| `Switch` (`switch.tsx`) | `min-h-11 min-w-11` outer accessible touch region around toggle pill |
| `Dialog` & `Sheet` (`dialog.tsx`, `sheet.tsx`) | Accessible close button (`min-h-11 min-w-11`), required title/description, safe-area inset on bottom sheets |
| `Badge` & `StatusBadge` | Covers all Phase 04 compatibility, shop approval, and 8-stage enquiry statuses |
| `ThemeToggle` | Uses `useSyncExternalStore` (no effect-driven `setState`) for hydration-safe Light/Dark toggling |
| `SkipLink` | Keyboard skip-to-content target `#main-content` across every layout |

## 3. Role-Specific Application Shells (Task 8)

1. **Customer Application (`src/app/(customer)/layout.tsx`)**:
   - Sticky `CustomerHeader` with mobile drawer (`Sheet`), `BrandMark`, `ThemeToggle`, and desktop links.
   - `CustomerMobileDock` (`md:hidden`) fixed 4-tab bottom navigation (`Shops`, `Builder`, `Builds`, `Enquiries`) with `env(safe-area-inset-bottom)`.
   - `CustomerFooter` containing explicit non-pricing transparency and legal links (`/privacy`, `/terms`, `/disclaimer`, `/shop/apply`).
2. **Authentication Group (`src/app/(auth)/layout.tsx`)**:
   - Centered mobile-first container (`max-w-md`) supporting `/login`, `/register`, `/forgot-password`, `/shop/apply`, `/shop/login`, `/admin/login`.
3. **Shop Owner Portal (`src/app/(shop)/layout.tsx`)**:
   - Desktop `ShopSidebar` (`lg:flex`) paired with `ShopHeader` (drawer `< lg`) and `ShopMobileDock` (`Overview`, `Enquiries`, `Stock`, `Customers`) for one-handed shop triage.
4. **Super Admin Console (`src/app/(admin)/layout.tsx`)**:
   - Desktop `AdminSidebar` (`lg:flex`) transforming cleanly into a slide-over navigation drawer on `< lg` screens via `AdminHeader`.
