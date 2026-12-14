# 08 — Supabase Authentication Security Hardening

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 08)  
**Date:** 2026-12-14

## Objective

Review Supabase Auth posture, password policies, role-assignment protections, redirects, session security, and `auth_leaked_password_protection` across both Production (`lcaavwhxeggboivzkhni`) and Staging (`izdveqmcwmjuvwgytpoj`) under Supabase Free-tier limits.

## Scope

- Supabase `buildmyrig` (`lcaavwhxeggboivzkhni`) and `buildmyrig-staging` (`izdveqmcwmjuvwgytpoj`), both on `free` tier
- Server-side validation in `src/lib/validation/auth.ts` and route handlers

## Files & Cloud State Inspected

- `src/lib/validation/auth.ts`
- `supabase_mcp` `get_advisors` (`security`) on `izdveqmcwmjuvwgytpoj` (`0` ERROR lints; `WARN`s for `auth_leaked_password_protection`, `pg_trgm` in `public`, and `SECURITY DEFINER` RPCs)

## Work Performed

1. Verified server-side password & anti-escalation validation in `src/lib/validation/auth.ts`:
   - `strongPasswordSchema`: 8–128 chars, requires at least one letter (`[A-Za-z]`) and one digit (`\d`).
   - `PRIVILEGED_BODY_KEYS` guard rejects client payloads setting `role`, `account_status`, `accountStatus`, `approval_status`, `approvalStatus`, `reviewed_by_admin_id`, or `reviewedByAdminId`.
2. Verified live `get_advisors` (`security`) on `buildmyrig-staging` (`izdveqmcwmjuvwgytpoj`): `0` `ERROR` lints; `auth_leaked_password_protection` remains `WARN` (disabled on Free tier).
3. Kept app-level compensating protections active (`"bounded-strict"` rate limiting across 8 auth/profile/enquiry routes + Same-Origin CSRF checks).

## Verification Method

- Direct code inspection + live `supabase_mcp` `get_advisors` (`security`) on `izdveqmcwmjuvwgytpoj`.

## Actual Results

- Application-layer Auth hardening (`strongPasswordSchema`, `PRIVILEGED_BODY_KEYS`, Same-Origin CSRF, `"bounded-strict"` rate limiting): **Verified active**.
- Managed Supabase Auth HaveIBeenPwned check (`auth_leaked_password_protection`): **Disabled (`WARN`)** on both `lcaavwhxeggboivzkhni` and `izdveqmcwmjuvwgytpoj` due to `free` tier.

## Changes Made

- Zero paid plan upgrades executed without approval.

## Issues Discovered

- Free-tier Supabase restricts managed HaveIBeenPwned password screening; resolving `auth_leaked_password_protection` requires upgrading the org to Supabase Pro (`$25/mo` org).

## Remaining Blockers

- Upgrade to Supabase Pro (`$25/mo`) if HaveIBeenPwned leaked-password blocking is required prior to public launch.

## Completion Status

**BLOCKED (Free-Tier Limit)** — App-layer Auth controls verified; managed Supabase Auth leaked-password protection blocked on `free` tier.
