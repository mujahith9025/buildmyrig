# 02 — Staging Environment Inventory

- **Completion Status:** PASS (Inventory Verified) / BLOCKED (Dedicated Staging Branch Missing)

## Objective
Document local, staging, and hosted deployment environments across Vercel, Supabase, and GitHub Actions without exposing any secrets.

## Scope
Vercel project `prj_2Qn9AnjADbYcWq1nDIkm6UvbZqMf`, Supabase project `lcaavwhxeggboivzkhni`, GitHub workflow `.github/workflows/ci-cd.yml`, `.env.example`.

## Repository Files Inspected
- `.github/workflows/ci-cd.yml`
- `.env.example`
- `src/lib/env.ts`
- Hosted state inspected via read-only `vercel-plugin_vercel` & `supabase_mcp` tools (`list_projects`, `get_project`, `list_deployments`, `filter_project_envs` with `decrypt: "false"`, `list_branches`).

## Work Performed
Inspected hosted Vercel project domains, deployment protection (`ssoProtection: all_except_custom_domains`), environment variable names/targets, Supabase active project health (`ap-south-1`, PostgreSQL `17.12.0.002`), and storage bucket inventory.

## Verification Procedure
Probed live deployed endpoint `https://buildmyrig-six.vercel.app/api/v1/health` (`HTTP 200`, `supabase.reachable: true`, `commercialPrivacyGuard: "enforced"`), and queried non-decrypted Vercel env variable keys and Supabase branch state.

## Actual Results

| Environment | Purpose | Verification Status |
|---|---|---|
| Local | Development & offline automated QA | **PASS** — Verified cleanly (`126` unit tests post-edits, local production build, Chromium E2E). `.env.local` absent intentionally. |
| Staging | Pre-release integration & staging validation | **BLOCKED (No Isolated Staging DB/Vercel Target)** — Supabase `list_branches` returned `[]` (single project `lcaavwhxeggboivzkhni` used directly). Vercel preview target defines `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, whereas `SUPABASE_SERVICE_ROLE_KEY` and `NEXT_PUBLIC_SITE_URL` target `"production"` only. |
| Production | Live customer deployment (`https://buildmyrig-six.vercel.app`) | **VERIFIED LIVE ON BASE `cc949a3`** — `/api/v1/health` returned HTTP `200` (`ok: true`, `supabase.reachable: true`), currently serving prior baseline commit `cc949a3`. |

## Issues Discovered
1. Only one active Supabase project (`lcaavwhxeggboivzkhni`) exists with `0` branching previews.
2. Vercel `SUPABASE_SERVICE_ROLE_KEY` targets `["production"]` only — preview deployments lack service-role admin capabilities unless explicitly added to Preview scope.
3. Optional keys in `.env.example` (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `RESEND_API_KEY`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`) are not yet provisioned on Vercel.

## Changes Made
Added optional `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` placeholders to `.env.example`.

## Remaining Limitations
No isolated non-production Supabase staging database exists yet for destructive migration/auth rehearsals.
