# 09 — Upstash Redis Provisioning & Runtime Verification

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 09)  
**Date:** 2026-12-14

## Objective

Verify the distributed rate-limiter implementation, outage policy distinctions (`"bounded-strict"`, `"fail-closed"`, `"fail-open-local"`), live Upstash Redis provisioning on Vercel, and runtime behavior on Preview.

## Scope

- `src/lib/security/rate-limit.ts`, `src/lib/env.ts`, `tests/unit/phase8-rate-limit.test.ts`
- Vercel environment variables (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`)

## Work Performed

1. Verified Upstash Redis REST credentials (`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`) provisioned and stored as **Sensitive** across `production`, `preview`, and `development` in Vercel project `buildmyrig`.
2. Triggered Preview redeploy `dpl_Ca1sUamo2WbcNtBrD7kAEE5q416g` and verified live `/api/v1/search?q=Ryzen` (`200 OK`) alongside clean `get_runtime_logs` (zero fallback errors).
3. Re-verified `tests/unit/phase8-rate-limit.test.ts` (`6/6` tests passing in GitHub Actions Run `49306284427`).

## Actual Results

| Dimension | Current State | Verification |
|---|---|---|
| **Code & Outage Policies** | `"bounded-strict"` (8 sensitive routes), `"fail-open-local"` (4 public/telemetry routes), `"fail-closed"` | **PASS** (`6/6` Vitest specs) |
| **Vercel Runtime Secret Provisioning** | `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` (`Sensitive`) across Prod/Preview/Dev | **PASS** (`filter_project_envs`) |
| **Live Preview Runtime Check** | `/api/v1/search?q=Ryzen` `200 OK`, zero fallback/error runtime logs (`dpl_Ca1sUamo2WbcNtBrD7kAEE5q416g`) | **PASS** |

## Completion Status

**PASS** — Distributed Upstash Redis rate limiting provisioned and verified live across Vercel environments.
