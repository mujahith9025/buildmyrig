# 10 — Real User Monitoring (RUM) & Core Web Vitals

- **Completion Status:** PASS (Privacy-Safe Production RUM Pipeline Implemented & Verified; Live Field Data Awaits Post-Release Traffic)

## Objective
Implement a cookie-free, PII-safe Real User Monitoring reporter capturing LCP, INP, CLS, FCP, and TTFB segmented by route and device class (`mobile`, `tablet`, `desktop`).

## Scope
`src/lib/validation/telemetry.ts`, `src/app/api/v1/telemetry/vitals/route.ts`, `src/components/shared/web-vitals-observer.tsx`, `src/app/layout.tsx`, `tests/unit/phase8-telemetry.test.ts`, `tests/e2e/phase8-readiness-qa.spec.ts`.

## Repository Files Inspected
- `src/app/layout.tsx`
- `next.config.ts` (CSP `connect-src 'self'`)

## Work Performed
1. Built `src/lib/validation/telemetry.ts` providing strict Zod validation (`webVitalTelemetrySchema`, rejecting query strings, UUID leaks, and unknown fields), UUID scrubbing (`sanitizeRoutePathname`), and `mobile`/`tablet`/`desktop` device classification.
2. Created `POST /api/v1/telemetry/vitals` enforced by `assertSameOrigin`, distributed rate limiting (`30/min`), and severity-aware JSON logging (`rating === "poor"` logs `"warn"` cleanly).
3. Added client component `<WebVitalsObserver />` (`useReportWebVitals` from `next/web-vitals`) in `src/app/layout.tsx`, active strictly in non-localhost production builds via same-origin `navigator.sendBeacon`.
4. Added Vitest (`phase8-telemetry.test.ts`) and Playwright API E2E (`phase8-readiness-qa.spec.ts`) coverage.

## Verification Procedure
Verified unit validation rules (`2/2` tests pass) and live HTTP `POST /api/v1/telemetry/vitals` behavior (`403` cross-origin rejection, `400` query-string PII rejection, `202 accepted` valid sample).

## Actual Results
- **Targets Maintained (Local Lab Baseline):** LCP `80ms–216ms` (`<= 2.5s`), INP proxy `24.9ms–26.9ms` (`<= 200ms`), CLS `0` (`<= 0.1`), zero cookies added, zero CSP relaxations required.
- **Field Data Status:** `NOT VERIFIED IN FIELD` until production traffic flows through Vercel after Phase 08 approval.

## Issues Discovered
None. Telemetry beacons stay silent on `localhost`/`127.0.0.1` so automated E2E runs remain noise-free.

## Changes Made
Created `src/lib/validation/telemetry.ts`, `src/app/api/v1/telemetry/vitals/route.ts`, `src/components/shared/web-vitals-observer.tsx`, `tests/unit/phase8-telemetry.test.ts`; updated `src/app/layout.tsx`.

## Remaining Limitations
No real-user field sample percentiles (`p75`) exist prior to production traffic launch.
