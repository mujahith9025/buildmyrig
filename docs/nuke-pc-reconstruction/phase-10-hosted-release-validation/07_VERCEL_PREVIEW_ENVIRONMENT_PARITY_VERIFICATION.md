# 07 — Vercel Preview Environment Parity Verification

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 07)  
**Date:** 2026-12-14  
**Vercel Project:** `buildmyrig` (`prj_2Qn9AnjADbYcWq1nDIkm6UvbZqMf`, Team `team_hMAkKjwJVsksfjao53WMxVXL`)

## Objective

Audit Vercel Preview vs. Production environment parity, determine which Preview features depend on `SUPABASE_SERVICE_ROLE_KEY`, validate canonical Preview URL & Auth redirect strategy, and establish a safe CI automation bypass plan without disabling global SSO protection or exposing production secrets.

## Scope

- Vercel environment variables (`production`, `preview`, `development`), SSO protection, Node.js runtime (`26.x`), and server-side service usage of `getSupabaseAdminClient`.

## Files & Cloud State Inspected

- `vercel-plugin_vercel`: `get_project`, `filter_project_envs`
- Codebase scan of `getSupabaseAdminClient` in `src/`
- `src/lib/env.ts`

## Work Performed

1. Verified live Vercel project settings via `get_project`:
   - `ssoProtection.enabled: true` (`deploymentType: "all_except_custom_domains"`)
   - `passwordProtection.enabled: false`
   - `nodeVersion: "26.x"`
2. Verified Vercel environment target assignments via `filter_project_envs`:
   - `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` -> `["production", "preview", "development"]`
   - `SUPABASE_SERVICE_ROLE_KEY` -> `["production"]` ONLY (absent from `preview` & `development`)
   - `NEXT_PUBLIC_SITE_URL` -> `["production"]` ONLY (`https://buildmyrig-six.vercel.app`)
3. Assessed architectural distinction on Preview:
   - **Public browsing & standard user-scoped RLS reads** (`NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`) operate without `SUPABASE_SERVICE_ROLE_KEY`.
   - **Privileged admin/multi-table server operations** (17 modules calling `getSupabaseAdminClient`, e.g., admin notifications, analytics, shop review/approval, inventory adjustments, enquiry creation/lookup helpers) throw HTTP `503` if invoked without `SUPABASE_SERVICE_ROLE_KEY`.
4. Verified why copying production `SUPABASE_SERVICE_ROLE_KEY` or `https://lcaavwhxeggboivzkhni.supabase.co` into Preview violates staging isolation: Preview currently shares `NEXT_PUBLIC_SUPABASE_URL` with Production! Therefore, before adding a Preview `SUPABASE_SERVICE_ROLE_KEY`, Preview's `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` **must first be switched to the isolated `buildmyrig-staging` Supabase project**.

## Proposed Type B Vercel Preview Changes (Awaiting Explicit User Approval)

1. Point Vercel `preview` (NOT `production`) `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` + `SUPABASE_SERVICE_ROLE_KEY` (encrypted secret) strictly to **`buildmyrig-staging`** once provisioned.
2. Leave `NEXT_PUBLIC_SITE_URL` dynamically derived from Vercel `VERCEL_URL` (or set Preview URL pattern) — never hardcode `https://buildmyrig-six.vercel.app` into Preview, and add `https://*-projects-f4ef.vercel.app/**` to Staging Supabase Auth Redirect URLs.
3. Keep `ssoProtection` (`all_except_custom_domains`) enabled globally; enable **Protection Bypass for Automation** in Vercel Project Settings -> Deployment Protection and store the generated secret strictly in GitHub Actions `staging` secret `VERCEL_AUTOMATION_BYPASS_SECRET` (passed via `x-vercel-protection-bypass` header during CI preview checks).
4. Ensure GitHub `staging` environment secrets hold `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` so `deploy_staging` job succeeds.

## Verification Method

- Live read-only `get_project` and `filter_project_envs` tool outputs.

## Actual Results

- Preview parity remains **incomplete and unsafe for automated privileged tests** until Preview targets an isolated staging Supabase project + receives staging `SUPABASE_SERVICE_ROLE_KEY` and `VERCEL_AUTOMATION_BYPASS_SECRET`.

## Changes Made

- Zero Vercel environment variables or protection settings changed without user approval.

## Issues Discovered

- **Critical Isolation Finding:** Vercel currently assigns the **Production** `NEXT_PUBLIC_SUPABASE_URL` (`https://lcaavwhxeggboivzkhni.supabase.co`) to `preview` and `development` targets too (`filter_project_envs`). Before Preview testing runs, reassign `preview` target URLs to the staging Supabase project so Preview never reads/writes Production DB.

## Remaining Blockers

- User approval to provision staging Supabase (Doc `04`), switch Vercel `preview` Supabase vars to staging, add `VERCEL_AUTOMATION_BYPASS_SECRET`, and configure GitHub `staging` deployment secrets.

## Completion Status

**BLOCKED** — Preview parity plan and critical production-URL overlap finding documented; changes await user approval.
