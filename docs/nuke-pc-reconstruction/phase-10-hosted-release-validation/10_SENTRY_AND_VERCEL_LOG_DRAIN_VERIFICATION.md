# 10 — Sentry & Vercel Log Drain Verification

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 10)  
**Date:** 2026-12-14

## Objective

Establish zero-cost error monitoring compatible with Vercel Hobby (\$0/mo) after confirming Vercel Log Drains require Vercel Pro/Enterprise, wire `@sentry/nextjs` with strict PII/commercial-price scrubbing, and verify CSP compliance on live Preview.

## Scope

- `package.json` (`@sentry/nextjs@11.27.0`), `next.config.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`, `src/instrumentation.ts`, `src/instrumentation-client.ts`, `src/lib/observability/sentry-scrub.ts`, `src/app/global-error.tsx`, `src/lib/api/response.ts`
- `tests/unit/phase10-sentry-scrub.test.ts`

## Work Performed

1. Verified Vercel Hobby limitation directly (`Missing Prerequisites: Log Drains Pro / Enterprise` when attempting Axiom integration).
2. Adopted User-Approved **Sentry Free Tier (Developer Plan)** inside org `mujahith` / project `buildmyrig`:
   - Stored `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN` (`Sensitive`), `SENTRY_ORG=mujahith`, and `SENTRY_PROJECT=buildmyrig` across `production`, `preview`, and `development` in Vercel.
   - Installed `@sentry/nextjs@11.27.0` (`0` npm audit vulnerabilities), configured server/edge/client initialization, `onRequestError`, `global-error.tsx`, and `withApiHandler` 500 capture.
   - Added `scrubSentryEvent` (`beforeSend`) reusing `scrubRecord` to strip emails, phone/WhatsApp numbers, auth headers, cookies, DB credentials, and shop commercial prices (`purchase_price_paise`, `selling_price`, `margin`).
   - Updated `next.config.ts` CSP dynamically (`resolveSentryIngestOrigin`) and wrapped with `withSentryConfig` (`@sentry/nextjs/config`).

## Verification Method

- Unit test (`tests/unit/phase10-sentry-scrub.test.ts`), `npm run typecheck`, `npm run lint`, `npm run build`, GitHub Actions Run `49306284427` (`131/131` Vitest, `99/99` Chromium E2E, `6/6` Cross-Browser), and live Preview `dpl_8mMemj7MzMWTqLdy8aAQf6JsFcJJ` `/api/v1/health` CSP header check.

## Actual Results

| Monitoring Component | Status | Notes |
|---|---|---|
| Vercel Log Drain (`drains: []`) | **NOT APPLICABLE (Vercel Hobby)** | Requires Vercel Pro (\$20/mo/seat); deferred cleanly |
| **Sentry Free Tier (`@sentry/nextjs@11.27.0`)** | **PASS** | Built, `beforeSend` scrubbing tested, CSP verified live (`https://o4512600291016704.ingest.us.sentry.io`) |
| **Built-in Scrubbed JSON Logs + `/api/v1/health` + Web Vitals** | **PASS** | Preserved intact |

## Completion Status

**PASS** — Sentry Free Tier telemetry and PII/price scrubbing active and verified on Preview (`dpl_8mMemj7MzMWTqLdy8aAQf6JsFcJJ`).
