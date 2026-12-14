# 04 — Staging Live-Authenticated E2E Verification (`phase36`)

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 09 (Stage 04)  
**Date:** 2026-12-14  

## 1. Objective

Evaluate `tests/e2e/phase36/role-workflows-backend.spec.ts` (`AUTH-CUS-LIVE-01`, `AUTH-SHOP-LIVE-01`, `AUTH-ADMIN-LIVE-01`) and accurately document execution status without fabricating test accounts or running destructive writes against the production Supabase database.

## 2. Files Inspected

- `tests/e2e/phase36/role-workflows-backend.spec.ts` (lines 1–85)
- `.env.example` (lines 32–40)

## 3. Work Performed

1. Verified gating predicates in `tests/e2e/phase36/role-workflows-backend.spec.ts`:
   - `hasCustomerCreds` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `QA_CUSTOMER_EMAIL`, `QA_CUSTOMER_PASSWORD`)
   - `hasShopCreds` (`QA_SHOP_EMAIL`, `QA_SHOP_PASSWORD`)
   - `hasAdminCreds` (`QA_ADMIN_EMAIL`, `QA_ADMIN_PASSWORD`)
2. Confirmed `.env.example` leaves all `QA_*` variables empty and confirmed no staging Supabase project or non-production QA user credentials are configured.
3. Ran the full Playwright suite locally (`npx playwright test --workers=1 --reporter=list`), verifying that these 3 specs skip cleanly with explicit reasons rather than throwing false errors or running unapproved account mutations.

## 4. Verification Procedure

- Inspected skip conditions in `tests/e2e/phase36/role-workflows-backend.spec.ts`.
- Executed full Playwright test suite locally and recorded exact `skipped` count (`3`).

## 5. Actual Results

| Test ID | Target Portal | Local Execution Status | Root Cause |
|---|---|---|---|
| `AUTH-CUS-LIVE-01` | Customer (`/login`, `/my-builds`, `/my-enquiries`) | **BLOCKED (Cleanly Skipped)** | Requires isolated staging Supabase + `QA_CUSTOMER_EMAIL` / `QA_CUSTOMER_PASSWORD` |
| `AUTH-SHOP-LIVE-01` | Shop Owner (`/shop/login`, `/shop/inventory`, `/shop/customers`, `/admin/dashboard` block) | **BLOCKED (Cleanly Skipped)** | Requires isolated staging Supabase + approved staging `QA_SHOP_EMAIL` / `QA_SHOP_PASSWORD` |
| `AUTH-ADMIN-LIVE-01` | Super Admin (`/admin/login`, `/admin/settings`, `/admin/reviews`) | **BLOCKED (Cleanly Skipped)** | Requires isolated staging Supabase + `QA_ADMIN_EMAIL` / `QA_ADMIN_PASSWORD` |

## 6. Issues Discovered

- Creating QA test accounts directly inside the live production Supabase instance (`lcaavwhxeggboivzkhni`) without user approval violates strict non-mutation safety boundaries.

## 7. Changes Made

- Preserved strict `test.skip(...)` environment guards in `tests/e2e/phase36/role-workflows-backend.spec.ts`; zero test users created.

## 8. Remaining Blockers

1. Provision an isolated staging Supabase project (`buildmyrig-staging` or Pro branch).
2. Seed three non-production QA users (`CUSTOMER`, approved `SHOP_OWNER` with owned `shops` row, `SUPER_ADMIN`).
3. Populate `QA_*` secrets in CI staging environment and run `tests/e2e/phase36/role-workflows-backend.spec.ts` against Staging Preview.

## 9. Completion Status

**BLOCKED** — Accurately gated and blocked on isolated staging Supabase + `QA_*` user credentials; never reported as passing.
