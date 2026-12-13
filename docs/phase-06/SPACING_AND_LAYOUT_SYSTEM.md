# Phase 06 – Spacing, Breakpoints & Layout System

**Date:** 2026-12-11  
**Base Grid Unit:** `4px` (`0.25rem`) — every spacing, radius, and dimension value aligns strictly to the `4px`/`8px` rhythm.

---

## 1. Consistent Spacing Scale

| Token | Value | Primary Usage |
| :--- | :--- | :--- |
| `--space-1` | `4px` | Icon-to-label tight gap, badge inner vertical padding |
| `--space-2` | `8px` | Chip spacing, inline spec tags, form helper gap (`label` → `input` `6–8px`) |
| `--space-3` | `12px` | Compact card padding (Admin/dense mobile badges), list item gap |
| `--space-4` | `16px` | **Standard mobile page horizontal margin**, standard card padding, form field vertical gap |
| `--space-5` | `20px` | Comfortable tablet/desktop card padding, bottom-sheet header padding |
| `--space-6` | `24px` | Desktop container padding, section internal gap, modal padding |
| `--space-8` | `32px` | Component group separation, desktop grid gap |
| `--space-10` | `40px` | Mobile section vertical spacing (`--section-gap-mobile`) |
| `--space-12` | `48px` | Tablet section spacing |
| `--space-16` | `64px` | Desktop section spacing (`--section-gap-desktop`) |

---

## 2. Responsive Breakpoints & Container Widths

*(Uses standard Tailwind breakpoints — explicitly eliminating NukePC's `1030px` `lg` and `640–1099px` tablet nav dead zone.)*

| Breakpoint | Min Width | Navigation & Layout Behavior | Max Container Width |
| :--- | :---: | :--- | :--- |
| **Base (Mobile)** | `0px` (`360–430px`) | `56px` sticky top bar + `64px` fixed bottom dock (`+ env(safe-area-inset-bottom)`); `1`-column stack | `100%` (`px-4` = `16px`) |
| **`sm`** | `640px` | Wide mobile / small tablet (`2`-col component cards in sheets); tablet drawer trigger stays active | `640px` (`px-5` = `20px`) |
| **`md`** | `768px` | Tablet portrait (`2`-col grids); **bottom dock hides (`md:hidden`)**, **`44×44px` tablet drawer menu visible** | `768px` (`px-6` = `24px`) |
| **`lg`** | `1024px` | Desktop top navigation bar + Shop/Admin `240px` persistent sidebar; `2`-col Builder (`Slots` + `Sticky Telemetry`) | `1024px` (`px-6`) |
| **`xl`** | `1280px` | Standard laptop/desktop; `3`-col catalogue grid + `260px` filter sidebar | `1280px` (`max-w-7xl`) |
| **`2xl`** | `1536px` | Admin/Analytics wide tables capped cleanly at `1440px` max content measure (`max-w-[1440px]`) | `1440px` |

---

## 3. Role-Specific Dimensions & Structural Rules

- **Header Heights:**
  - Customer Mobile (`< 1024px`): `56px` (`--header-h-mobile`) — Brand logo + Active Shop pill + `44×44px` Menu/Account icon.
  - Customer Desktop (`>= 1024px`): `64px` (`--header-h-desktop`).
  - Shop / Admin Header: `60px` with `240px` left sidebar (`>= 1024px`, collapses to `44×44px` drawer `< 1024px`).
- **Mobile Bottom Dock (`< 768px`):** Height `64px` + `env(safe-area-inset-bottom)`; main `<main>` automatically applies `pb-24` (or `pb-36` when Sticky Builder Summary Bar is active above the dock) so zero content or cards are ever obscured.
- **Form & Card Geometry:**
  - Form inputs: `44px` minimum height (`48px` on primary mobile forms); vertical field gap `16px`; form section gap `24px`.
  - Card padding: `16px` (`p-4`) mobile, `20px` (`p-5`) desktop.
  - Consistent border radius ladder: `6px` (`sm` badges/checkboxes), `8px` (`md` buttons/inputs/selects), `12px` (`lg` cards/dialogs), `16px` (`xl` bottom sheets), `9999px` (pills/avatars).
- **Zero Horizontal Overflow (`scrollWidth <= innerWidth`):** Every page, table (wrapped in `overflow-x-auto` or converted to cards `< 768px`), and filter bar must pass `0px` horizontal overflow across `360px`–`1920px`.
