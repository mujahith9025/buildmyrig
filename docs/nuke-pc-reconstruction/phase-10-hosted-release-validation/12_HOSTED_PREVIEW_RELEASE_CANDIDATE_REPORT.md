# 12 — Hosted Preview Release Candidate Report

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 12)  
**Date:** 2026-12-14

## Objective

Record hosted GitHub Actions Ubuntu CI and Vercel Preview release-candidate verification on the `staging` branch (`main` untouched).

## Scope

- GitHub `staging` branch (`1065ff6`), GitHub Actions Run `49288500651`
- Vercel Preview Deployments `dpl_64iWB86y4mGY2cdck3QuiaDo3qQD` (`https://buildmyrig-frc1psvoe-projects-f4ef.vercel.app`, `1065ff6`) and `dpl_CQPYfYRZxXVucPpv2b3MJA9sXCFn` (`https://buildmyrig-ihw0zwhw7-projects-f4ef.vercel.app`, `2583811`)

## Verification Method

- `gh run watch 49288500651` + `gh run view --job` logs
- Live Preview HTTP fetches via `vercel-plugin_vercel` `web_fetch_vercel_url`

## Actual Results

| Hosted Checkpoint | Status | Observed Evidence |
|---|---|---|
| **Staging Branch Push (`origin/staging`)** | **PASS** | Pushed `staging` (`1065ff6`); `main` untouched at `cc949a3` |
| **GitHub Actions Build, Format, Lint, Types & Unit** | **PASS** | Prettier, `tsc`, ESLint, Vitest (`130/130`), Next build (`90/90`) passed in Run `49288500651` |
| **Ubuntu Cross-Browser Smoke (`Chromium`, `Firefox`, `WebKit`)** | **PASS** | Job `151649438455`: **`6 passed (41.2s)`** (Total `2m35s`) |
| **Ubuntu Chromium Full E2E (`quality_and_build`)** | **PARTIAL (`97/99`)** | `97 passed (8.1m)` incl. `AUTH-CUS-LIVE-01`, Axe AA, CSRF, mobile, price privacy; `2 failed` (`AUTH-SHOP-LIVE-01`, `AUTH-ADMIN-LIVE-01`) missing `STAGING_SUPABASE_SERVICE_ROLE_KEY` |
| **Vercel Preview Deployment & Staging DB Wiring** | **PASS (Public/Anon)** | `dpl_64iWB86y4mGY2cdck3QuiaDo3qQD` & `dpl_CQPYfYRZxXVucPpv2b3MJA9sXCFn` `READY`; `/api/v1/health`, `/shops`, `/api/v1/shops`, `/api/v1/components`, `/api/v1/search?q=Ryzen`, `/visualizer` all `200 OK` |
| **Commercial Price Privacy (`price-guard.ts`)** | **PASS** | Zero price/cost keys returned in live Preview `/api/v1/shops`, `/api/v1/components`, `/api/v1/search`, `/api/v1/health` |
| **Vercel Preview `SUPABASE_SERVICE_ROLE_KEY`** | **BLOCKED** | Health endpoint reports `"serviceRoleConfigured": false` |
| **Live Hosted Upstash Redis & Log Drain** | **BLOCKED / NOT VERIFIED** | `UPSTASH_REDIS_REST_*` unset; `drains: []` |

## Changes Made

- Provisioned isolated staging DB (`izdveqmcwmjuvwgytpoj`), seeded QA roles & fixtures, isolated Vercel Preview env targets + automation bypass, fixed contrast/mock-clock/redirect/CI apt issues, and verified hosted Preview + Ubuntu CI.

## Issues Discovered

- Two remaining items separate Staging Preview from `100%` hosted E2E closure: manual addition of `buildmyrig-staging`'s `service_role` key (`STAGING_SUPABASE_SERVICE_ROLE_KEY` + Vercel Preview `SUPABASE_SERVICE_ROLE_KEY`), and external Redis/Log Drain credentials.

## Remaining Blockers

- Manual paste of `buildmyrig-staging`'s `service_role` key into GitHub Secrets and Vercel Preview Env Vars to unlock `99/99` E2E pass and `deploy_staging`.

## Completion Status

**PARTIAL / CONDITIONALLY READY** — Cross-browser smoke (`6/6`), `97/99` Chromium E2E, `130/130` Vitest, and live staging-isolated Vercel Preview routes all PASS; full shop/admin SSR E2E awaits `STAGING_SUPABASE_SERVICE_ROLE_KEY`.
