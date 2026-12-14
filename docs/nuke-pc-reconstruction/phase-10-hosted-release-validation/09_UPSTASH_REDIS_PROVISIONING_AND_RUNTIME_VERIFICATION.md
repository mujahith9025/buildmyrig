# 09 — Upstash Redis Provisioning & Runtime Verification

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 09)  
**Date:** 2026-12-14

## Objective

Verify the distributed rate-limiter implementation, outage policy distinctions (`"bounded-strict"`, `"fail-closed"`, `"fail-open-local"`), atomic Redis REST pipeline behavior, and external Upstash provisioning status across Section 4 automation checks.

## Scope

- `src/lib/security/rate-limit.ts`
- `tests/unit/phase8-rate-limit.test.ts`
- Vercel Marketplace integrations & environment variables (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`)

## Files & Cloud State Inspected

- `src/lib/security/rate-limit.ts`
- `tests/unit/phase8-rate-limit.test.ts`
- `vercel-plugin_vercel` `list_integration_configurations` (`[]`) and `filter_project_envs`

## Work Performed

1. Verified atomic Upstash REST `/pipeline` sequence (`INCR`, `PEXPIRE NX`, `PTTL`, TTL repair, `1500ms` timeout) and policy distinctions (`"bounded-strict"`, `"fail-open-local"`, `"fail-closed"`).
2. Re-executed `tests/unit/phase8-rate-limit.test.ts` inside both local Vitest and hosted Ubuntu CI run `49288500651` (`6/6` tests passing).
3. Checked Vercel project integrations via `list_integration_configurations`: returned `[]` (no Upstash integration or `UPSTASH_REDIS_REST_*` credentials provisioned).

## Verification Method

- Unit test execution (`tests/unit/phase8-rate-limit.test.ts`: **6/6 passing**) and Vercel `list_integration_configurations` / `filter_project_envs` check.

## Actual Results

| Dimension | Current State | Verification |
|---|---|---|
| **Code & Outage Policies** | Active (`"bounded-strict"` on 8 auth/enquiry routes, `"fail-open-local"` on 4 public/telemetry routes) | **PASS (`6/6` Vitest specs)** |
| **Hosted Upstash Redis Instance** | **Unprovisioned (`[]` Vercel integrations, env vars unset)** | **BLOCKED (No Upstash MCP/account credentials)** |

## Changes Made

- Preserved Phase 09 code & policies; avoided installing or mocking unconfigured Redis endpoints.

## Issues Discovered

- Genuine external tooling blocker: no Upstash MCP server or Vercel Marketplace Upstash integration exists (`list_integration_configurations` returned `[]`). Multi-isolate Preview/Production traffic therefore falls back cleanly to per-isolate sliding-window enforcement until configured.

## Remaining Blockers

- Create an Upstash Redis database (or connect Upstash via Vercel Marketplace) and add `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` to Vercel (`preview` and `production`).

## Completion Status

**BLOCKED (External Provisioning)** — Implementation & CI unit verification PASS; hosted Upstash runtime remains unprovisioned.
