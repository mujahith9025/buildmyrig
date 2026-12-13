# BuildMyRig Stage 4 – Phase 17 Progress & Verification Report

## 1. Phase Status

- **Current Phase**: Stage 4 – Phase 17 (Customer Shop Discovery, Selection & Public Shop Profiles)
- **Status**: Completed and verified locally; awaiting user approval before **Phase 18**.
- **Environment Note**: `.env.local` is not configured with live Supabase credentials in this workspace. All database query paths (`shops`, `shop_components`, `components`, `component_categories`) are wired directly to real Supabase client calls with zero hardcoded fallback shops, and unit/integration tests exercise real TypeScript services and validators against deterministic in-memory Supabase mocks.

## 2. Modified & Created Files in Phase 17

- `src/lib/validation/shop.ts` — Added `SHOP_PUBLIC_SORT_OPTIONS`, extended `publicShopListQuerySchema` (`sort`, `page`, `pageSize`), added `shopSelectionRequestSchema` and `shopDraftComponentsUpdateSchema`.
- `src/lib/shop-selection.ts` — Cookie schema, serialization, and decoding helpers (`SHOP_SELECTION_COOKIE`).
- `src/services/public-shop.service.ts` — Upgraded `listPublicApprovedShops()` with search, city/service-area filter, fulfillment filter, sorting, pagination, `availableCities`, and `shop_components` public stock aggregation; upgraded `getPublicShopBySlug()` with category availability counts.
- `src/services/shop-selection.service.ts` — Implemented `revalidateBuildComponentsAtShop()`, `selectShopForBuild()`, and `getPersistedShopSelection()`.
- `src/app/api/v1/shops/route.ts` — Added `sort`, `page`, and `pageSize` handling.
- `src/app/api/v1/shop-selection/route.ts` — Implemented `GET`, `POST`, `PATCH`, and `DELETE` endpoints for persistent shop selection & component availability revalidation.
- `src/app/(customer)/shops/page.tsx` & `src/components/customer/public-shops-client.tsx` — Upgraded `/shops` with active shop banner, mobile bottom-sheet filters, sort & pagination, loading skeletons, retry error state, stock indicators, and persistent `"Select This Shop"`.
- `src/app/(customer)/shops/[slug]/page.tsx` & `src/components/customer/select-shop-action.tsx` — Added sticky mobile selection bar, persistent selection state indicator, and stocked hardware category chips.
- `src/app/(customer)/builder/page.tsx` & `src/components/customer/builder-shop-context.tsx` — Connected persistent/URL shop context, shop switch revalidation notices, `ShopAvailableCatalogue`, and Change/Clear Shop controls.
- `tests/unit/phase17-shop-discovery.test.ts` — 4 unit/security test suites for discovery, filtering, profile privacy, selection persistence, and cross-shop revalidation.
- `tests/e2e/phase17-shops.spec.ts` — Playwright API validation, 8-viewport responsive checks (`320px–1440px`), mobile bottom-sheet interaction, and Axe WCAG 2.1 AA audits.

## 3. Observed Verification Results

| Check | Command | Outcome | Observed Result |
|---|---|---|---|
| Formatting | `npm run format:check` | Passed | All matched files follow Prettier style |
| TypeScript | `npm run typecheck` | Passed | `next typegen` + `tsc --noEmit` completed with 0 errors |
| Linting | `npm run lint` | Passed | `eslint` exited with 0 warnings/errors |
| Unit & Security Suite | `npm run test` (`vitest run`) | Passed | **9 test files passed, 44/44 tests passed** in `1.15s` (4/4 in `tests/unit/phase17-shop-discovery.test.ts`) |
| Production Build | `npm run build` | Passed | Compiled & typechecked; generated 59 routes + Proxy |
| E2E & A11y Suite | `npm run test:e2e` | Passed | **28/28 Playwright specs passed** in `19.0s` (including all 3 Phase 17 specs across 8 viewports & Axe WCAG 2.1 AA) |
