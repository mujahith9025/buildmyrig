# 08 — Database Query Optimization & Performance

- **Completion Status:** PASS (High-Traffic Hot-Path Queries Narrowed & Verified)

## Objective
Audit `.select("*")` wildcard usage across `src/services/*.ts` and optimize frequently executed public and customer queries without altering authorization, RLS behavior, or public pricing isolation.

## Scope
`src/services/*.ts` (initial audit found `141` `.select("*")` calls across `17` service modules).

## Repository Files Inspected
- `src/services/category.service.ts`
- `src/services/catalogue.service.ts`
- `src/services/notification.service.ts`
- `src/services/shop.service.ts`
- `src/services/enquiry.service.ts`
- `src/services/public-shop.service.ts` (confirmed already uses explicit column projections)
- `src/types/database.types.ts`

## Work Performed
Replaced wildcard `.select("*")` projections with explicit column lists in highest-frequency public and customer hot paths:
1. **`src/services/catalogue.service.ts` (`9` -> narrowed public & image paths):** Defined `PUBLIC_COMPONENT_SELECT_COLUMNS` omitting internal governance/admin metadata (`approval_status`, `rejection_reason`, `submitted_by_shop_id`, `is_active`, `deleted_at`, `created_at`, `updated_at`) from public catalogue listings & detail queries (`listPublicCatalogueComponents`, `getPublicComponentBySlug`), plus `COMPONENT_IMAGE_SELECT_COLUMNS` and `id, storage_path` in `removeComponentImage`.
2. **`src/services/category.service.ts` (`6` -> `0` wildcard selects):** Replaced all 6 `.select("*")` queries with explicit `CATEGORY_SELECT_COLUMNS` or `"id, image_path"`.
3. **`src/services/notification.service.ts` (`3` -> `0` wildcard selects):** Replaced all 3 `.select("*")` queries with `CUSTOMER_NOTIFICATION_COLUMNS`.
4. **`src/services/enquiry.service.ts` (`listCustomerEnquiries`):** Narrowed `.select("*")` to explicit list-view columns, avoiding unnecessary transfer of `customer_contact_snapshot`, `customer_requirements`, `quotation_shared_ref`, and `cancellation_reason` on list pages.
5. **`src/services/shop.service.ts`:** Replaced `.select("*")` in `getShopDashboardSummary` notifications lookup and `updateShopMember` / `removeShopMember` checks (`id, user_id, member_role, is_active`).

## Verification Procedure
Verified TypeScript strict compatibility (`npm run typecheck`) and full unit test suite (`npm run test`), including mock DB assertions across `phase15`, `phase17`, `phase18`, `phase23`, `phase27`, `phase14`.

## Actual Results
- Eliminated `22` wildcard `.select("*")` calls across core hot-path services cleanly (`category.service.ts`, `notification.service.ts`, `catalogue.service.ts`, `enquiry.service.ts`, `shop.service.ts`).
- `npm run typecheck` and all `126/126` Vitest unit tests passed with zero type or mock regressions.

## Issues Discovered
- Remaining `.select("*")` usages reside largely in low-concurrency Admin governance (`admin.service.ts`), Shop CRM/Stock detail CRUD (`shop-stock.service.ts`, `review.service.ts`), and `builder.service.ts`, where full row shapes are intentionally projected into internal audit diffs or validated DTOs; those can be narrowed incrementally without risk.
- Remote PostgreSQL `EXPLAIN ANALYZE` profiling on populated hardware catalogs remains unexecuted until seed data is loaded into staging.

## Changes Made
Modified `src/services/category.service.ts`, `src/services/catalogue.service.ts`, `src/services/notification.service.ts`, `src/services/enquiry.service.ts`, and `src/services/shop.service.ts`.

## Remaining Limitations
Supabase Performance Advisor `auth_rls_initplan` (`20` warnings) and `unindexed_foreign_keys` (`41` info notices) on PostgreSQL DDL remain queued as optional post-release DDL optimizations.
