# 10 — Sentry & Vercel Log Drain Verification

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 10)  
**Date:** 2026-12-14

## Objective

Verify BuildMyRig's built-in scrubbed structured JSON logger, request correlation IDs, `/api/v1/health`, and Web Vitals endpoint alongside external Vercel Log Drain / Sentry integration status.

## Scope

- `src/lib/logger.ts`, `src/app/api/v1/health/route.ts`, `src/app/api/v1/telemetry/vitals/route.ts`, Vercel `list_drains`

## Cloud State & Endpoints Inspected

- `vercel-plugin_vercel` `list_drains` (`drains: []`)
- Live Preview `/api/v1/health` (`200 OK` on `dpl_64iWB86y4mGY2cdck3QuiaDo3qQD`)

## Work Performed

1. Verified `GET /api/v1/health` on live Vercel Preview (`dpl_64iWB86y4mGY2cdck3QuiaDo3qQD`, commit `1065ff6`) returns `200 OK` with `requestId` correlation metadata and zero credential leaks.
2. Verified `POST /api/v1/telemetry/vitals` schema validation and `"fail-open-local"` rate limiting (`tests/unit/phase8-telemetry.test.ts` `2/2` passing in CI run `49288500651`).
3. Checked Vercel Log Drains (`list_drains`) and `package.json`: `drains: []`, no `@sentry/nextjs`, and no external collector endpoint/token supplied.

## Verification Method

- Live Preview HTTP fetch via `web_fetch_vercel_url`, CI unit tests (`phase8-telemetry.test.ts`), and `list_drains` MCP check.

## Actual Results

| Observability Component | Status | Notes |
|---|---|---|
| Scrubbed JSON logger + `requestId` + `/api/v1/health` + RUM Vitals | **PASS** | Active in codebase and verified live on Preview |
| Vercel Log Drain (`list_drains`) / Sentry (`@sentry/nextjs`) | **NOT VERIFIED / BLOCKED** | `drains: []`; requires external sink URL / DSN |

## Changes Made

- Zero unconfigured monitoring packages or dummy drains added.

## Issues Discovered

- Genuine external tooling blocker: attaching a Vercel Log Drain requires an external collector URL (e.g., Axiom or Better Stack) or Sentry DSN not yet provisioned by the user.

## Remaining Blockers

- Connect a Vercel Log Drain endpoint (or configure `@sentry/nextjs` + `NEXT_PUBLIC_SENTRY_DSN` / `SENTRY_AUTH_TOKEN`) prior to production launch.

## Completion Status

**NOT VERIFIED (Built-in Logging & Health PASS; External Log Drain / Sentry Unconfigured)**
