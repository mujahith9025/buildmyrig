# Phase 07 – Responsive Breakpoints & Device Targets

**Date:** 2026-12-11  
**Framework Baseline:** Tailwind CSS v4 standard `min-width` breakpoint scale + fluid containers (`0px` horizontal overflow across every continuous width from `320px` to `1920px+`).

---

## 1. Breakpoint System

| Breakpoint Token | CSS Media Query | Target Device Class | Primary Layout Shift |
| :--- | :--- | :--- | :--- |
| **Base (`0+`)** | Default (no query) | Compact & Standard Phones (`320px–639px`) | `1`-col stacked layout, `56px` top bar, `64px` bottom dock, Bottom Sheet pickers (`max-h-[88dvh]`), tables rendered as stacked cards. |
| **`sm`** | `@media (min-width: 640px)` | Large Phones (Landscape) / Small Tablets | `2`-col grid for compact Shop/Starter cards where comfortable; compact dialog spacing; bottom dock remains until `md`. |
| **`md`** | `@media (min-width: 768px)` | Tablet Portrait (`768×1024`) | Bottom dock hides (`md:hidden`); **`44×44px` Tablet Slide-Out Drawer Menu active**; `2`-col catalogue/shop grids; Shop/Admin cards begin transitioning to horizontal table/split views. |
| **`lg`** | `@media (min-width: 1024px)` | Tablet Landscape (`1024×768`) & Small Laptops | Full Desktop Top Navigation appears (drawer button hides); Shop/Admin `240px` persistent left sidebar appears; **PC Builder switches to 2-col (`[1fr_360px]` slots + sticky summary sidebar)**. |
| **`xl`** | `@media (min-width: 1280px)` | Standard Laptops & Desktops (`1280px`) | Catalogue pages show `260px` filter sidebar + `3`-col grid; `max-w-7xl` (`1280px`) container. |
| **`2xl`** | `@media (min-width: 1536px)` | Wide Monitors (`1440px–1920px+`) | Content container cleanly capped at `max-w-[1440px]` centered (`mx-auto`) to prevent overly stretched reading lines or tables. |

---

## 2. Explicit Device Target Validation (`10` Reference Widths + Fluid In-Between)

Because real devices span intermediate DPR/browser-chrome widths (foldables, split-screen, zoomed fonts), **no fixed pixel assumptions** are allowed—containers use `w-full`, `min-w-0`, and fluid grids (`minmax(0, 1fr)`):

| Target Width | Device Archetype | Expected Layout & Verification Focus |
| :---: | :--- | :--- |
| **`320px`** | Ultra-compact mobile (`iPhone SE 1st`, accessibility zoom) | Tight `px-3` (`12px`) option on `< 360px` or `px-4` (`16px`) with `min-w-0`; header shop pill truncates cleanly (`truncate`); 4-tab bottom dock stays `>= 44px` tall with `11px` labels and `0px` overflow. |
| **`360px`** | High-volume Android baseline | Default `px-4` (`16px`); `1`-col shop & builder slot cards; full component specs wrap cleanly (`flex-wrap`). |
| **`375px`** | Compact iOS/Android (`iPhone SE / Mini`) | Comfortable single-column forms (`16px` input text), sticky builder bar above `64px` dock, no vertical crowding. |
| **`390px`** | Standard modern phone (`iPhone 14/15/16`, Pixel) | Optimal reference viewport: hero/shop picker, `8` core slots scannable, bottom-sheet search + `6–8` part cards visible. |
| **`414px`** | Large phone (`iPhone Plus/XR`) | Generous card breathing room; `2`-line model names rarely wrap to 3 lines. |
| **`430px`** | Pro Max / Ultra phones | Wide `1`-col cards (`max-w` comfortable), 2-column mini-stats inside Builder Telemetry & Shop KPI strip. |
| **`768px`** | Tablet Portrait (`iPad`) | **Zero nav dead zone:** Top bar displays `44×44px` Drawer Menu + Brand + Active Shop + Account; `2`-col Shop/Catalogue grids; Shop/Admin tables fit cleanly or scroll safely inside `overflow-x-auto`. |
| **`1024px`** | Tablet Landscape / Small Laptop | Standard `lg` desktop threshold: full top nav visible, `2`-col Builder (`Slots` + `Sticky Telemetry Panel`), Shop/Admin `240px` sidebar visible. |
| **`1280px`** | Laptop Desktop | `260px` filter sidebar + `3`-col catalogue grid; full multi-column Admin tables with side inspection drawer. |
| **`1440px`** | Desktop Display | `max-w-[1440px]` centered shell; generous whitespace around `2`-col Builder and Analytics dashboards. |
