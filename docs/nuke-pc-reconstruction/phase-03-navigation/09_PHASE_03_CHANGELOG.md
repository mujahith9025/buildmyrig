# 09 — Phase 03 Changelog

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 03 — Navigation Shell, Desktop Floating Pill, Mobile Dock & Tablet Drawer

---

## 1. Created Source & Test Files

| File | Purpose |
| :--- | :--- |
| [customer-nav-items.ts](file:///d:/My%20Project/BuildMyRig/src/components/customer/customer-nav-items.ts) | Single verified route config (`CUSTOMER_DESKTOP_NAV_LINKS`, `CUSTOMER_BUILDER_CTA`, `CUSTOMER_MOBILE_DOCK_LEFT`, `CUSTOMER_MOBILE_DOCK_RIGHT`, `isNavItemActive`) shared across desktop, tablet drawer, and mobile dock. |
| [phase3-navigation.spec.ts](file:///d:/My%20Project/BuildMyRig/tests/e2e/phase3-navigation.spec.ts) | Dedicated Playwright E2E suite testing all `17` mandatory viewports, `639->640` & `1099->1100` transitions, `DEF-01`/`DEF-02` fixes, drawer keyboard Escape + focus return, active states, role bounds, Axe WCAG 2.2 AA, and capturing the 8 Phase 3 PNG screenshots. |

---

## 2. Modified Source Files

| File | Summary of Change | Purpose |
| :--- | :--- | :--- |
| [customer-header.tsx](file:///d:/My%20Project/BuildMyRig/src/components/customer/customer-header.tsx) | Implemented NukePC-inspired floating dark-glass center pill navbar (`>=1100px`), sticky passive scroll backdrop blur, prominent Ember Orange `+ Build Now` pill (`/builder`), full-parity tablet/mobile left `Sheet` drawer (`<1100px` fixing `DEF-01` & `DEF-02`) with `.nk-cut` Build CTA and `.nk-rule` divider, `44×44px` controls, and Phase 2 SVG wordmark lockup (`next/image unoptimized`). | Reconstruct desktop floating pill & tablet navigation parity cleanly without modifying shop/admin portals or backend logic. |
| [customer-mobile-dock.tsx](file:///d:/My%20Project/BuildMyRig/src/components/customer/customer-mobile-dock.tsx) | Rebuilt `<640px` (`sm:hidden`) bottom dock into a floating 4+1 obsidian glass thumb bar featuring overhanging glowing Ember Orange `+ BUILD NOW` orb -> `/builder`, safe-area padding (`env(safe-area-inset-bottom)`), non-blocking outer scrim (`pointer-events-none`), and `>=48px` tall touch links. | Reconstruct NukePC mobile dock ergonomics cleanly without card-overlapping FABs (`DEF-03`/`DEF-04`). |
| [brand-mark.tsx](file:///d:/My%20Project/BuildMyRig/src/components/shared/brand-mark.tsx) | Added `logoVariant?: "legacy" \| "svg-dark" \| "svg-light"` & `responsiveCompact` rendering Phase 2 `public/brand/*.svg` via `next/image` (`unoptimized`), keeping `legacy` untouched for Shop, Admin, Auth & Footer. | Integrate Phase 2 SVG brand assets cleanly into CustomerHeader across `320px–1920px`. |
| [theme-toggle.tsx](file:///d:/My%20Project/BuildMyRig/src/components/shared/theme-toggle.tsx), [notification-bell.tsx](file:///d:/My%20Project/BuildMyRig/src/components/customer/notification-bell.tsx), [global-search-bar.tsx](file:///d:/My%20Project/BuildMyRig/src/components/shared/global-search-bar.tsx) | Added optional `buttonClassName` (and `compactTrigger` on `GlobalSearchBar`) so CustomerHeader styles dark-glass circular controls cleanly while preserving default styling on Shop/Admin/Auth headers. | Cohesive header button contrast across themes without touching role portals. |
| [customer-footer.tsx](file:///d:/My%20Project/BuildMyRig/src/components/customer/customer-footer.tsx) & [globals.css](file:///d:/My%20Project/BuildMyRig/src/app/globals.css) | Tuned footer bottom dock clearance (`pb-28 sm:pb-8`) and added `@media (max-width: 639px) { html { scroll-padding-bottom: 6rem; } }`. | Ensure mobile dock never covers focused elements or bottom footer controls. |

---

## 3. Dependencies, Backend & Documentation Artifacts

- **Dependencies Changed:** None (`package.json` & `package-lock.json` unmodified).
- **Database / Auth / Security / Pricing Logic:** Untouched.
- **Created Phase 3 Documentation & Evidence (`docs/nuke-pc-reconstruction/phase-03-navigation/`):** Documents `01`–`10` plus 8 rendered PNG screenshots inside `screenshots/`.
