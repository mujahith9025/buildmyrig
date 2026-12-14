# Visual Regression, Performance & Fidelity Report

## Directly Verified Portal & Responsive Outcomes
- **Playwright Full Regression (`npx playwright test --workers=1 --reporter=list`):** **`89 passed, 3 skipped, 0 failed` (`2.9m`)**.
  - Skipped specs (`3`): `tests/e2e/phase36/role-workflows-backend.spec.ts` (`AUTH-CUS-LIVE-01`, `AUTH-SHOP-LIVE-01`, `AUTH-ADMIN-LIVE-01`), which are explicitly gated on live staging/dev Supabase credentials (absent in local offline E2E runs).
- **Zero Upfront WebGL Canvas & Homepage Integrity:** Home (`/`) loads with `0` `<canvas>` elements prior to 3D activation; `#home-story-root` sections and Phase 4 assets pass untouched (`phase4-homepage.spec.ts`, `phase5-motion-3d.spec.ts`, `phase6-portals-qa.spec.ts`).
- **Measured Local Production Web Vitals (`390x844` Mobile Chromium, Phase 39 suite):**
  - `/`: TTFB `7ms`, FCP `192ms`, LCP `192ms`, CLS `0`, `1.55 MB` decoded across `41` resources.
  - `/shops`: TTFB `14ms`, FCP `116ms`, LCP `116ms`, CLS `0`.
  - `/components`: TTFB `9ms`, FCP `84ms`, LCP `84ms`, CLS `0`.
  - `/builder`: TTFB `12ms`, FCP `128ms`, LCP `128ms`, CLS `0`.
  - `/visualizer`: TTFB `13ms`, FCP `100ms`, LCP `100ms`, CLS `0`, toggle interaction `132ms`.
  - `/search`: TTFB `9ms`, FCP `76ms`, LCP `76ms`, CLS `0`.
  - Measured local API latency: `/api/v1/health` (`20ms`), `/api/v1/shops` (`18ms`), `/api/v1/search` (`16ms`).

## Captured Visual Evidence (`docs/nuke-pc-reconstruction/phase-06-visual-qa/screenshots/`)
1. `01_desktop_light_shops.png` & `02_desktop_dark_shops.png` (`1440x900`) — Verify desktop sticky `260px` filter sidebar, pill navigation, theme toggle contrast, and honest empty/unconfigured state when local `.env.local` is absent.
2. `03_mobile_light_shops.png` (`390x844`) — Verifies unclipped mobile shop filter sheet trigger, header controls, and bottom dock.
3. `04_desktop_light_catalogue.png` & `05_desktop_dark_catalogue.png` (`1440x900`) — Verify desktop `260px` hardware filter sidebar (`Manufacturer`, `Socket`, `DDR Gen`, `Form Factor`, `Chipset`, `Min Wattage`) with full readable placeholders.
4. `06_mobile_light_catalogue_sheet.png` (`390x844`) — Confirms mobile filter bottom sheet opens with unclipped Ember focus ring around `"All Hardware Categories"`.
5. `07_desktop_light_builder.png`, `09_tablet_light_builder.png`, `08_mobile_light_builder.png` — Verify Builder layout across Desktop (`1440x900`), Tablet (`768x1024`), and Mobile (`390x844`), confirming the sticky mobile save pill rests cleanly above `CustomerMobileDock`'s `+ BUILD NOW` orb.
6. `10_desktop_light_shop_login.png` & `11_desktop_dark_admin_login.png` — Verify theme-adaptive `BrandMark` SVG wordmarks and dual-theme form contrast on Shop and Super Admin login portals.
7. `12_mobile_light_search.png` (`390x844`) — Confirms responsive pill wrapping, accessible search controls, and zero overflow.

## Verification Scope Notes & Approximations vs REA
- Shop discovery (`/shops`) and Component catalogue (`/components`) screenshots reflect an offline Next.js production server without live `.env.local` Supabase credentials, so storefront/hardware grids display their truthful seeded-state empty/configuration notices; card grid layout behavior under live data was verified statically across TSX markup and TypeScript checks rather than live DB screenshots.
- Authenticated live-role visual states (`/shop/dashboard`, `/admin/dashboard`) remain covered by build/typecheck/lint/unit checks and `phase36` live specs when staging Supabase credentials are provided.
