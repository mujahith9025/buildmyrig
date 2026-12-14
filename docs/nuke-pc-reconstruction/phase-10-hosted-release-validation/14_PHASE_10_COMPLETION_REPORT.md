# 14 — Phase 10 Completion Report

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 — Hosted CI Verification, Staging Environment Enablement & Release Candidate Validation  
**Date:** 2026-12-14  
**Classification:** **CONDITIONALLY READY** *(Isolated `staging` Live & Verified; Production `main` Untouched)*

## Executive Summary

Phase 10 successfully promoted the BuildMyRig Phases 01–09 reconstruction release candidate onto an isolated non-production **`staging`** branch, provisioned an isolated **`buildmyrig-staging`** Supabase database (`izdveqmcwmjuvwgytpoj`, `ap-south-1`), separated Vercel Preview environment variables from Production, configured Vercel Deployment Protection Automation Bypass, executed hosted GitHub Actions CI across **Chromium, Firefox, and WebKit on `ubuntu-24.04`**, and verified live Preview APIs/pages without touching Production (`main` at `cc949a3`, `lcaavwhxeggboivzkhni`).

## Verified Results & Infrastructure Inventory

1. **Isolated Staging Supabase (`buildmyrig-staging` — `izdveqmcwmjuvwgytpoj`):**
   - Created under `$0/mo` Option A after pausing unused `webinspect-ai` (`cyiyadacwuswegvysnte`).
   - Applied all `21` migrations (`0001`–`0021`), verified `28/28` public tables with `rls_enabled: true`, `19` component categories, `3` storage buckets (`component-images`, `shop-assets`, `shop-verification-docs`), `0` advisor `ERROR`s.
   - Seeded isolated QA Customer (`dd46ae8d-...`), QA Shop Owner (`99b64962-...`) owning `QA Staging Rig Hub`, QA Super Admin (`33333333-...01`), `QA Isolated Shop B`, and 2 approved components.
2. **Hosted Ubuntu CI (`staging` commit `1065ff6`, Run `49288500651`):**
   - **`Cross-Browser Smoke (Ubuntu Chromium, Firefox & WebKit)` (Job `151649438455`):** **PASSED (`6 passed` in `41.2s`; total `2m35s`)**.
   - **Prettier + TypeScript + ESLint + Vitest (`130/130`) + Next.js Build (`90/90`):** **PASSED**.
   - **Chromium Full E2E (`quality_and_build`):** **`97 passed (8.1m)`**, including **`AUTH-CUS-LIVE-01` PASS (`8.8s`)**, **0 Axe WCAG AA violations**, **0 price-guard leaks**, and **0 security/mobile failures**; **`2 failed`** (`AUTH-SHOP-LIVE-01`, `AUTH-ADMIN-LIVE-01`) solely because `STAGING_SUPABASE_SERVICE_ROLE_KEY` is not yet configured.
3. **Vercel Preview (`prj_2Qn9AnjADbYcWq1nDIkm6UvbZqMf`):**
   - Production Supabase keys isolated strictly to `["production"]`; Preview/Dev keys (`JGoBK5U1Wak3cX4U`, `42AJkIljDmTw1cnk`) bound to `buildmyrig-staging`.
   - SSO protection preserved; automation bypass secret saved to GitHub Secret `VERCEL_AUTOMATION_BYPASS_SECRET`.
   - Verified `READY` Preview deployments `dpl_64iWB86y4mGY2cdck3QuiaDo3qQD` (`1065ff6`) and `dpl_CQPYfYRZxXVucPpv2b3MJA9sXCFn` (`2583811`) returning `200 OK` on `/api/v1/health`, `/shops`, `/api/v1/shops`, `/api/v1/components`, `/api/v1/search?q=Ryzen`, and `/visualizer`.

## Remaining Operational Actions Before Production Approval

1. **Staging Service-Role Key (1-Step Manual Copy):** Copy `service_role` from Supabase Dashboard (`izdveqmcwmjuvwgytpoj` -> Settings -> API Keys) into GitHub Secret `STAGING_SUPABASE_SERVICE_ROLE_KEY` and Vercel Preview/Dev `SUPABASE_SERVICE_ROLE_KEY` -> turns CI from `97/99` to `99/99` green and enables `/shop/inventory` & `/admin/reviews` SSR in Preview.
2. **Upstash Redis (`UPSTASH_REDIS_REST_URL` / `TOKEN`):** Provision and add to Vercel `preview` + `production` for cross-isolate distributed rate limiting.
3. **Vercel Log Drain / Sentry:** Attach external log sink (currently `drains: []`).
4. **Supabase Pro / Backup Policy:** Decide on Supabase Pro (`$25/mo` org) for daily automated backups, PITR, and Auth HaveIBeenPwned protection (`auth_leaked_password_protection`), plus execute a manual `pg_dump` -> `pg_restore` drill against staging.

## Completion Status

**COMPLETE (Phase 10 Hosted Validation Executed; Classification: `CONDITIONALLY READY` — Production Held Pending Explicit Approval)**
