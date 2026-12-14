# 02 — Vercel Preview & Hosting Environment Parity

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 09 (Stage 02)  
**Date:** 2026-12-14  
**Vercel Project:** `buildmyrig` (`prj_2Qn9AnjADbYcWq1nDIkm6UvbZqMf`, Team `team_hMAkKjwJVsksfjao53WMxVXL`)

## 1. Objective

Inspect Vercel hosting configuration, deployment targets, environment variables across `production`, `preview`, and `development`, SSO protection, and SSR/admin-client runtime dependencies on Vercel Preview deployments.

## 2. Files Inspected

- `.env.example`
- `src/` scan for `getSupabaseAdminClient` references across API routes and service modules
- Vercel MCP metadata (`filter_project_envs`, `list_deployments`, `list_deployment_aliases`)

## 3. Work Performed

1. Audited all configured Vercel project environment variables and target scopes via `vercel-plugin_vercel` (`filter_project_envs`).
2. Audited recent deployments and active aliases on `dpl_J6Vpc8MzH64rAgKLffwd16X15hD1` (`cc949a3`).
3. Audited every `getSupabaseAdminClient` call site across `src/` to assess exact Preview behavior when `SUPABASE_SERVICE_ROLE_KEY` is omitted.

## 4. Verification Procedure

- Read-only `filter_project_envs` on `prj_2Qn9AnjADbYcWq1nDIkm6UvbZqMf`.
- Read-only `list_deployments` and `list_deployment_aliases`.
- Static codebase scan for `getSupabaseAdminClient`.

## 5. Actual Results

### Vercel Environment Variable Parity Matrix

| Environment Key | Production | Preview | Development | Security Note |
|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Present | Present | Present | Public URL (`https://lcaavwhxeggboivzkhni.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Present | Present | Present | Public anon key; RLS-protected |
| `SUPABASE_SERVICE_ROLE_KEY` | Present (`sensitive`) | **MISSING** | **MISSING** | Required by 17 server modules calling `getSupabaseAdminClient` |
| `NEXT_PUBLIC_SITE_URL` | Present (`https://buildmyrig-six.vercel.app`) | **MISSING** | **MISSING** | Production canonical URL set; Preview falls back to relative/VERCEL_URL |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | **MISSING** | **MISSING** | **MISSING** | Optional; falls back to in-memory limiter |
| `NEXT_PUBLIC_SENTRY_DSN` / `SENTRY_AUTH_TOKEN` | **MISSING** | **MISSING** | **MISSING** | Optional telemetry DSN; no Sentry package installed |
| `RESEND_API_KEY` / SMTP / VAPID | **MISSING** | **MISSING** | **MISSING** | Notifications remain `IN_APP` only |

### Deployment & Protection State

- Latest Production Deployment: `dpl_J6Vpc8MzH64rAgKLffwd16X15hD1` (`READY`, commit `cc949a3`).
- Active Aliases: `buildmyrig-six.vercel.app`, `buildmyrig-projects-f4ef.vercel.app`, `buildmyrig-git-main-projects-f4ef.vercel.app`.
- Vercel Protection: `ssoProtection: "all_except_custom_domains"` is active; no custom domain is attached.

### Impact of Missing `SUPABASE_SERVICE_ROLE_KEY` on Preview

Code scan confirmed `getSupabaseAdminClient` is used in:
- `src/app/api/v1/admin/notifications/route.ts`
- `src/services/admin.service.ts`, `admin-analytics.service.ts`, `auth.service.ts`, `catalogue.service.ts`, `category.service.ts`, `enquiry.service.ts`, `profile.service.ts`, `review.service.ts`, `search.service.ts`, `shop.service.ts`, `shop-customers.service.ts`, `shop-enquiry.service.ts`, `shop-followup.service.ts`, `shop-inventory.service.ts`, `shop-stock.service.ts`, `shop-storage.service.ts`.

When invoked without `SUPABASE_SERVICE_ROLE_KEY`, these admin-privileged operations return HTTP `503`.

## 6. Issues Discovered

1. **Preview Service-Role Gap:** Preview deployments cannot execute `getSupabaseAdminClient` paths (returning `503`) unless either a staging Supabase project's service role key is provisioned to Vercel Preview or the user explicitly scopes Preview to staging secrets.
2. **SSO Protection Blocks Unauthenticated CI Curl/Playwright:** Unauthenticated preview smoke runs require either Vercel Protection Bypass token (`x-vercel-protection-bypass`) or manual authenticated preview review.

## 7. Changes Made

- Read-only inspection only; no Vercel env secrets modified without explicit user authorization.

## 8. Remaining Blockers

- Provision dedicated staging `SUPABASE_SERVICE_ROLE_KEY` (only if staging Supabase project is approved/created) and optional `UPSTASH_REDIS_REST_*` / `NEXT_PUBLIC_SITE_URL` for Preview target.
- Provide `VERCEL_AUTOMATION_BYPASS_SECRET` if automated unauthenticated CI Playwright tests must run against hosted Vercel Preview URLs.

## 9. Completion Status

**PASS (Audit Complete — Preview Parity Gated by User Secrets)**
