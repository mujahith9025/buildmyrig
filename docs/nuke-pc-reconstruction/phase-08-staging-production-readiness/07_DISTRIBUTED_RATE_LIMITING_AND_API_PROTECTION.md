# 07 — Distributed Rate Limiting & API Protection

- **Completion Status:** PASS (Upstash Redis REST Client Implemented + Fail-Open Verified Locally; Provisioning Upstash Env Secrets Recommended for Multi-Region Scale)

## Objective
Replace single-instance in-memory rate limiting vulnerability on critical public, auth, search, and submission endpoints with a multi-region distributed rate limiter supporting automatic fail-open resilience.

## Scope
`src/lib/security/rate-limit.ts`, `src/lib/env.ts`, `.env.example`, sensitive API route handlers, `tests/unit/phase8-rate-limit.test.ts`.

## Repository Files Inspected
- `src/lib/security/rate-limit.ts`
- `src/lib/env.ts`
- `.env.example`
- `src/app/api/v1/auth/*.ts`, `search/route.ts`, `enquiries/route.ts`, `shops/route.ts`, `components/route.ts`

## Work Performed
1. Implemented `getServerRateLimitRedisEnv()` in `src/lib/env.ts` with browser-access guard (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` server-only).
2. Implemented atomic `checkDistributedRateLimit` and `enforceDistributedRateLimit` in `src/lib/security/rate-limit.ts` executing single-round-trip Redis `/pipeline` commands (`INCR`, `PEXPIRE NX`, `PTTL`) over `fetch` (`1500ms` abort timeout) with automatic defensive `PEXPIRE` repair when `PTTL === -1`, key segment length capping (`64` chars) to block header-spoof memory inflation, structured `RATE_LIMITED` warnings, and zero extra npm packages.
3. Migrated `auth/login`, `auth/register`, `auth/forgot-password`, `auth/reset-password`, `auth/shop-apply`, `search`, and `enquiries` routes plus public catalog/shop endpoints (`shops`, `components` at `120 req/min`) and `telemetry/vitals` (`30 req/min`) to `await enforceDistributedRateLimit(...)`.
4. Preserved backwards-compatible synchronous `enforceRateLimit` for secondary shop/admin routes.

## Verification Procedure
Executed unit suite `tests/unit/phase8-rate-limit.test.ts` testing bounded key extraction, unconfigured in-memory sliding-window fallback, mocked Upstash REST pipeline `429 RATE_LIMITED` rejection, and fail-open recovery on Upstash `503`/outage.

## Actual Results
- `tests/unit/phase8-rate-limit.test.ts`: **4/4 unit tests passing**.
- Live public APIs (`/api/v1/shops`, `/api/v1/components`, `/api/v1/search`, `/api/v1/telemetry/vitals`) pass rate-limit checks cleanly in Playwright.

## Issues Discovered
If `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` are left unset in Vercel production, the limiter automatically degrades to per-isolate in-memory sliding windows (functional for light load, not globally synchronized across regions).

## Changes Made
- Modified: `src/lib/env.ts`, `src/lib/security/rate-limit.ts`, `.env.example`, and 9 API route handlers (`login`, `register`, `forgot-password`, `reset-password`, `shop-apply`, `search`, `enquiries`, `shops`, `components`).
- Created: `tests/unit/phase8-rate-limit.test.ts`.

## Remaining Limitations
External live Upstash Redis REST endpoint calls were verified against mocked `fetch` unit assertions; provision an active Upstash Redis database and add `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` in Vercel secrets prior to high-traffic launch.
