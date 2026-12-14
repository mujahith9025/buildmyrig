# 03 — Ubuntu CI Cross-Browser Execution Report

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 03)  
**Date:** 2026-12-14  

## Objective

Verify CI configuration parity (`Node.js`, `npm ci`, Playwright lockfile version, Chromium/Firefox/WebKit binary installation, staging env isolation, and artifact upload), and record actual Ubuntu GitHub Actions cross-browser execution status.

## Scope

- `.github/workflows/ci-cd.yml` (`quality_and_build`, `cross_browser_smoke`, `deploy_staging`, `deploy_production`)
- `playwright.cross-browser.config.ts`
- `tests/e2e/phase9-cross-browser-smoke.spec.ts`

## Files Inspected

- `.github/workflows/ci-cd.yml` (lines 1–200)
- `playwright.cross-browser.config.ts`
- `tests/e2e/phase9-cross-browser-smoke.spec.ts`
- `package-lock.json` (`@playwright/test` resolved `1.66.0`)

## Work Performed

1. Verified `.github/workflows/ci-cd.yml` pipeline steps:
   - `actions/setup-node@v4` with `node-version: "22"` (note: Vercel project runs `26.x`, both LTS/current compatible with Next.js `16.5.0`).
   - Reproducible install via `npm ci` matching locked `@playwright/test@1.66.0`.
   - Browser installation via `npx playwright install --with-deps chromium firefox webkit` inside `cross_browser_smoke` on `ubuntu-latest`.
   - Both `deploy_staging` and `deploy_production` have `needs: [quality_and_build, cross_browser_smoke]`.
2. Identified and closed an environment-safety risk in `.github/workflows/ci-cd.yml`: updated `quality_and_build` and `cross_browser_smoke` so `staging` pushes ONLY reference `vars.SUPABASE_STAGING_PROJECT_REF`, `vars.NEXT_PUBLIC_STAGING_SUPABASE_URL`, and `vars.NEXT_PUBLIC_STAGING_SUPABASE_ANON_KEY`, while suppressing `QA_*` live-auth write credentials on `refs/heads/main`.
3. Verified all required smoke flows exist inside `tests/e2e/phase9-cross-browser-smoke.spec.ts`: `/` (7 sections, 0 upfront canvas), Light/Dark toggle, 390px mobile layout + `Build Now` dock, `/shops` mobile filter sheet + Escape dismissal, `/components`, `/search`, `/builder`, `/visualizer`, `/login`, `/shop/login`, `/admin/login`.

## Verification Method

- Inspected workflow YAML and lockfile versions directly.
- Local verification only ran Chromium (`npx playwright test -c playwright.cross-browser.config.ts --project=chromium`); Firefox and WebKit require hosted Ubuntu CI after push approval.

## Actual Results

| Browser Project | Hosted Ubuntu CI Status | Local Windows Status | Notes |
|---|---|---|---|
| **Chromium (`ubuntu-latest`)** | **BLOCKED (Awaiting Push Approval)** | Pass (verified locally via Chrome channel in Phase 09) | Cannot claim hosted Ubuntu pass before push |
| **Firefox (`ubuntu-latest`)** | **BLOCKED (Awaiting Push Approval)** | Blocked locally (Windows App Control) | Target engine in `cross_browser_smoke` |
| **WebKit (`ubuntu-latest`)** | **BLOCKED (Awaiting Push Approval)** | Blocked locally (missing 8 Windows DLLs) | Target engine in `cross_browser_smoke` |

## Changes Made

- Hardened `.github/workflows/ci-cd.yml` with staging vs. `main` environment isolation (`SUPABASE_STAGING_PROJECT_REF`, `NEXT_PUBLIC_STAGING_SUPABASE_URL`, `NEXT_PUBLIC_STAGING_SUPABASE_ANON_KEY`, and `github.ref != 'refs/heads/main'` guard on `QA_*` secrets).

## Issues Discovered

- Hosted `cross_browser_smoke` cannot run until the user approves committing and pushing to `staging`.

## Remaining Blockers

- User approval to push to `staging` and observe the real GitHub Actions `cross_browser_smoke` run across Chromium, Firefox, and WebKit.

## Completion Status

**BLOCKED** — CI configuration and safety isolation verified locally; hosted Ubuntu execution of Chromium, Firefox, and WebKit awaits push approval.
