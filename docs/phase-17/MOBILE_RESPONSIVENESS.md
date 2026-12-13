# Phase 17 Mobile-First Responsiveness Report

## 1. Layout & Viewport Targets Verified

Playwright viewport verification (`tests/e2e/phase17-shops.spec.ts`) verified zero horizontal overflow (`documentElement.scrollWidth <= documentElement.clientWidth`) across all 8 required viewport widths:
- **Mobile Primary**: `320px`, `375px`, `390px`, `430px`
- **Tablet & Small Desktop**: `768px`, `1024px`
- **Desktop**: `1280px`, `1440px`

## 2. Mobile-First UX Enhancements Delivered

- **One-Column Mobile Shop Cards (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3`)**: Full-width stacked cards on `320px–430px` screens scaling smoothly to 2 columns on `768px` tablet and 3 columns on `1024px+` desktop.
- **Mobile Filter Bottom Sheet (`Sheet side="bottom"`)**: On narrow viewports (`sm:hidden`), a compact `"Open mobile shop filters"` button opens a safe-area-aware bottom sheet for City / Service Location, Fulfillment Mode, Sort Order, Reset, and Apply Filters — keeping the mobile filter header uncluttered. Inline responsive filters appear cleanly on `sm:` (`640px+`) using `min-w-0` to avoid tablet `select` overflow.
- **Touch Target Sizing & Safe Areas**:
  - Primary card CTAs (`View Shop`, `Select This Shop`), filter triggers, and phone/email links enforce `min-h-11` (`>= 44px` touch target).
  - `/shops/[slug]` renders a sticky mobile CTA bar above `CustomerMobileDock` (`fixed inset-x-0 bottom-16 z-30 md:hidden`) with bottom padding `pb-20 md:pb-0` so content is never obscured.
  - All inputs and selects use `text-base` on mobile to prevent iOS/Android auto-zoom on focus.
- **Accessibility Verification (`@axe-core/playwright`)**:
  - WCAG 2.1 Level A and AA checks passed with **0 critical or serious violations** on both `/shops` and `/builder` in mobile (`390x844`) viewports.
