# 09 — Upstash Redis Provisioning & Runtime Verification

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 09)  
**Date:** 2026-12-14  

## Objective

Verify the distributed rate-limiter implementation, outage policy distinctions (`"bounded-strict"`, `"fail-closed"`, `"fail-open-local"`), atomic Redis REST pipeline behavior, TTL repair, structured scrubbed logging, and external Upstash provisioning prerequisites.

## Scope

- `src/lib/security/rate-limit.ts`
- `tests/unit/phase8-rate-limit.test.ts`
- All 8 `"bounded-strict"` mutation routes + 4 `"fail-open-local"` public/telemetry routes
- Vercel environment variables (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`)

## Files Inspected

- `src/lib/security/rate-limit.ts`
- `tests/unit/phase8-rate-limit.test.ts`
- `vercel-plugin_vercel` `filter_project_envs`

## Work Performed

1. Verified Upstash REST `/pipeline` atomic sequence in `src/lib/security/rate-limit.ts`: `INCR` -> `PEXPIRE ... NX` -> `PTTL`, plus defensive TTL repair (`pttl === -1`) and `1500ms` timeout (`AbortSignal.timeout`).
2. Verified all three failure modes in `src/lib/security/rate-limit.ts`:
   - `"bounded-strict"` (applied to 8 sensitive auth/profile/enquiry routes): caps local fallback to `Math.max(1, Math.min(maxRequests, Math.ceil(maxRequests / 3)))` during configured Upstash outages.
   - `"fail-open-local"` (applied to `/api/v1/search`, `/api/v1/shops`, `/api/v1/components`, `/api/v1/telemetry/vitals`): preserves read/telemetry availability using `maxRequests`.
   - `"fail-closed"` (available & unit-tested): rejects immediately with `retryAfterSeconds: 30`.
3. Verified key sanitization (`sanitizeRateLimitSegment`, bounded segment length) and secret safety (URL/token never logged in `logEvent`).
4. Confirmed `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are absent in Vercel `preview` and `production`.

## Verification Method

- Unit test execution (`tests/unit/phase8-rate-limit.test.ts`: **6/6 passing** via simulated Upstash pipeline and HTTP 503 outage mocks).
- Vercel `filter_project_envs` check confirming runtime env parity.

## Actual Results

| Dimension | Current State | Verification |
|---|---|---|
| Code & Outage Policies | Implemented (`fail-open-local`, `bounded-strict`, `fail-closed`) | **PASS** (`6/6` Vitest specs) |
| Hosted Upstash Redis Instance | **Unprovisioned (`UPSTASH_REDIS_REST_*` unset)** | **BLOCKED** (Requires user Upstash account/DB approval) |

## Changes Made

- Preserved Phase 09 policy distinctions; no external Upstash account or paid DB provisioned without approval.

## Issues Discovered

- Until Upstash Redis credentials are provisioned on Vercel (`preview` and `production`), multi-instance serverless deployments use per-isolate in-memory sliding windows instead of cross-region Redis counters.

## Remaining Blockers

- User approval to create an Upstash Redis database (Free tier available for initial testing) and store `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` as Vercel server secrets.

## Completion Status

**BLOCKED (External Provisioning)** — Code implementation & unit verification PASS; live Upstash runtime verification blocked pending user provisioning.
