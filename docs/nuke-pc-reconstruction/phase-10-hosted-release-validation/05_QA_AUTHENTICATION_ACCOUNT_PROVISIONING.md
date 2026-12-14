# 05 — QA Authentication Account Provisioning

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 05)  
**Date:** 2026-12-14  

## Objective

Identify exact authentication environment variables, database role/ownership prerequisites, and a least-privilege provisioning/cleanup procedure for dedicated non-production QA accounts (`CUSTOMER`, `SHOP_OWNER`, `SUPER_ADMIN`) in isolated staging.

## Scope

- `tests/e2e/phase36/role-workflows-backend.spec.ts`
- `.env.example`
- `supabase/migrations/0002_phase12_auth_profiles_rls.sql` & `0004_phase14_shops_storage_membership.sql`

## Files Inspected

- `tests/e2e/phase36/role-workflows-backend.spec.ts` (lines 1–85)
- `.env.example` (lines 32–40)
- `supabase/migrations/0002_phase12_auth_profiles_rls.sql` (lines 1–80)
- `supabase/migrations/0004_phase14_shops_storage_membership.sql` (lines 17–80)

## Work Performed

1. Verified exact required environment variable names from `tests/e2e/phase36/role-workflows-backend.spec.ts`:
   - `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` (pointed to Staging ONLY)
   - `QA_CUSTOMER_EMAIL` & `QA_CUSTOMER_PASSWORD`
   - `QA_SHOP_EMAIL` & `QA_SHOP_PASSWORD`
   - `QA_ADMIN_EMAIL` & `QA_ADMIN_PASSWORD`
2. Verified PostgreSQL schema & RLS prerequisites from migrations `0002` and `0004`:
   - `QA_CUSTOMER`: `profiles.role = 'CUSTOMER'`, `account_status = 'ACTIVE'`.
   - `QA_SHOP`: `profiles.role = 'SHOP_OWNER'`, `account_status = 'ACTIVE'`, plus an owned `public.shops` row (`owner_user_id = qa_shop_uid`, `approval_status = 'APPROVED'`, `is_active = TRUE`, `deleted_at IS NULL`) and an `OWNER` row in `public.shop_members` (`is_active = TRUE`).
   - `QA_ADMIN`: `profiles.role = 'SUPER_ADMIN'`, `account_status = 'ACTIVE'` (**strictly provisioned in staging DB only, never in production**).
   - Seed isolation data: at least 2 approved staging categories + components, plus a second synthetic shop (`Shop B`) owned by a separate synthetic UUID for cross-tenant isolation testing.
3. Confirmed CI secret isolation in `.github/workflows/ci-cd.yml`: `QA_*` secrets are injected ONLY when `github.ref != 'refs/heads/main'`.

## Proposed Provisioning Procedure (Type B — Execute Only After Staging DB Approval)

1. Use `supabase.auth.admin.createUser` (via staging `SUPABASE_SERVICE_ROLE_KEY` in a one-off, non-committed local/CI run) with generated random 24-char passwords for synthetic `.invalid` / dedicated non-prod addresses (`qa-customer@staging.buildmyrig.test`, `qa-shop@staging.buildmyrig.test`, `qa-admin@staging.buildmyrig.test`).
2. Promote roles (`SHOP_OWNER`, `SUPER_ADMIN`) exclusively inside the **staging** `public.profiles` table and seed owned `shops` + `shop_members` + synthetic `Shop B` + 2 sample components.
3. Store passwords ONLY in GitHub Actions **`staging` Environment Secrets** (never printed to stdout, never committed to git or `.env.example`).
4. **Cleanup & Lifecycle:** Rotate QA passwords quarterly or delete/ban staging QA users before any external staging demo; never link QA emails to real customer data or WhatsApp numbers (use synthetic test numbers like `+910000000001`).

## Verification Method

- Direct inspection of `tests/e2e/phase36/role-workflows-backend.spec.ts` predicates and `0002`/`0004` SQL policies.

## Actual Results

- Exact 6 secret keys + 2 staging Supabase keys confirmed.
- Live accounts not created yet (Type B approval-gated; no isolated staging DB provisioned yet).

## Changes Made

- Zero QA users created in production or external environments.

## Issues Discovered

- None in test fixture definitions (`phase36/role-workflows-backend.spec.ts` cleanly checks all 6 env vars).

## Remaining Blockers

- Requires approved isolated staging Supabase instance + explicit user approval to create staging QA accounts and store `QA_*` GitHub environment secrets.

## Completion Status

**BLOCKED** — Provisioning playbook and least-privilege rules ready; creation awaits staging Supabase & explicit approval.
