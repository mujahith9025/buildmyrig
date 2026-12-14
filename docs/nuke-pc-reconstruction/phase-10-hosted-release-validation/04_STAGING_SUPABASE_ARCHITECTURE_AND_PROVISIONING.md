# 04 — Staging Supabase Architecture & Provisioning Report

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 04)  
**Date:** 2026-12-14

## Objective

Provision an isolated non-production staging Supabase project using User-Approved **Option A (\$0/mo)**, push all 21 SQL migrations, create required storage buckets, seed synthetic QA fixtures, and verify schema/RLS/advisory posture without modifying Production (`lcaavwhxeggboivzkhni`).

## Scope

- Supabase organization `pqlkfjrtgguqlimdafre` (`mujahith9025's Org`, `free` tier)
- Staging project `buildmyrig-staging` (`izdveqmcwmjuvwgytpoj`, `ap-south-1`, PostgreSQL `17.12.0.002`)
- Production project `buildmyrig` (`lcaavwhxeggboivzkhni`) — untouched

## Cloud State & Migrations Executed

- Paused `webinspect-ai` (`cyiyadacwuswegvysnte`) via `supabase_mcp` to free an active Free-tier slot within \$0 budget.
- Created `buildmyrig-staging` (`izdveqmcwmjuvwgytpoj`, `ap-south-1`, `ACTIVE_HEALTHY`).
- Applied all `21` SQL migrations (`0001` through `0021`) cleanly to `izdveqmcwmjuvwgytpoj`.
- Seeded 19 component categories, 2 approved staging components (`amd-ryzen-5-7600-qa-staging`, `msi-b650m-pro-wifi-qa-staging`), 2 approved shops (`QA Staging Rig Hub` & `QA Isolated Shop B`), and `shop_components` links.
- Saved GitHub Repository Variables: `SUPABASE_STAGING_PROJECT_REF=izdveqmcwmjuvwgytpoj`, `NEXT_PUBLIC_STAGING_SUPABASE_URL=https://izdveqmcwmjuvwgytpoj.supabase.co`, and `NEXT_PUBLIC_STAGING_SUPABASE_ANON_KEY`.

## Verification Method

- Verified via `supabase_mcp` `execute_sql` row counts, `rls_enabled` inspection across `public`, `storage.buckets` query, and `get_advisors` (`security`).

## Actual Results

| Check | Staging (`izdveqmcwmjuvwgytpoj`) Result | Notes |
|---|---|---|
| **Project Status & Engine** | `ACTIVE_HEALTHY` (`Postgres 17.12.0.002`, `ap-south-1`) | Isolated from `lcaavwhxeggboivzkhni` |
| **Migrations (`0001`–`0021`)** | **21/21 Applied** | Schema parity with production |
| **Public Table RLS Coverage** | **28/28 `rls_enabled: true`** | Zero unprotected public tables |
| **Component Categories** | **19 rows seeded** | Matches master category taxonomy |
| **Storage Buckets Verified** | `component-images`, `shop-assets`, `shop-verification-docs` | Provisioned inside staging storage |
| **Security Advisors (`ERROR` lints)** | **0 ERRORs** | Expected `WARN` lints only (`pg_trgm` in `public`, `SECURITY DEFINER` RPC lints, and Free-tier `auth_leaked_password_protection`) |

## Changes Made

- Provisioned isolated staging database `buildmyrig-staging` (`izdveqmcwmjuvwgytpoj`) and paused unused `webinspect-ai` (`cyiyadacwuswegvysnte`); production database untouched.

## Issues Discovered

- `supabase_mcp` `get_publishable_keys` exposes anon/publishable keys only and does not expose the `service_role` secret key.

## Remaining Blockers

- Manual retrieval of `service_role` key for `buildmyrig-staging` (`izdveqmcwmjuvwgytpoj`) from the Supabase Dashboard -> Settings -> API Keys to populate GitHub Secret `STAGING_SUPABASE_SERVICE_ROLE_KEY` and Vercel Preview `SUPABASE_SERVICE_ROLE_KEY`.

## Completion Status

**PASS (Isolated Staging DB & Schema Provisioned; Service-Role Secret Pending Manual Dashboard Copy)**
