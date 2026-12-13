# Phase 07 – Responsive Testing Matrix & Validation Gates

**Date:** 2026-12-11  
**Scope:** Task 1 & Task 8 — Device & breakpoint test matrix for automated `Playwright` + `@axe-core/playwright` + manual device QA (executed during implementation phases).

---

## 1. Device & Viewport Verification Matrix (`10` Targets + Continuous Sweep)

| Viewport | Device Class | Role Flows Tested | Mandatory Layout & UX Assertions |
| :---: | :--- | :--- | :--- |
| **`320×568`** | Ultra-compact phone | Customer (Home, Shops, Builder, Bottom Sheet, Enquiry) | `0px` horizontal overflow; dock tabs readable & non-clipped; header shop pill truncates cleanly; `>= 44px` hit areas. |
| **`360×800`** | Baseline Android | Customer + Shop Owner (Inbox, Stock Toggle) | `1`-col shop & slot cards; bottom sheet fits `<= 88dvh`; no sticky bar overlap; `16px` inputs (no zoom). |
| **`375×812`** | Compact iOS | Customer (Builder, Saved Builds, Enquiries) + Auth | Safe-area bottom padding verified; inline validation visible without obscuring submit CTA. |
| **`390×844`** | Standard Modern Mobile | **Full E2E Suite** (Customer + Shop Owner + Mobile Admin Drawer) | `LCP <= 2.5s`, `INP <= 200ms`, `CLS <= 0.05` (4× CPU / Slow 4G); `0` Axe critical/serious issues; WhatsApp `wa.me` link verified. |
| **`414×896`** | Large Mobile | Customer + Shop Owner | Clean spacing; `2`-line model titles legible; toast clears bottom dock. |
| **`430×932`** | Pro Max Mobile | Customer + Shop Owner | `2×2` KPI tiles cleanly aligned; no oversized typography distortion. |
| **`768×1024`** | Tablet Portrait | Customer + Shop Owner + Super Admin | **`44×44px` Drawer Menu visible & functional (Zero Dead Zone)**; `2`-col grids; tables/cards readable with `0px` overflow. |
| **`1024×768`** | Tablet Landscape / Small Laptop | Customer (`2`-col Builder) + Shop & Admin (`240px` Sidebar) | Full top nav / sidebar visible; Sticky right telemetry column aligns cleanly beside slots. |
| **`1280×800`** | Laptop Desktop | Customer (`3`-col Catalogue + `260px` Sidebar) + Shop & Admin Tables | Multi-column tables, filters, and side-drawer document inspections render cleanly. |
| **`1440×900`** | Desktop Display | All 3 Roles (`max-w-[1440px]` cap) | Balanced line lengths, crisp `tabular-nums` alignment, zero stretched empty space. |
| **Continuous Sweep** | `320px → 1440px` (`+40px` increments) | Core layouts & Builder | Verifies fluid containers never break or overflow at intermediate/non-standard widths (foldables, split-screen). |

---

## 2. Automated Gate Assertions (`Playwright` + `@axe-core/playwright`)

Every pull request in implementation phases runs automated assertions against key routes (`/`, `/shops`, `/builder`, `/my-builds`, `/my-enquiries`, `/shop/dashboard`, `/shop/enquiries`, `/shop/inventory`, `/admin/dashboard`, `/admin/shops`):
1. **Zero Horizontal Overflow:** `document.documentElement.scrollWidth <= window.innerWidth` at every viewport.
2. **Touch Target Audit (`< 1024px`):** Programmatic bounding-box check ensuring primary buttons, dock items, icon buttons, and form controls satisfy `width >= 44 && height >= 44` (or `44px` row height).
3. **No Element Overlap:** Verifies sticky Builder Action Bar and Bottom Dock never overlap clickable card actions at scroll bottom.
4. **Input Font-Size Check (`< 768px`):** Computed `font-size >= 16px` on every visible `<input>`, `<select>`, and `<textarea>`.
5. **Accessibility (`@axe-core/playwright`):** Zero `critical` or `serious` WCAG 2.1 AA violations (contrast, landmarks, `<label>`, `aria-label`, single `<h1>`).
6. **Price Privacy Parity Across Viewports:** Asserts zero price/cost/margin tokens leak into Customer DOM or network JSON on mobile or desktop.
