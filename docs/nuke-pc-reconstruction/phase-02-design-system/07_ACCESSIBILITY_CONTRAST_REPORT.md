# 07 — Accessibility & WCAG 2.2 AA Contrast Report

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 02 — Color Contrast & Accessibility Verification

---

## 1. Methodology

Every semantic foreground/background pair, interactive button fill, disabled state, focus indicator, active form boundary (`>= 3:1` WCAG 1.4.11), and SVG brand wordmark color was programmatically verified using relative luminance calculations (`WCAG 2.2 AA`: `>= 4.5:1` normal text, `>= 3.0:1` large text & active UI components), followed by live Chromium `@axe-core/playwright` verification across both light and toggled dark modes.

---

## 2. Critical Contrast Defects Found in NukePC & Resolved in BuildMyRig

1. **Orange Primary CTA Text (`3.25:1` -> Resolved to `5.57:1` Light / `6.92:1` Dark):**
   - NukePC places `#FFFFFF` text on `#FF5123` (`3.25:1`) and `#F05123` (`3.56:1`), failing WCAG AA `4.5:1` for normal-sized (`14px–16px`) button labels (`10_performance_seo/ACCESSIBILITY_AUDIT.md`, L36).
   - **Live Axe Catch During Phase 2 Verification:** Initial `#c83b14` tested at `4.81:1` on Frost (`#faf7f5`) and `5.13:1` on white (`#ffffff`), **but** live `@axe-core/playwright` testing on `/builder` caught `4.44:1` on `bg-surface-elevated` (`#f1eeec`) stat cards!
   - **Resolution:** Refined Light Polarity `--color-primary` to `#bf3710` with `--color-on-primary: #ffffff` (**`5.57:1`** on white, **`5.22:1`** on Frost, **`4.82:1`** on elevated `#f1eeec`, and **`5.23:1`** on `#f0f9ff`). Dark Polarity uses `--color-primary: #ff6a3d` with `--color-on-primary: #0b0b0b` (**`6.92:1`**) — keeping dark-mode NukePC orange pop while yielding `6.34:1` on dark surfaces, `5.85:1` on `#1d1e23`, and `4.88:1` on `--color-info-bg`.
2. **Muted Light-Mode Text (`3.68:1` -> Resolved to `6.65:1`):**
   - NukePC `rgba(10,10,10,0.5)` fails AA (`3.68–3.71:1`). Replaced with `--color-text-muted: #595858` (**`6.65:1`** on `#faf7f5`, **`7.09:1`** on `#ffffff`).
3. **Muted Dark-Mode Labels (`4.30:1` -> Resolved to `7.15:1`):**
   - NukePC footer labels (`rgba(250,247,245,0.45)`) measure `4.30:1` on `#0b0b0b`. Replaced with `--color-text-muted: #a8a29e` (**`7.15:1`** on `#16161a`, **`7.80:1`** on `#0b0b0b`) and `--color-text-secondary: #bfbcb9` (**`10.41:1`**).
4. **Form Border Boundaries (`1.45:1` -> Resolved to `4.65:1` Light / `3.97:1` Dark):**
   - NukePC `--nk-ash: #d0d0ce` fails WCAG 1.4.11 (`3:1` boundary on `#faf7f5` is `1.45:1`). Separated `--color-border` (subtle layout dividers) from `--color-input` (`#767472` on `#ffffff` = **`4.65:1`**; `#78757a` on `#16161a` = **`3.97:1`**).

---

## 3. Complete Verified Contrast Matrix (Programmatic Execution Results: `0` Failures)

| Mode & Pair | Foreground | Background | Measured Ratio | WCAG Threshold | Status |
| :--- | :--- | :--- | :---: | :---: | :---: |
| Light Primary Text | `#0b0b0b` | `#faf7f5` | `18.45:1` | `4.5:1` | **PASS** |
| Light Card Text | `#0b0b0b` | `#ffffff` | `19.68:1` | `4.5:1` | **PASS** |
| Light Secondary Text | `#3c3c3c` | `#faf7f5` | `10.34:1` | `4.5:1` | **PASS** |
| Light Muted Text (Frost / White) | `#595858` | `#faf7f5` / `#ffffff` | `6.65:1` / `7.09:1` | `4.5:1` | **PASS** |
| Light Button Fill (`--color-primary`) | `#ffffff` | `#bf3710` | `5.57:1` | `4.5:1` | **PASS** |
| Light Button Hover | `#ffffff` | `#a52d0c` | `6.87:1` | `4.5:1` | **PASS** |
| Light Accent / Badge Ink | `#bf3710` | `#faf7f5` / `#f1eeec` / `#f0f9ff` | `5.22:1` / `4.82:1` / `5.23:1` | `4.5:1` | **PASS** |
| Light Technical Teal Accent | `#0f766e` | `#ffffff` | `5.47:1` | `4.5:1` | **PASS** |
| Light Destructive Text | `#b91c1c` | `#ffffff` | `6.47:1` | `4.5:1` | **PASS** |
| Light Form Input Boundary | `#767472` | `#ffffff` | `4.65:1` | `3.0:1` | **PASS** |
| Light Focus Ring | `#bf3710` | `#faf7f5` | `5.22:1` | `3.0:1` | **PASS** |
| Dark Primary Text (Obsidian / Surface) | `#faf7f5` | `#0b0b0b` / `#16161a` | `18.45:1` / `16.92:1` | `4.5:1` | **PASS** |
| Dark Secondary Text | `#bfbcb9` | `#0b0b0b` | `10.41:1` | `4.5:1` | **PASS** |
| Dark Muted Text | `#a8a29e` | `#16161a` | `7.15:1` | `4.5:1` | **PASS** |
| Dark Button Fill (`--color-primary`) | `#0b0b0b` | `#ff6a3d` | `6.92:1` | `4.5:1` | **PASS** |
| Dark Button Hover | `#0b0b0b` | `#ff825c` | `8.06:1` | `4.5:1` | **PASS** |
| Dark Orange Ink (Obsidian / Surface / Info) | `#ff6a3d` | `#0b0b0b` / `#16161a` / `#082f49` | `6.92:1` / `6.34:1` / `4.88:1` | `4.5:1` | **PASS** |
| Dark Technical Teal Accent | `#2dd4bf` | `#16161a` | `9.69:1` | `4.5:1` | **PASS** |
| Dark Warning / Error Status | `#fbbf24` / `#fca5a5` | `#2b1403` / `#2b0909` | `10.45:1` / `9.66:1` | `4.5:1` | **PASS** |
| Dark Form Input Boundary | `#78757a` | `#16161a` | `3.97:1` | `3.0:1` | **PASS** |
| Dark Focus Ring | `#ff6a3d` | `#0b0b0b` | `6.92:1` | `3.0:1` | **PASS** |
| SVG Wordmark Accents (`Dark` / `Light`) | `#FF6A3D` / `#BF3710` | `#0B0B0B` / `#FAF7F5` | `6.92:1` / `5.22:1` | `4.5:1` | **PASS** |

---

## 4. Non-Color Accessibility Protections Verified

- **Keyboard Focus Not Obscured:** Added `scroll-padding-top: var(--header-height)` on `html` plus `outline: 2px solid var(--color-ring); outline-offset: 2px;` globally and `outline-offset: -3px` inside `.nk-cut` so chamfered clip-paths never clip keyboard focus halos.
- **Reduced Motion:** `prefers-reduced-motion: reduce` safeguard preserved in [globals.css](file:///d:/My%20Project/BuildMyRig/src/app/globals.css).
- **Live Chromium Axe Verification:** Executed directly in Playwright (`foundation.spec.ts` + `phase38-mobile-a11y.spec.ts`) across both light and toggled dark themes (`0` critical/serious violations).
