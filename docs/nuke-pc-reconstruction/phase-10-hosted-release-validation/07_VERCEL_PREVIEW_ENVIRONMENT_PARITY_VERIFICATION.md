# 07 — Vercel Preview Environment Parity Verification

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 07)  
**Date:** 2026-12-14  
**Vercel Project:** `buildmyrig` (`prj_2Qn9AnjADbYcWq1nDIkm6UvbZqMf`, Team `team_hMAkKjwJVsksfjao53WMxVXL`)

## Objective

Isolate Vercel Preview environment variables from Production, configure Deployment Protection Bypass for Automation without disabling global SSO protection, verify live Preview endpoints connected to `buildmyrig-staging`, and document remaining Preview parity gaps.

## Scope

- Vercel environment target assignments (`production` vs. `preview` / `development`), `update_project_protection_bypass`, and live Preview deployments (`dpl_CQPYfYRZxXVucPpv2b3MJA9sXCFn`, `dpl_64iWB86y4mGY2cdck3QuiaDo3qQD`).

## Cloud State & Preview Endpoints Inspected

- `vercel-plugin_vercel` (`edit_project_env`, `create_project_env`, `update_project_protection_bypass`, `list_deployments`, `web_fetch_vercel_url`)

## Work Performed

1. **Separated Preview from Production Supabase:**
   - Scoped Production vars `NEXT_PUBLIC_SUPABASE_URL` (`J5GeIdw62wRPHWlK`) and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (`casw4UhhNO11NGl0`) strictly to `["production"]`.
   - Created isolated Preview/Development vars `JGoBK5U1Wak3cX4U` (`https://izdveqmcwmjuvwgytpoj.supabase.co`) and `42AJkIljDmTw1cnk` (`izdveqmcwmjuvwgytpoj` anon key) targeted to `["preview", "development"]`.
2. **Configured Protection Bypass for Automation:**
   - Generated automation protection bypass via `update_project_protection_bypass` while preserving global `ssoProtection` (`all_except_custom_domains`).
   - Saved bypass token strictly to GitHub Repository Secret `VERCEL_AUTOMATION_BYPASS_SECRET`.
3. **Verified Live Preview Deployments Connected to Staging:**
   - Verified `dpl_CQPYfYRZxXVucPpv2b3MJA9sXCFn` (`https://buildmyrig-ihw0zwhw7-projects-f4ef.vercel.app`, `staging` `2583811`, `READY`): `/api/v1/health`, `/api/v1/shops`, `/api/v1/components`, `/api/v1/search?q=Ryzen`, `/visualizer`, and `/shops` all returned `200 OK` serving `QA Staging Rig Hub`, `QA Isolated Shop B`, and `AMD Ryzen 5 7600` from `buildmyrig-staging` with `0` prices.
   - Verified latest `staging` Preview `dpl_64iWB86y4mGY2cdck3QuiaDo3qQD` (`https://buildmyrig-frc1psvoe-projects-f4ef.vercel.app`, commit `1065ff6`, `READY`) on `/api/v1/health` (`200 OK`).

## Verification Method

- Direct `vercel-plugin_vercel` `web_fetch_vercel_url` checks inspecting JSON responses and HTTP security headers (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`).

## Actual Results

| Parity Dimension | Preview Target Status | Evidence |
|---|---|---|
| **Staging Supabase Isolation (`URL` & `ANON_KEY`)** | **PASS** | `preview`/`development` bound to `izdveqmcwmjuvwgytpoj` (`production` isolated) |
| **Vercel SSO Protection & Automation Bypass** | **PASS** | SSO preserved; `VERCEL_AUTOMATION_BYPASS_SECRET` stored in GitHub Secrets |
| **Live Preview Public/Catalogue Routes** | **PASS** | `/api/v1/health`, `/shops`, `/api/v1/shops`, `/api/v1/components`, `/api/v1/search`, `/visualizer` all `200 OK` |
| **Preview `SUPABASE_SERVICE_ROLE_KEY`** | **BLOCKED** | `/api/v1/health` confirms `"serviceRoleConfigured":false` on Preview |
| **Preview Upstash Redis / Log Drain** | **BLOCKED** | `UPSTASH_REDIS_REST_*` unset; `drains: []` |

## Changes Made

- Updated Vercel environment target scoping, created `buildmyrig-staging` Preview/Development env vars, and generated automation bypass secret.

## Issues Discovered

- Preview `/api/v1/health` accurately reports `"serviceRoleConfigured": false` because `buildmyrig-staging`'s `service_role` key cannot be retrieved programmatically via MCP.

## Remaining Blockers

- Paste `buildmyrig-staging`'s `service_role` key into Vercel Preview/Development (`SUPABASE_SERVICE_ROLE_KEY`) and GitHub Secret (`STAGING_SUPABASE_SERVICE_ROLE_KEY`), plus configure `VERCEL_TOKEN`/`VERCEL_ORG_ID`/`VERCEL_PROJECT_ID` if `deploy_staging` CLI deploy job is used alongside Vercel Git integration.

## Completion Status

**PARTIAL (Staging DB & Bypass Parity Verified Live; Preview `SUPABASE_SERVICE_ROLE_KEY` Pending Manual Key Entry)**
