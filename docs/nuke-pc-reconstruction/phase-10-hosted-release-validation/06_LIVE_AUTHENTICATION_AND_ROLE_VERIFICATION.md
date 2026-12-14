# 06 — Live Authentication & Role Verification (`phase36`)

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 06)  
**Date:** 2026-12-14

## Objective

Execute `tests/e2e/phase36/role-workflows-backend.spec.ts` (`AUTH-CUS-LIVE-01`, `AUTH-SHOP-LIVE-01`, `AUTH-ADMIN-LIVE-01`) inside GitHub Actions Ubuntu CI against live isolated staging Supabase (`buildmyrig-staging`, `izdveqmcwmjuvwgytpoj`).

## Scope

- `AUTH-CUS-LIVE-01`: Customer login (`/login`), `/my-builds`, `/my-enquiries`
- `AUTH-SHOP-LIVE-01`: Approved Shop Owner login (`/shop/login`), `/shop/dashboard`, `/shop/inventory`, `/shop/customers`, `/admin/dashboard` denial
- `AUTH-ADMIN-LIVE-01`: Super Admin login (`/admin/login`), `/admin/dashboard`, `/admin/settings`, `/admin/reviews`

## Files & CI Logs Inspected

- `tests/e2e/phase36/role-workflows-backend.spec.ts`
- GitHub Actions Run `49288500651` Job `151649438859` logs

## Work Performed

1. Updated `tests/e2e/phase36/role-workflows-backend.spec.ts:29` to accept `/my-builds` alongside `/account|/builder|/shops` (matching verified `getRoleLandingPath("CUSTOMER", null) === "/my-builds"`).
2. Observed live execution against `https://izdveqmcwmjuvwgytpoj.supabase.co` in GitHub Actions Run `49288500651`:
   - `AUTH-CUS-LIVE-01`: **PASSED (`8.8s`)** — signed in, landed cleanly on `/my-builds`, verified `/my-builds` and `/my-enquiries` headings without errors.
   - `AUTH-SHOP-LIVE-01`: Signed into `/shop/login` and redirected cleanly to `/shop/dashboard`, then failed strictly on `/shop/inventory` because `listShopInventory()` calls `getSupabaseAdminClient()` (`503 SUPABASE_NOT_CONFIGURED`) without `STAGING_SUPABASE_SERVICE_ROLE_KEY`.
   - `AUTH-ADMIN-LIVE-01`: Signed into `/admin/login`, redirected to `/admin/dashboard`, rendered `/admin/settings` (`Platform Governance & System Settings`), and failed strictly on `/admin/reviews` because `listAdminReviewsForModeration()` calls `getSupabaseAdminClient()` (`503 SUPABASE_NOT_CONFIGURED`) without `STAGING_SUPABASE_SERVICE_ROLE_KEY`.
3. Preserved strict test assertions (`AUTH-SHOP-LIVE-01` and `AUTH-ADMIN-LIVE-01` were NOT skipped or weakened).

## Verification Method

- Direct inspection of GitHub Actions Run `49288500651` job output (`gh run view --job 151649438859 --log-failed`).

## Actual Results

| Test Case | Login & Landing Route | Sub-Page Verification Result | Observed CI Outcome |
|---|---|---|---|
| `AUTH-CUS-LIVE-01` | `/login` -> `/my-builds` (**PASS**) | `/my-builds` + `/my-enquiries` (**PASS**) | **PASS (`8.8s`)** |
| `AUTH-SHOP-LIVE-01` | `/shop/login` -> `/shop/dashboard` (**PASS**) | `/shop/inventory` threw `503` missing `SUPABASE_SERVICE_ROLE_KEY` | **FAIL (Blocked on `STAGING_SUPABASE_SERVICE_ROLE_KEY`)** |
| `AUTH-ADMIN-LIVE-01` | `/admin/login` -> `/admin/dashboard` + `/admin/settings` (**PASS**) | `/admin/reviews` threw `503` missing `SUPABASE_SERVICE_ROLE_KEY` | **FAIL (Blocked on `STAGING_SUPABASE_SERVICE_ROLE_KEY`)** |

## Changes Made

- Updated customer login redirect regex in `tests/e2e/phase36/role-workflows-backend.spec.ts:29` and wired `STAGING_SUPABASE_SERVICE_ROLE_KEY` into `.github/workflows/ci-cd.yml`.

## Issues Discovered

- Privilege-backed SSR routes (`/shop/inventory`, `/admin/reviews`) explicitly depend on `SUPABASE_SERVICE_ROLE_KEY`, which is not yet set in CI secrets or Vercel Preview.

## Remaining Blockers

- Configure `STAGING_SUPABASE_SERVICE_ROLE_KEY` in GitHub Repository Secrets (copied from `buildmyrig-staging` Dashboard -> API Keys) to turn `AUTH-SHOP-LIVE-01` and `AUTH-ADMIN-LIVE-01` green (`99/99`).

## Completion Status

**PARTIAL (`1/3` Live Auth Passing; `2/3` Sign-In & Landing Verified, Privileged Subpages Blocked on `STAGING_SUPABASE_SERVICE_ROLE_KEY`)**
