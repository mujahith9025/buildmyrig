# NukePC REA Multi-Portal Fidelity Audit

## Source Inspection
Inspected captured NukePC Reverse Engineering Archive (REA) screenshots in `d:\My Project\nukepc-reverse-engineering\` (`prebuild_1440x900.png`, `accessories_1440x900.png`, `accessories_390x844.png`, `enquiry_1440x900.png`, `build_modal_390x844.png`, `ux_enquiry_step2.png`).

## Identified Visual & Interaction Gaps (Pre-Phase 06)
1. **BrandMark Legacy Accent Drift:** Default `BrandMark` on Shop, Super Admin, and Auth headers still rendered legacy blue/teal squares instead of theme-adaptive BuildMyRig SVG wordmarks (`/brand/buildmyrig-wordmark-light.svg` and `/brand/buildmyrig-wordmark-dark.svg`).
2. **Primary Badge & Selection Token Inconsistency:** `Badge` `primary` variant, `ShopSidebar`, `ShopHeader`, `AdminSidebar`, `AdminHeader`, Builder workload selector pills, shop monograms, and interactive compare/notification selections still referenced sky-blue `bg-info-bg` instead of Ember `primary` semantic tokens (`border-primary/25 bg-primary/10 text-primary`).
3. **Desktop Discovery & Catalogue Layout Parity:** `PublicShopsClient` (`/shops`) and `PublicCatalogueClient` (`/components`) stacked desktop controls into plain horizontal filter rows rather than NukePC's sticky `260px` desktop filter sidebar + responsive 3-column studio tray cards (`lg:grid-cols-[260px_minmax(0,1fr)]`).
4. **Mobile Sticky Action Bar Dock Collision:** Customer sticky bottom CTAs (`bottom-16` inside `pc-builder-workspace.tsx`, `enquiry-submission-client.tsx`, `final-build-summary-client.tsx`, and `select-shop-action.tsx`) overlapped behind the elevated `+ BUILD NOW` orb of the Phase 3 `CustomerMobileDock` on `< 640px` smartphones.
5. **Sheet Focus Ring & Filter Input Truncation:** Mobile `<SheetContent>` scroll wrapper (`pr-1`) clipped the top focus outline on the category `<select>`, and `260px` sidebar spec input placeholders truncated at `1440x900`.
