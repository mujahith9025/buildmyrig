# 08 — Phase 3 Responsive, Accessibility & Touch Verification Report

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 03 — Cross-Viewport & WCAG 2.2 AA Verification

---

## 1. 17-Viewport Matrix Verification (`tests/e2e/phase3-navigation.spec.ts`)

All `17` mandatory device viewports plus both exact transition thresholds (`639px -> 640px` and `1099px -> 1100px`) executed live in Chromium against the compiled Next.js `16.5.0` production server (`next start`):

| Range | Viewports Tested | Active Navigation Mode | Overflow? | Trigger / Pill State |
| :--- | :--- | :--- | :---: | :--- |
| **Mobile (`320–639px`)** | `320×568`, `360×640`, `375×667`, `390×844`, `414×896`, `430×932` | Floating Bottom Dock (`sm:hidden`) + Header + Left Drawer | **No (`0px`)** | Desktop pill hidden; dock visible & unclipped; `Open navigation menu` `>= 44×44px`; `<430px` swaps wordmark cleanly to `34×34` mark so `320px` never overflows |
| **Threshold `639 -> 640px`** | `639×800` vs `640×800` | Clean handoff (`dock` -> `tablet bar`) | **No (`0px`)** | Zero navigation gap (`DEF-01` verified resolved) |
| **Tablet (`640–1099px`)** | `640×800`, `768×1024`, `820×1180`, `900×1100`, `1024×768`, `1099×900` | Tablet Sticky Bar + Inline `+ Build Now` + Left Parity Drawer | **No (`0px`)** | Dock hidden; Desktop pill hidden; `Open navigation menu` `>= 44×44px` + inline `+ Build Now` visible across entire band |
| **Threshold `1099 -> 1100px`** | `1099×900` vs `1100×800` | Clean handoff (`tablet` -> `desktop pill`) | **No (`0px`)** | Tablet drawer trigger hides; floating desktop pill appears smoothly with `0px` wrapping |
| **Desktop (`>=1100px`)** | `1100×800`, `1280×800`, `1440×900`, `1600×900`, `1920×1080` | Floating Dark Glass Center Pill + `+ Build Now` CTA | **No (`0px`)** | All 7 center pill links + right cluster unclipped (`navClipped === false`); header SVG loaded cleanly |

---

## 2. Keyboard, Focus, Axe WCAG 2.2 AA & Contrast Results

- **Keyboard & Focus Return (`phase3-navigation.spec.ts`):**
  - Drawer trigger exposes `aria-expanded` & accessible label `"Open navigation menu"`.
  - Radix `Sheet` (`Dialog`) traps focus on open, closes cleanly on **`Escape`**, and returns focus directly back to `"Open navigation menu"`.
  - Navigating to `/shops` via drawer closes the drawer automatically.
  - Scroll focus safety enforced via `scroll-padding-top: var(--header-height)` and mobile `scroll-padding-bottom: 6rem`.
- **Axe WCAG 2.2 AA Automated Scans (`@axe-core/playwright` `wcag2a`, `wcag2aa`, `wcag22aa`):**
  - `foundation.spec.ts` (`light` & toggled `dark` themes): **`0` critical/serious violations**.
  - `phase3-navigation.spec.ts` (`desktop 1440×900 light`, `tablet 768×1024 dark + open drawer`, `mobile 390×844 light + dock`): **`0` critical/serious violations**.
  - `phase38-mobile-a11y.spec.ts` (`A11Y-WCAG22-01` across 8 routes + `320×568` drawer): **`0` critical/serious violations**.
- **Contrast Audit Summary:**
  - Desktop Pill Active (`#0b0b0b` on `#faf7f5`): `18.45:1`
  - Drawer Active (`bg-foreground text-background`): `18.45:1` in both themes
  - Primary `+ Build Now` CTA (`#0b0b0b` on `#ff6a3d`): `6.92:1`
  - Dark-Glass Utility Icon Controls (`#faf7f5` on `#0b0b0b` translucent surface): `>13:1`
- **Touch Target Checks (`foundation.spec.ts:79` & `phase3-navigation.spec.ts`):** All interactive `<header>` and `<nav aria-label="Bottom customer navigation">` links/buttons enforce `>= 44×44px` bounding geometry.
