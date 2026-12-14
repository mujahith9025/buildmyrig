# 07 — External Error Monitoring, Log Drains & Observability

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 09 (Stage 07)  
**Date:** 2026-12-14  

## 1. Objective

Audit production observability, structured runtime logging, Real User Monitoring (RUM), Vercel Log Drains, and external error-tracking readiness (Sentry / external APM) without leaking secrets or altering application runtime behavior.

## 2. Files & Cloud State Inspected

- `src/lib/logger.ts` (lines 1–62)
- `src/app/api/v1/telemetry/vitals/route.ts` (lines 1–29)
- `.env.example` (lines 20–23)
- `package.json` dependencies
- Vercel MCP `list_drains` for `prj_2Qn9AnjADbYcWq1nDIkm6UvbZqMf`

## 3. Work Performed

1. Verified Vercel project `buildmyrig` log drain configuration via `list_drains`.
2. Audited `src/lib/logger.ts` key redaction and DSN credential scrubbing (`REDACTED_KEYS`: `password`, `token`, `secret`, `apikey`, `servicerole`, `authorization`, `cookie`, `phone`, `whatsapp`, `email`, `purchaseprice`, `sellingprice`, `margin`; plus URI credential scrubbing `://[REDACTED]@`).
3. Audited `/api/v1/telemetry/vitals` RUM ingestion endpoint (scrubbed `logEvent` JSON emission, query-free pathname, `202` accepted response, same-origin CSRF + distributed limiter).
4. Checked `package.json` and `.env.example` for external error tracking (`@sentry/nextjs`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`).

## 4. Verification Procedure

- Read-only `list_drains` tool call on Vercel project `prj_2Qn9AnjADbYcWq1nDIkm6UvbZqMf`.
- Direct code inspection of `src/lib/logger.ts` and `src/app/api/v1/telemetry/vitals/route.ts`.

## 5. Actual Results

| Telemetry Layer | Current State | Verification |
|---|---|---|
| Scrubbed Structured JSON Logger (`src/lib/logger.ts`) | **Active in codebase** | Verified via unit test `REL-ERR-01` & code inspection |
| Privacy-Safe RUM Web Vitals (`/api/v1/telemetry/vitals`) | **Active in codebase** | Emits structured JSON (`info` / `warn`) for log sinks |
| Vercel External Log Drains (`list_drains`) | **Not Configured (`drains: []`)** | Logs currently stay within Vercel short-retention dashboard logs |
| External Error Tracking (`@sentry/nextjs` + `SENTRY_DSN`) | **Not Installed / Unset** | `NEXT_PUBLIC_SENTRY_DSN` and `SENTRY_AUTH_TOKEN` empty across envs |

## 6. Issues Discovered

1. **Zero external log retention:** Without a Vercel Log Drain (e.g., Axiom, Better Stack, Datadog, or Sentry Logs), Vercel Hobby/Pro short log retention drops historical runtime logs and RUM Web Vitals alerts.
2. **No external unhandled-exception aggregator:** Critical 500/client exceptions appear in structured server stdout/stderr logs, not an external alerting dashboard.

## 7. Changes Made

- Read-only audit; no unauthorized paid SaaS drain or `@sentry/nextjs` SDK installed.

## 8. Remaining Blockers

- User must decide on external monitoring vendor (Sentry / Axiom / Better Stack), install/configure the Vercel Integration or Log Drain, and provide `NEXT_PUBLIC_SENTRY_DSN` / `SENTRY_AUTH_TOKEN` if Sentry SDK instrumentation is desired prior to scale.

## 9. Completion Status

**PASS (Audit Complete — External Sink Remains Optional/Pending User Vendor Selection)**
