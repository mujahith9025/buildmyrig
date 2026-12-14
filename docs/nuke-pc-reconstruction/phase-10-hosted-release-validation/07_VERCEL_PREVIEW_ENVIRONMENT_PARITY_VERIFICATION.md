# 07 — Vercel Preview Environment Parity Verification

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 07)  
**Date:** 2026-12-14  
**Vercel Project:** `buildmyrig` (`prj_2Qn9AnjADbYcWq1nDIkm6UvbZqMf`, Team `team_hMAkKjwJVsksfjao53WMxVXL`)

## Objective

Isolate Vercel Preview environment variables from Production, configure Deployment Protection Bypass for Automation without disabling global SSO protection, bring Preview up to full parity with Production (`SUPABASE_SERVICE_ROLE_KEY`, `UPSTASH_REDIS_REST_*`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`), and verify live Preview endpoints.

## Scope

- Vercel environment target assignments (`production` vs. `preview` / `development`), `update_project_protection_bypass`, and live Preview deployments (`dpl_AibWpZnMLD4vL8nadUyoVfo21PTP`, `dpl_Ca1sUamo2WbcNtBrD7kAEE5q416g`, `dpl_8mMemj7MzMWTqLdy8aAQf6JsFcJJ`).

## Cloud State & Preview Endpoints Inspected

- `vercel-plugin_vercel` (`filter_project_envs`, `get_deployment`, `web_fetch_vercel_url`, `get_runtime_logs`)

## Actual Results

| Parity Dimension | Preview Target Status | Evidence |
|---|---|---|
| **Staging Supabase Isolation (`URL` & `ANON_KEY`)** | **PASS** | `preview`/`development` bound to `izdveqmcwmjuvwgytpoj` (`production` isolated to `lcaavwhxeggboivzkhni`) |
| **Preview `SUPABASE_SERVICE_ROLE_KEY`** | **PASS** | Added (`02FbuttujtGuimrM` preview, `tOTSsZEmnjywDba4` dev); `/api/v1/health` reports `"serviceRoleConfigured": true` |
| **Vercel SSO Protection & Automation Bypass** | **PASS** | SSO preserved (`all_except_custom_domains`); `VERCEL_AUTOMATION_BYPASS_SECRET` stored in GitHub Secrets |
| **Upstash Redis (`UPSTASH_REDIS_REST_*`)** | **PASS** | Configured as Sensitive across `production`, `preview`, `development`; `/api/v1/search?q=Ryzen` `200 OK` |
| **Sentry Free Tier (`@sentry/nextjs`, DSN, Token, Org, Project)** | **PASS** | Configured across all environments; CSP `connect-src` allows `https://o4512600291016704.ingest.us.sentry.io` |
| **Live Preview Public/Catalogue Routes** | **PASS** | `/api/v1/health`, `/shops`, `/api/v1/shops`, `/api/v1/components`, `/api/v1/search?q=Ryzen`, `/visualizer` all `200 OK` |

## Completion Status

**PASS** — Full Staging/Preview environment parity and strict Production isolation verified live (`dpl_8mMemj7MzMWTqLdy8aAQf6JsFcJJ`).
