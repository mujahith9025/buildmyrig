# 10 — Sentry & Vercel Log Drain Verification

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 10)  
**Date:** 2026-12-14  

## Objective

Evaluate external production error monitoring and log retention (Sentry, Vercel Log Drain) alongside BuildMyRig's built-in structured JSON logger, request IDs, error boundaries, and RUM Web Vitals endpoint without installing unapproved paid dependencies.

## Scope

- `src/lib/logger.ts`, `src/app/api/v1/health/route.ts`, `src/app/api/v1/telemetry/vitals/route.ts`, React error boundaries (`src/app/(admin)/error.tsx`, `src/app/(shop)/error.tsx`), Vercel `list_drains`.

## Files & Cloud State Inspected

- `src/lib/logger.ts` (lines 1–62)
- `src/app/api/v1/health/route.ts` (lines 1–7)
- `src/app/api/v1/telemetry/vitals/route.ts` (lines 1–29)
- `package.json`
- Vercel `list_drains` (`drains: []`)

## Work Performed

1. Verified built-in observability stack already active in codebase:
   - Structured JSON logging (`logEvent`) with automated PII & commercial-field redaction (`REDACTED_KEYS` + URI password scrubbing `://[REDACTED]@`).
   - API request correlation IDs (`requestId` in `withApiHandler` JSON envelopes and logs).
   - Safe health endpoint (`GET /api/v1/health`) and cookie-free Core Web Vitals ingestion (`POST /api/v1/telemetry/vitals`).
2. Verified Vercel project `buildmyrig` currently has `drains: []` (zero external log drains) and `package.json` does not include `@sentry/nextjs`.
3. Evaluated immediate launch need vs. external add-on:
   - **Recommended lightweight option (\$0 free tiers exist):** Attach a Vercel Log Drain (e.g., Axiom or Better Stack free tier) without adding any client JS bundle overhead or third-party SDK dependencies, capturing both unhandled API error JSON logs and `RUM Core Web Vital recorded` events off-platform.
   - **Full APM option:** Add `@sentry/nextjs` + `NEXT_PUBLIC_SENTRY_DSN` + `SENTRY_AUTH_TOKEN` (requires explicit approval for dependency addition, source-map upload setup, and PII scrubbing `beforeSend` hook).

## Verification Method

- Direct code inspection + Vercel `list_drains` MCP verification.

## Actual Results

- Built-in scrubbed structured logging + health + RUM APIs: **Active in codebase**.
- External Log Drain (`list_drains`) & Sentry (`@sentry/nextjs`): **Not configured (`drains: []`, `NEXT_PUBLIC_SENTRY_DSN` unset)**.

## Changes Made

- Zero packages installed and zero paid SaaS drains attached without approval.

## Issues Discovered

- Without a Vercel Log Drain, Vercel deployment logs expire quickly after the short free/dashboard window, preventing historical root-cause tracing across incidents.

## Remaining Blockers

- User selection & approval: attach a Vercel Log Drain (recommended low-overhead path) and/or approve adding `@sentry/nextjs` + DSN secrets.

## Completion Status

**NOT VERIFIED (External Monitoring Unconfigured — Documented Operational Dependency)**
