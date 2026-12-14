# 06 — Distributed Rate-Limiter Failure Policies & Hardening

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 09 (Stage 06)  
**Date:** 2026-12-14  

## 1. Objective

Critically review and remediate the unconditional fail-open behavior in `checkDistributedRateLimit` so that high-risk authentication, account-mutation, and public enquiry endpoints do not lose brute-force protection across serverless isolates if a configured Upstash Redis instance experiences an outage.

## 2. Files Inspected

- `src/lib/security/rate-limit.ts`
- `tests/unit/phase8-rate-limit.test.ts`
- `src/app/api/v1/auth/login/route.ts`
- `src/app/api/v1/auth/register/route.ts`
- `src/app/api/v1/auth/forgot-password/route.ts`
- `src/app/api/v1/auth/reset-password/route.ts`
- `src/app/api/v1/auth/change-password/route.ts`
- `src/app/api/v1/auth/shop-apply/route.ts`
- `src/app/api/v1/profile/deactivate/route.ts`
- `src/app/api/v1/enquiries/route.ts`
- Read-only/public rate-limited endpoints (`src/app/api/v1/search/route.ts`, `shops/route.ts`, `components/route.ts`, `telemetry/vitals/route.ts`)

## 3. Work Performed

1. Introduced explicit `RateLimitFailPolicy = "fail-open-local" | "bounded-strict" | "fail-closed"` in `src/lib/security/rate-limit.ts`.
2. Preserved clean unconfigured behavior (`!restUrl || !restToken`): falls back cleanly to standard `checkRateLimit` so local dev, unit tests, and initial staging environments work identically.
3. Implemented tiered outage handling when Upstash IS configured (`restUrl && restToken`) but fails or returns non-OK HTTP status:
   - `"fail-open-local"` (default): falls back to local sliding-window limiter with nominal `maxRequests`. Preserved for public read/telemetry routes (`/api/v1/search`, `/api/v1/shops`, `/api/v1/components`, `/api/v1/telemetry/vitals`) to protect availability.
   - `"bounded-strict"`: tightens local per-isolate allowance to `Math.max(1, Math.min(maxRequests, Math.ceil(maxRequests / 3)))` (e.g., `10 -> 4`, `5 -> 2`, `20 -> 7`). Mitigates multi-isolate brute-force amplification during Redis outages without causing total login/recovery blackouts for legitimate users.
   - `"fail-closed"`: rejects immediately (`allowed: false`, `retryAfterSeconds: 30`, `backend: "fail-closed"`) for extreme high-sensitivity actions when explicitly requested.
4. Upgraded 8 high-risk routes to `{ failPolicy: "bounded-strict" }`:
   - `POST /api/v1/auth/login`
   - `POST /api/v1/auth/register`
   - `POST /api/v1/auth/forgot-password`
   - `POST /api/v1/auth/reset-password`
   - `POST /api/v1/auth/change-password` (also migrated from local `enforceRateLimit` to `enforceDistributedRateLimit`)
   - `POST /api/v1/auth/shop-apply`
   - `POST /api/v1/profile/deactivate` (also migrated from local `enforceRateLimit` to `enforceDistributedRateLimit`)
   - `POST /api/v1/enquiries`
5. Added unit tests in `tests/unit/phase8-rate-limit.test.ts` validating both `"bounded-strict"` (`10 -> 4` cutoff -> `429 RATE_LIMITED`) and `"fail-closed"` immediate rejection under simulated Upstash HTTP 503 outage.

## 4. Verification Procedure

- Executed `npm run typecheck`, `npm run lint`, and `npm run test` (`vitest run`).

## 5. Actual Results

- `tests/unit/phase8-rate-limit.test.ts`: **6/6 tests passing** (4 baseline + 2 new outage policy tests).
- Full Vitest unit suite: **32/32 files (`130/130` tests) passing**.
- TypeScript and ESLint passed with 0 errors.

## 6. Issues Discovered

- Notice `src/app/api/v1/auth/change-password/route.ts` and `src/app/api/v1/profile/deactivate/route.ts` were previously using process-local `enforceRateLimit` rather than `enforceDistributedRateLimit`; both were upgraded cleanly to distributed + `"bounded-strict"`.

## 7. Changes Made

- Edited `src/lib/security/rate-limit.ts`.
- Edited 8 API route handlers (`login`, `register`, `forgot-password`, `reset-password`, `change-password`, `shop-apply`, `profile/deactivate`, `enquiries`).
- Expanded `tests/unit/phase8-rate-limit.test.ts`.

## 8. Remaining Blockers

- Live Upstash credentials (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) are not yet provisioned in Vercel Preview/Production, so multi-region Redis execution currently uses unit-tested HTTP pipeline mocks and defaults to local sliding-window until provisioned.

## 9. Completion Status

**PASS** — Code, route wiring, and automated unit tests complete and passing (`130/130`). Live Redis verification pending user Upstash provisioning.
