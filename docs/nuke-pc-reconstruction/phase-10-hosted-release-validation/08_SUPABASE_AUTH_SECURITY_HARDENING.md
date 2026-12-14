# 08 — Supabase Authentication Security Hardening

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 08)  
**Date:** 2026-12-14  

## Objective

Review Supabase Auth posture, password policies, role-assignment protections, redirects, session security, and the `auth_leaked_password_protection` warning under actual Supabase Free-tier limits.

## Scope

- Supabase `buildmyrig` (`lcaavwhxeggboivzkhni`) security advisors and org plan tier (`free`).
- Server-side validation in `src/lib/validation/auth.ts` and route handlers.

## Files Inspected

- `src/lib/validation/auth.ts` (lines 1–50)
- Live Supabase security advisors (`auth_leaked_password_protection`)

## Work Performed

1. Verified server-side password & anti-escalation validation in `src/lib/validation/auth.ts`:
   - `strongPasswordSchema`: 8–128 chars, enforces at least one letter (`[A-Za-z]`) and one digit (`\d`).
   - `PRIVILEGED_BODY_KEYS` check rejects client attempts to pass `role`, `account_status`, `accountStatus`, `approval_status`, `approvalStatus`, `reviewed_by_admin_id`, or `reviewedByAdminId`.
2. Verified live Supabase Auth security lint `auth_leaked_password_protection` (`WARN`): HaveIBeenPwned compromised-password checks are currently disabled in Supabase Auth.
3. Evaluated Free-tier restriction vs. Pro upgrade and app-level compensating controls (rate-limiting on `/api/v1/auth/login`, `/register`, `/forgot-password`, `/reset-password`, `/change-password` with `"bounded-strict"` outage policy + server-side Zod length/character rules).

## Verification Method

- Inspected `src/lib/validation/auth.ts` and read-only Supabase `get_advisors` (`security`).

## Actual Results

- Application-layer Auth hardening (`strongPasswordSchema`, `PRIVILEGED_BODY_KEYS`, Same-Origin CSRF checks, `"bounded-strict"` rate limiting): **Verified active**.
- Managed Supabase Auth HaveIBeenPwned check (`auth_leaked_password_protection`): **Disabled (`WARN`)** — requires Supabase Pro plan / dashboard Auth toggle where supported.

## Changes Made

- Zero paid plan upgrades or external Auth config mutations applied without user approval.

## Issues Discovered

- Free-tier Supabase org (`mujahith9025's Org`) restricts Auth Leaked Password Protection; compensating application controls reduce brute-force risk, but breached-password screening itself requires Pro upgrade (or external compromised-password lookup if specifically approved).

## Remaining Blockers

- User decision on upgrading `mujahith9025's Org` to Supabase Pro (\$25/mo org) and enabling HaveIBeenPwned Leaked Password Protection + configuring staging redirect URLs (`https://*-projects-f4ef.vercel.app/**`).

## Completion Status

**BLOCKED** — App-layer Auth validation verified; managed Supabase Auth leaked-password protection awaits plan/dashboard approval.
