# 05 — Tablet Navigation & Drawer Parity (`640px–1099px`)

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 03 — Dedicated Tablet Experience & Drawer Behavior

---

## 1. Dedicated Tablet Layout (`640px–1099px`)

At `640px` and up through `1099px` (verified across `640×800`, `768×1024`, `820×1180`, `900×1100`, `1024×768`, and `1099×900`):
- **Mobile Dock Suppressed (`sm:hidden`)** and **Desktop Center Pill Suppressed (`min-[1100px]:flex`)**.
- **Dedicated Tablet Sticky Top Bar (`64px` height):**
  - Left: Visible `44×44px` `Open navigation menu` button + wide BuildMyRig SVG Wordmark (`/brand/buildmyrig-wordmark-dark.svg`).
  - Right: `GlobalSearchBar`, `NotificationBell`, `ThemeToggle`, inline glowing **`+ Build Now`** primary button (`hidden sm:inline-flex min-[1100px]:hidden`), and `Account` control.
- **Smooth Thresholds:** Verified in Playwright across exact `639px -> 640px` and `1099px -> 1100px` transitions with **zero gap** where navigation vanishes.

---

## 2. Radix `Sheet` Drawer Behavior & Full Navigation Parity

Reuses existing accessible `@radix-ui/react-dialog` [sheet.tsx](file:///d:/My%20Project/BuildMyRig/src/components/ui/sheet.tsx) (`side="left"`, `z-50` overlay/content, `overscroll-contain` scroll lock):
- **Keyboard & Focus Management:**
  - Trigger exposes `aria-expanded={drawerOpen}` and `aria-label="Open navigation menu"`.
  - Opening traps focus smoothly inside the drawer; pressing **`Escape`** closes the drawer and **returns focus automatically to the menu trigger** (empirically verified in `phase3-navigation.spec.ts`).
  - Selecting any route auto-closes the drawer (`onClick={() => setDrawerOpen(false)}`).
- **Complete Parity Destinations:**
  - Featured chamfered primary CTA card: `+ Build Now — PC Configurator` (`/builder`)
  - All `7` desktop routes (`Home`, `Shops`, `Catalogue`, `3D View`, `Compare`, `My Builds`, `Enquiries`) with high-contrast inverted active highlight (`bg-foreground text-background font-semibold` -> `18.45:1` contrast separated cleanly from the orange Build Now CTA)
  - Customer utilities: `Global Search` (`/search`), `Notifications` (`/notifications`), `Account` (`/account`), plus public `Shop Owner Portal` login (`/shop/login`).
