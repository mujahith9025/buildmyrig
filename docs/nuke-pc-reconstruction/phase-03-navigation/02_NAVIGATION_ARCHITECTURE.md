# 02 — Phase 3 Navigation Architecture

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 03 — Component Architecture, Routing & Role Boundaries

---

## 1. Navigation Architecture Overview

Phase 3 establishes a unified three-tier customer navigation shell centered around a single verified route manifest ([customer-nav-items.ts](file:///d:/My%20Project/BuildMyRig/src/components/customer/customer-nav-items.ts)):

| Viewport Range | Active Navigation Chrome | Components Rendered |
| :--- | :--- | :--- |
| **Mobile (`320px–639px`)** | Compact Top Bar + Floating Bottom Dock + Slide-Over Left Drawer | `CustomerHeader` (`min-[1100px]:hidden` controls + `44×44` drawer trigger, compact `<430px` / wide `>=430px` SVG brand) + `CustomerMobileDock` (`sm:hidden`) |
| **Tablet (`640px–1099px`)** | Full Tablet Header + Inline `+ Build Now` CTA + Full-Parity Drawer (`mobile dock` hidden) | `CustomerHeader` (`44×44` drawer trigger, wide wordmark, inline `+ Build Now` CTA, Search, Bell, ThemeToggle, Account, left `Sheet` drawer) |
| **Desktop (`>=1100px`)** | Floating Frosted Center Glass Pill Bar + Right Utility & Action Cluster | `CustomerHeader` (wide SVG wordmark left, 7-link `rounded-full` dark glass pill center, Search + Bell + Theme + `+ Build Now` + `Account` right) |

---

## 2. Reused vs. Extended vs. New Modules

- **New:** [customer-nav-items.ts](file:///d:/My%20Project/BuildMyRig/src/components/customer/customer-nav-items.ts) — Central route config & `isNavItemActive(pathname, href, exact)` matching helper avoiding route duplication between pill, drawer, and dock.
- **Upgraded:**
  - [customer-header.tsx](file:///d:/My%20Project/BuildMyRig/src/components/customer/customer-header.tsx) — Implements responsive 3-zone floating obsidian glass top bar, desktop pill nav (`>=1100px`), tablet inline Build CTA + full-parity Radix `Sheet` drawer (`<1100px`), passive scroll blur intensification, and role-safe navigation.
  - [customer-mobile-dock.tsx](file:///d:/My%20Project/BuildMyRig/src/components/customer/customer-mobile-dock.tsx) — Implements `<640px` (`sm:hidden`) 4+1 floating glass dock with overhanging `+ BUILD NOW` orb -> `/builder`.
  - [brand-mark.tsx](file:///d:/My%20Project/BuildMyRig/src/components/shared/brand-mark.tsx) — Adds opt-in `logoVariant="svg-dark" | "svg-light"` & `responsiveCompact` using `next/image` (`unoptimized`) on Phase 2 `/brand/*.svg` files while keeping `legacy` default intact for Shop, Admin, Auth, and Footer.
  - [theme-toggle.tsx](file:///d:/My%20Project/BuildMyRig/src/components/shared/theme-toggle.tsx), [notification-bell.tsx](file:///d:/My%20Project/BuildMyRig/src/components/customer/notification-bell.tsx), [global-search-bar.tsx](file:///d:/My%20Project/BuildMyRig/src/components/shared/global-search-bar.tsx) — Added optional `buttonClassName` / `compactTrigger` props so dark-glass CustomerHeader buttons integrate visually without altering `ShopHeader`, `AdminHeader`, or `AuthLayout`.
  - [customer-footer.tsx](file:///d:/My%20Project/BuildMyRig/src/components/customer/customer-footer.tsx) & [globals.css](file:///d:/My%20Project/BuildMyRig/src/app/globals.css) — Tuned mobile dock safe-area clearance (`pb-28 sm:pb-8` on footer, `scroll-padding-bottom: 6rem` below `640px`).

---

## 3. Role-Aware Navigation & Security Preservation

- **No Privileged Route Exposure:** Neither the desktop pill bar, tablet/mobile drawer, nor bottom dock expose any `/admin/*`, `/shop/dashboard`, `/shop/inventory`, `/shop/enquiries`, or `/shop/reports` links (`phase3-navigation.spec.ts` asserts `href` boundaries cleanly).
- **Shop & Admin Portals Unmodified:** [shop-header.tsx](file:///d:/My%20Project/BuildMyRig/src/components/shop/shop-header.tsx), [admin-header.tsx](file:///d:/My%20Project/BuildMyRig/src/components/admin/admin-header.tsx), [proxy.ts](file:///d:/My%20Project/BuildMyRig/src/proxy.ts), and `requirePageAccess()` guards remain untouched.
- **Session-Aware Customer Bell Preserved:** [notification-bell.tsx](file:///d:/My%20Project/BuildMyRig/src/components/customer/notification-bell.tsx) continues verifying customer session state via `/api/v1/auth/session` before enabling live polling.
