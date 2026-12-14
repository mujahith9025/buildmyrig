# 06 — Live Authentication & Role Verification (`phase36`)

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 06)  
**Date:** 2026-12-14  

## Objective

Execute `tests/e2e/phase36/role-workflows-backend.spec.ts` (`AUTH-CUS-LIVE-01`, `AUTH-SHOP-LIVE-01`, `AUTH-ADMIN-LIVE-01`) against an isolated staging environment using real Supabase Auth credentials and strict role/tenant checks.

## Scope

- `AUTH-CUS-LIVE-01`: Customer login, `/my-builds`, `/my-enquiries`
- `AUTH-SHOP-LIVE-01`: Approved Shop Owner login, `/shop/inventory`, `/shop/customers`, `/admin/dashboard` block
- `AUTH-ADMIN-LIVE-01`: Super Admin login, `/admin/settings`, `/admin/reviews`

## Files Inspected

- `tests/e2e/phase36/role-workflows-backend.spec.ts` (lines 1–85)

## Work Performed

1. Verified `AUTH-CUS-LIVE-01`, `AUTH-SHOP-LIVE-01`, and `AUTH-ADMIN-LIVE-01` rely on real browser login submissions (`/login`, `/shop/login`, `/admin/login`), session persistence across route navigations, and server-side RBAC boundaries.
2. Verified CI safety update in `.github/workflows/ci-cd.yml` prevents `QA_*` credentials from running against `main` (production).
3. Evaluated current execution eligibility without staging Supabase credentials.

## Verification Method

- Local `npm run test` & `npx playwright test --workers=1 --reporter=list` in Phase 09 confirmed all 3 live-auth specs skip cleanly with explicit dependency messages rather than silently mocking auth.

## Actual Results

| Test Case | Environment | Status | Reason |
|---|---|---|---|
| `AUTH-CUS-LIVE-01` | Isolated Staging | **BLOCKED** | Staging Supabase + `QA_CUSTOMER_*` not provisioned |
| `AUTH-SHOP-LIVE-01` | Isolated Staging | **BLOCKED** | Staging Supabase + approved `QA_SHOP_*` not provisioned |
| `AUTH-ADMIN-LIVE-01` | Isolated Staging | **BLOCKED** | Staging Supabase + `QA_ADMIN_*` not provisioned |

## Changes Made

- None to auth guards (`src/lib/auth/guards.ts`, RLS policies, or test assertions preserved intact).

## Issues Discovered

- Additional interactive checks (invalid credentials error toast, explicit logout invalidation, and cross-tenant Shop A vs. Shop B denial) can be verified cleanly on staging once `QA_*` accounts + `Shop B` seed exist.

## Remaining Blockers

- Stage 04 staging Supabase provisioning and Stage 05 QA user provisioning.

## Completion Status

**BLOCKED** — Real authentication tests remain blocked until isolated staging Supabase and QA test users are approved and created.
