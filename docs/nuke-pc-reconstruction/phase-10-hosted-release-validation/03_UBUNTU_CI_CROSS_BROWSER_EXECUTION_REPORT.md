# 03 — Ubuntu CI Cross-Browser Execution Report

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 03)  
**Date:** 2026-12-14

## Objective

Verify CI configuration parity (`Node.js 22`, `npm ci`, locked `@playwright/test@1.66.0`, Chromium/Firefox/WebKit browser execution on Ubuntu) and record directly observed hosted GitHub Actions results on `staging`.

## Scope

- `.github/workflows/ci-cd.yml` (`quality_and_build`, `cross_browser_smoke`)
- `playwright.cross-browser.config.ts`
- `tests/e2e/phase9-cross-browser-smoke.spec.ts`

## Files & CI Logs Inspected

- `.github/workflows/ci-cd.yml`
- GitHub Actions Run `49288500651` (`staging` commit `1065ff6`):
  - Job `151649438455` (`Cross-Browser Smoke (Ubuntu Chromium, Firefox & WebKit)`)
  - Job `151649438859` (`Format, Typecheck, Lint, Unit & Production Build`)

## Work Performed

1. Pinned runners in `.github/workflows/ci-cd.yml` to `ubuntu-24.04` and stripped stale `packages.microsoft.com` apt sources that returned HTTP `403` during `playwright install --with-deps`.
2. Isolated staging workflow environment bindings (`vars.SUPABASE_STAGING_PROJECT_REF`, `vars.NEXT_PUBLIC_STAGING_SUPABASE_URL`, `vars.NEXT_PUBLIC_STAGING_SUPABASE_ANON_KEY`, `secrets.STAGING_SUPABASE_SERVICE_ROLE_KEY`, and `github.ref != 'refs/heads/main'` guards on `QA_*` secrets).
3. Observed hosted Ubuntu execution on Run `49288500651`:
   - `Cross-Browser Smoke (Ubuntu Chromium, Firefox & WebKit)` built Next.js (`90/90` static pages in `680ms`), installed Chromium + Firefox + WebKit, and executed `6 tests using 1 worker` -> **`6 passed (41.2s)`** (Job total `2m35s`).
   - `Format, Typecheck, Lint, Unit & Production Build` passed Prettier formatting, `next typegen && tsc --noEmit`, ESLint, Vitest (`32/32` files, `130/130` tests), Next.js build, and **`97 passed (8.1m)`** Chromium E2E tests (including Axe WCAG AA across `/shops`, security/CSRF, price privacy, mobile viewports, and customer live auth), with **`2 failed`** (`AUTH-SHOP-LIVE-01`, `AUTH-ADMIN-LIVE-01`) due solely to missing `STAGING_SUPABASE_SERVICE_ROLE_KEY`.

## Verification Method

- Direct `gh run watch 49288500651` and `gh run view --job` log inspection on GitHub Actions `ubuntu-24.04`.

## Actual Results

| Check / Browser Engine | Hosted Ubuntu CI Status (Run `49288500651`) | Measured Result |
|---|---|---|
| **Chromium (`cross_browser_smoke`)** | **PASS** | 2/2 smoke specs passed |
| **Firefox (`cross_browser_smoke`)** | **PASS** | 2/2 smoke specs passed |
| **WebKit (`cross_browser_smoke`)** | **PASS** | 2/2 smoke specs passed |
| **Prettier + TypeScript + ESLint + Vitest** | **PASS** | `0` errors; `130/130` unit tests passed |
| **Chromium Full E2E (`quality_and_build`)** | **PARTIAL (`97 passed, 2 failed`)** | `97` passed (incl. Axe AA & Customer live auth); `2` failed waiting on `STAGING_SUPABASE_SERVICE_ROLE_KEY` |

## Changes Made

- Hardened `.github/workflows/ci-cd.yml` for `ubuntu-24.04`, broken apt-source cleanup, strict staging/production env isolation, and `STAGING_SUPABASE_SERVICE_ROLE_KEY` passthrough.

## Issues Discovered

- Fixed `packages.microsoft.com` apt `403`, `text-primary-foreground` -> `text-on-primary` contrast bug on `/shops`, loopback `Host` proxy header check in `assertSameOrigin`, and Vitest mock clock ordering flake in `phase30-advanced-inventory.test.ts`.

## Remaining Blockers

- Add `STAGING_SUPABASE_SERVICE_ROLE_KEY` from the Supabase Dashboard to GitHub Repository Secrets so `quality_and_build` advances from `97/99` to `99/99` green and unlocks `deploy_staging`.

## Completion Status

**PASS (Cross-Browser Smoke: Chromium, Firefox, WebKit `6/6` Green) / PARTIAL (`97/99` Full E2E Pending Staging Service-Role Key)**
