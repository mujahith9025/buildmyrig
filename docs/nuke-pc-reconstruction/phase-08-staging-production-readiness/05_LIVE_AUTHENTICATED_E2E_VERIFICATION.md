# 05 — Live Authenticated End-to-End Verification

- **Completion Status:** BLOCKED (Missing Staging Supabase Branch & QA Test Credentials)

## Objective
Execute the three skipped Phase 07 live-authentication E2E specs (`AUTH-CUS-LIVE-01`, `AUTH-SHOP-LIVE-01`, `AUTH-ADMIN-LIVE-01`) cleanly without mocking or bypassing real authorization.

## Scope
`tests/e2e/phase36/role-workflows-backend.spec.ts`.

## Repository Files Inspected
- `tests/e2e/phase36/role-workflows-backend.spec.ts`
- `tests/e2e/phase36/role-rbac-negative.spec.ts`
- `tests/e2e/phase36/customer-journeys.spec.ts`

## Work Performed
Audited test skip conditions (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `QA_CUSTOMER_*`, `QA_SHOP_*`, `QA_ADMIN_*`), verified local `.env.local` absence and live DB zero-QA-user state (`0` customer / `0` shop owner users), and executed the Playwright suite honestly preserving the skip gates.

## Verification Procedure
Ran `npm run test:e2e -- --workers=1` and verified negative RBAC (`role-rbac-negative.spec.ts` PASSED) alongside skipped status of the `3` live-auth tests.

## Actual Results

| Test ID | Workflow | Status | Exact Reason |
|---|---|---|---|
| `AUTH-CUS-LIVE-01` | Customer login, saved builds, enquiry history, logout | **BLOCKED (Skipped cleanly)** | `NEXT_PUBLIC_SUPABASE_*` & `QA_CUSTOMER_EMAIL/PASSWORD` not configured locally |
| `AUTH-SHOP-LIVE-01` | Approved Shop Owner login, dashboard, inventory, isolation | **BLOCKED (Skipped cleanly)** | `NEXT_PUBLIC_SUPABASE_*` & `QA_SHOP_EMAIL/PASSWORD` not configured locally |
| `AUTH-ADMIN-LIVE-01` | Super Admin login, governance, catalogue, analytics | **BLOCKED (Skipped cleanly)** | `NEXT_PUBLIC_SUPABASE_*` & `QA_ADMIN_EMAIL/PASSWORD` not configured locally |

## Issues Discovered
Live staging Supabase branch & dedicated QA accounts (`CUSTOMER`, approved `SHOP_OWNER`, staging `SUPER_ADMIN`) must be provisioned outside production data before these 3 specs can execute in CI (`ci-cd.yml` lines 88–93 already map these secrets).

## Changes Made
Zero authentication bypasses introduced; live-auth tests preserve real PostgreSQL + Supabase Auth requirements.

## Remaining Limitations
Live two-shop cross-tenant browser verification (`Shop A` vs `Shop B`) remains blocked until staging test accounts exist.
