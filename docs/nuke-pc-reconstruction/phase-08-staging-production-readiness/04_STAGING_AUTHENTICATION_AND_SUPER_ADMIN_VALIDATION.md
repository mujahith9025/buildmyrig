# 04 — Staging Authentication & Super Admin Validation

- **Completion Status:** PASS (Infrastructure Verified) / BLOCKED (Staging QA Accounts Unprovisioned)

## Objective
Verify authentication guards, Supabase Auth provisioning state, Super Admin security, and redirect protections without provisioning unauthorized real production admins.

## Scope
`src/proxy.ts`, `src/lib/supabase/middleware.ts`, `src/lib/auth/guards.ts`, `(auth)/*`, hosted Supabase Auth/profiles.

## Repository Files Inspected
- `src/proxy.ts`, `src/lib/supabase/middleware.ts`, `src/lib/auth/guards.ts`, `src/app/auth/callback/route.ts`
- Hosted `public.profiles` role breakdown via aggregate SQL query (no personal emails/tokens extracted)

## Work Performed
Verified middleware redirects across customer, shop, and admin routes, inspected server-side role/shop approval enforcement, and checked live hosted `public.profiles` role distribution.

## Verification Procedure
Ran automated unauthenticated & negative RBAC Playwright specs (`phase12-auth.spec.ts`, `phase13-admin.spec.ts`, `phase36/role-rbac-negative.spec.ts`, `phase37-security.spec.ts`) and read-only SQL count on `public.profiles`.

## Actual Results
- **Live Hosted `public.profiles`:** `SUPER_ADMIN` (`ACTIVE`, count: `1`); Customer (`0`); Shop Owner (`0`). Zero unauthorized admin privileges exist.
- **Route & API Protection:** `NEG-RBAC-01` and `NEG-API-01` verify `307` redirects (`/account`, `/my-builds`, `/my-enquiries`, `/notifications` -> `/login`; `/shop/*` -> `/shop/login`; `/admin/*` -> `/admin/login`) with `X-Robots-Tag: noindex, nofollow, noarchive` and CSRF origin rejection.
- **Admin Sign-Up Restriction:** `/register` creates `CUSTOMER` profiles only (`assertNoPrivilegedKeys` rejects spoofed `role` keys).

## Issues Discovered
- Supabase `auth_leaked_password_protection` warning active in Supabase Auth security advisor.
- Isolated staging QA accounts (`QA_CUSTOMER_*`, `QA_SHOP_*`, `QA_ADMIN_*`) do not exist in `lcaavwhxeggboivzkhni` yet and cannot be safely created without an isolated staging branch or explicit user approval.

## Changes Made
None to auth logic (existing enforcement verified intact).

## Remaining Limitations
Interactive sign-in/password-reset flows against live Supabase Auth depend on provisioning designated non-production QA test credentials (`QA_CUSTOMER_*`, `QA_SHOP_*`, `QA_ADMIN_*`).
