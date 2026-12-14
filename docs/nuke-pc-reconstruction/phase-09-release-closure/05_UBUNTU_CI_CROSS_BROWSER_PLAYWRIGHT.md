# 05 — Ubuntu CI Cross-Browser Playwright Integration

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 09 (Stage 05)  
**Date:** 2026-12-14  

## 1. Objective

Resolve the Windows local-host blocker preventing Firefox and WebKit execution by adding a dedicated multi-engine Playwright configuration and an automated `ubuntu-latest` GitHub Actions CI job covering `chromium`, `firefox`, and `webkit`.

## 2. Files Inspected

- `.github/workflows/ci-cd.yml`
- `playwright.config.ts`
- `tests/e2e/phase9-cross-browser-smoke.spec.ts` (authored)
- `playwright.cross-browser.config.ts` (authored)

## 3. Work Performed

1. Created `playwright.cross-browser.config.ts` defining 3 distinct Playwright browser projects (`chromium`, `firefox`, `webkit`) targeting `tests/e2e/phase9-cross-browser-smoke.spec.ts` with `webServer` booting `npm run start -- --port 3200` (matching `playwright.config.ts` default port `3200`).
2. Authored `tests/e2e/phase9-cross-browser-smoke.spec.ts` validating across engines:
   - Homepage (`/`): 7 visible top-level sections, zero stray `<canvas>` placeholders, Light/Dark theme attribute toggle (`data-theme`), and 390px mobile horizontal overflow check (`scrollWidth <= innerWidth + 1`) + bottom navigation dock visibility.
   - Public catalogue, discovery, builder, 3D visualizer fallback, and portal login routes (`/shops`, `/components`, `/search`, `/builder`, `/visualizer`, `/login`, `/shop/login`, `/admin/login`), including mobile filter sheet Escape key dismissal and zero uncaught page errors.
3. Updated `.github/workflows/ci-cd.yml` with job `cross_browser_smoke` on `ubuntu-latest`:
   - Installs `playwright` browsers + OS dependencies (`npx playwright install --with-deps chromium firefox webkit`).
   - Builds the Next.js bundle with placeholder Supabase env vars.
   - Executes `npx playwright test -c playwright.cross-browser.config.ts --reporter=list`.
   - Uploads `playwright-cross-browser-report` artifact on failure or completion (`if: always()`).
   - Updated `deploy_staging` and `deploy_production` `needs` arrays to `[quality_and_build, cross_browser_smoke]` so deployments are gated on all three engines.

## 4. Verification Procedure

1. Executed local Chromium smoke verification via `npx playwright test -c playwright.cross-browser.config.ts --project=chromium --reporter=list`.
2. Executed full local Playwright regression (`npx playwright test --workers=1 --reporter=list`, which includes `phase9-cross-browser-smoke.spec.ts`).
3. Verified YAML workflow structure and job dependencies in `.github/workflows/ci-cd.yml`.

## 5. Actual Results

| Target Engine | Environment | Verification State | Notes |
|---|---|---|---|
| `chromium` | Local Windows 11 (`playwright.cross-browser.config.ts`) | **PASS** (see Stage 11 run result) | Verified 2 smoke specs (`desktop` + `mobile 390px`) |
| `firefox` | Windows 11 local | **BLOCKED on Windows host** | OS Application Control blocks `firefox-1586` binary locally |
| `webkit` | Windows 11 local | **BLOCKED on Windows host** | Missing 8 Windows WebKit system DLL dependencies locally |
| `chromium` + `firefox` + `webkit` | GitHub Actions `ubuntu-latest` (`cross_browser_smoke`) | **NOT VERIFIED (Awaiting Push/CI Trigger)** | Workflow configured in `.github/workflows/ci-cd.yml`; runs upon user-approved push |

## 6. Issues Discovered

- Local Windows execution of Firefox/WebKit Playwright binaries remains structurally unsupported on this workstation; Linux CI (`ubuntu-latest`) resolves this cleanly once pushed.

## 7. Changes Made

- Added `playwright.cross-browser.config.ts`.
- Added `tests/e2e/phase9-cross-browser-smoke.spec.ts`.
- Updated `.github/workflows/ci-cd.yml` (`cross_browser_smoke` job + `needs` gates).

## 8. Remaining Blockers

- **GitHub Actions First Run Pending:** Requires explicit user approval to commit and push changes to trigger `cross_browser_smoke` on `ubuntu-latest` so Firefox and WebKit results can be observed directly in CI logs.

## 9. Completion Status

**PASS (CI Pipeline Integrated & Chromium Verified) / `NOT VERIFIED` for Live Firefox & WebKit Until First Ubuntu CI Execution**
