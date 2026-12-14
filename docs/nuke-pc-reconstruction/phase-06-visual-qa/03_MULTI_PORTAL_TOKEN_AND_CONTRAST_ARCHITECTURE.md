# Multi-Portal Visual Token & Contrast Architecture

## Shared Primitive Unification
- **`src/components/ui/badge.tsx`:** Updated `primary` variant to `border-primary/30 bg-primary/10 text-primary font-semibold`, eliminating off-brand sky-blue background fills on category pills, customer builder badges, and role indicators.
- **`src/components/shared/brand-mark.tsx`:** Replaced legacy dual blue/teal square mark with theme-adaptive `/brand/buildmyrig-wordmark-light.svg` (`dark:hidden`) and `/brand/buildmyrig-wordmark-dark.svg` (`hidden dark:block`) alongside bordered portal subtitle pills (`Partner Shop`, `Super Admin`, `Account Access`).
- **`src/components/shared/portal-page-header.tsx`:** Added reusable `PortalPageHeader` component providing uniform `border-b border-border pb-5` dividers, responsive action slot stacking, and semantic heading hierarchy across portals.
- **Residual `bg-info-bg` Cleanup:** Replaced `bg-info-bg` active/monogram treatments across `src/app/(customer)/shops/[slug]/page.tsx`, `compare-workspace-client.tsx`, `customer-status-timeline.tsx`, `notifications-center-client.tsx`, and `pc-2d-fallback.tsx` with Ember `bg-primary/10` / `border-primary/25` tokens while preserving semantic `info` Alert/Badge variants intentionally.

## Typography & Surface Craft Compliance (`craft-floor.md` / `operate.md`)
- Headings use `font-display` with `tracking-tight`, numeric pipeline/KPI values use `font-mono` / `tabular-nums`, and rounded surfaces avoid banned one-sided vertical accent bars or gradient text.
- Dense Shop Owner and Super Admin operational tables and pipeline cards use crisp `transition-colors` without entrance choreography bloat.
