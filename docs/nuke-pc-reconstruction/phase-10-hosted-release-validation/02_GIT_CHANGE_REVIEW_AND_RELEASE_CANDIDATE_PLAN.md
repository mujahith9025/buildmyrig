# 02 — Git Change Review & Release Candidate Plan

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 02)  
**Date:** 2026-12-14

## Objective

Review every modified and untracked file across Phases 02–10, verify the absence of leaked secrets, hardcoded production hostnames, accidental build artifacts, or unintended changes, and publish the release candidate strictly to the non-production `staging` branch while keeping `main` untouched.

## Scope

- All `59` tracked modified files and `203` untracked files (`161` docs + `42` code/asset/config/test files), plus Phase 10 remediation commits on `staging`.

## Files Inspected

- `git status -uall --porcelain` and `git diff --stat` before staging push
- Secret & production hostname scan across `src/` and `tests/` (`buildmyrig-six.vercel.app`, `lcaavwhxeggboivzkhni`, `nukepc.in`, `service_role`)
- `.gitignore` verification (`git check-ignore -v .env .env.local test-results playwright-report`)

## Work Performed

1. Verified `0` `.env*`, `node_modules/`, `.next/`, `test-results/`, or `playwright-report/` entries in staged commits.
2. Verified `0` hardcoded `buildmyrig-six.vercel.app`, `lcaavwhxeggboivzkhni`, or `nukepc.in` references in `src/` or `tests/`.
3. Created and pushed the **`staging`** branch cleanly while keeping **`main`** untouched at baseline `cc949a3`.
4. Committed targeted Phase 10 fixes to `staging`:
   - `d3516f7`..`e68a624`: Initial Phase 01–10 code, assets, tests, docs, CI `ubuntu-24.04` Chromium/Firefox/WebKit apt fix, loopback CSRF proxy allowance, and staging `ci-cd.yml` isolation.
   - `2583811`: Restored `text-on-primary` WCAG AA contrast tokens (`5.57:1` Light / `6.92:1` Dark) across customer badges/pills, updated customer post-login redirect match in `role-workflows-backend.spec.ts`, and wired `STAGING_SUPABASE_SERVICE_ROLE_KEY` into `.github/workflows/ci-cd.yml`.
   - `1065ff6`: Added monotonic mock timestamps in `tests/unit/phase30-advanced-inventory.test.ts` to eliminate sub-millisecond Linux CI sorting flakes.

## Verification Method

- Secret/hostname grep scan, `.gitignore` checks, `npm run format:check`, `npm run typecheck`, `npm run lint`, and `git branch -a` inspection.

## Actual Results

| Target Branch | HEAD Commit | Purpose | Production Safety |
|---|---|---|---|
| `origin/main` | `cc949a3` | Untouched production baseline | Zero production mutations |
| `origin/staging` | `1065ff6` (plus final doc sync commit) | Isolated hosted CI & Vercel Preview release candidate | Isolated from production DB and secrets |

## Changes Made

- Committed and pushed the verified Phases 01–10 release candidate exclusively to `origin/staging`.

## Issues Discovered

- None in repository cleanliness or secret hygiene.

## Remaining Blockers

- Merge/deployment from `staging` to `main` remains intentionally held pending explicit production release authorization and resolution of `STAGING_SUPABASE_SERVICE_ROLE_KEY` / external infrastructure items in Doc `13`.

## Completion Status

**PASS** — Release candidate cleanly committed and pushed to `origin/staging`; `origin/main` remains untouched.
