# 02 — Git Change Review & Release Candidate Plan

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 02)  
**Date:** 2026-12-14  

## Objective

Review every modified and untracked file across Phases 02–10, verify the absence of leaked secrets, hardcoded production hostnames, accidental build artifacts, or unintended changes, and propose a structured, reviewable Git commit and `staging` branch push strategy for explicit user approval.

## Scope

- All `59` tracked modified files and `203` untracked files (`161` docs + `42` code/asset/config/test files) plus Phase 10 docs.

## Files Inspected

- Full `git status -uall --porcelain` and `git diff --stat`.
- Secret & production hostname grep across `src/` and `tests/` for `buildmyrig-six.vercel.app`, `lcaavwhxeggboivzkhni`, `nukepc.in`, and `service_role`.
- `.gitignore` verification (`git check-ignore -v .env .env.local test-results playwright-report`).

## Work Performed

1. Categorized all workspace changes by layer (Frontend UI/Design System, Shared Motion & 3D, Rate Limiting & Telemetry APIs, Tests, Public Visual Assets, CI/CD, and Reconstruction Docs).
2. Scanned `src/` and `tests/` for accidental hardcoded production domains (`buildmyrig-six.vercel.app`), Supabase project refs (`lcaavwhxeggboivzkhni`), reference brand strings (`nukepc.in`), or `service_role` leakage.
3. Verified no `.env*`, `node_modules/`, `.next/`, `test-results/`, or `playwright-report/` files appear in untracked candidates.
4. Prepared a clean logical commit grouping and non-production `staging` push plan.

## Verification Method

- Automated PowerShell `Select-String` security scan across `src/` and `tests/`.
- `git check-ignore -v` and `git status -uall`.

## Actual Results

### Change Inventory Summary

| Category | Modified | Untracked (New) | Notes |
|---|---|---|---|
| Design System, Layout, Navigation, Homepage & Portals (`src/app`, `src/components`, `src/styles`, `src/lib`) | 40+ | 15 | Dual-polarity theme, 7-section homepage, GSAP + on-demand 3D, portal header/dock cohesion |
| Security, Rate Limiting, Telemetry & Services (`src/lib/security/rate-limit.ts`, `src/app/api/v1/**`, `src/services/**`) | 16 | 2 (`telemetry/vitals`, `validation/telemetry`) | Price-guard preserved, `"bounded-strict"` fail policy on 8 auth/enquiry endpoints |
| Original Brand & Homepage Assets (`public/brand/**`, `public/images/home/**`) | 0 | 15 | Original BuildMyRig SVGs + 8 optimized hardware JPGs |
| Automated Tests & Playwright Configs (`tests/**`, `playwright.cross-browser.config.ts`) | 0 | 11 | Phase 3–9 E2E suites + Phase 5/8 unit tests + multi-engine Playwright config |
| Config & CI (`package.json`, `package-lock.json`, `.env.example`, `.github/workflows/ci-cd.yml`) | 4 | 0 | Cross-browser CI + staging env isolation |
| Reconstruction & Release Docs (`docs/nuke-pc-reconstruction/**`) | 0 | 161 + Phase 10 docs | Full Phase 01–10 audit, QA evidence, and readiness documentation |

### Security & Cleanliness Scan Result

- `buildmyrig-six.vercel.app`, `lcaavwhxeggboivzkhni`, `nukepc.in`: **0 matches** in `src/` or `tests/`.
- `SUPABASE_SERVICE_ROLE_KEY`: Only referenced in server-only guard `src/lib/env.ts:46-48` and negative security assertions (`foundation.spec.ts`, `phase37-security.spec.ts`, `phase39-reliability-perf.spec.ts`).
- `.env` / `.env.local` / `test-results/`: Confirmed ignored by `.gitignore`.
- Breaking API changes: **None** (public API schemas, commercial price exclusion guards, compatibility rules, and RLS contracts remain intact).

## Proposed Type B Git Operations (Awaiting Explicit User Approval)

**Target Repository:** `https://github.com/mujahith9025/buildmyrig.git`  
**Target Branch:** `staging` (create & push `HEAD:staging`, **NOT** `main`)  
**Cost / Security Impact:** \$0; keeps `main` production deployment untouched while triggering GitHub Actions CI + Vercel Preview.

Recommended 3-commit or single-squashed release candidate sequence (run **only after user approval**):

```bash
# Commit 1: Design System, Navigation, Homepage, Motion & 3D + Visual Assets
git add public/ src/styles/ src/app/ src/components/ src/lib/ src/services/ package.json package-lock.json .env.example
git commit -m "feat(ui,security): reconstruct NukePC visual experience and harden rate-limit outage policies"

# Commit 2: Automated Test Suites, Cross-Browser Config & Staging-Isolated CI Workflow
git add tests/ playwright.cross-browser.config.ts .github/workflows/ci-cd.yml
git commit -m "test(ci): add Phase 03-09 regression, Ubuntu cross-browser smoke suite, and staging CI isolation"

# Commit 3: Phase 01-10 Reconstruction & Release Documentation
git add docs/nuke-pc-reconstruction/
git commit -m "docs(programme): archive Phases 01-10 reconstruction and release-readiness reports"

# Push ONLY to non-production staging branch
git push -u origin HEAD:staging
```

## Changes Made

- Zero `git add`, `git commit`, or `git push` commands executed.

## Issues Discovered

- None in repository cleanliness or secret exclusion.

## Remaining Blockers

- Explicit user approval to execute the staged `git commit` + `git push -u origin HEAD:staging` sequence.

## Completion Status

**PASS (Plan Ready) / `BLOCKED` on Execution Until User Approval**
