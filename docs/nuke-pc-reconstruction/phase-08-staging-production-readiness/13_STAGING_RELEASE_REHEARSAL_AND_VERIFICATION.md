# 13 — Staging Release Rehearsal & Verification

- **Completion Status:** PASS (Local Production-Build Release Rehearsal Verified; Hosted Staging Full-Stack Auth Rehearsal Blocked Pending Dedicated Staging Secrets)

## Objective
Execute a non-destructive release rehearsal against a production build (`next build` + `next start`) and read-only inspection of the live Vercel endpoint while preserving production safety invariants.

## Scope
Release candidate built locally from `main` (`cc949a3` + Phases 02–08 local changes), plus read-only HTTP probe of `https://buildmyrig-six.vercel.app/api/v1/health`.

## Repository Files Inspected
- `tests/e2e/phase8-readiness-qa.spec.ts`
- `.github/workflows/ci-cd.yml`
- Deployed Vercel deployment `dpl_J6Vpc8MzH64rAgKLffwd16X15hD1` metadata

## Work Performed
1. Compiled full production Next.js bundle (`npm run build`, `89/89` static generation workers).
2. Executed full 97-test Chromium E2E suite against the compiled `next start` server (`npm run test:e2e -- --workers=1`), validating customer workflows, negative RBAC protections, Three.js lifecycle, Phase 06 portal UX, Phase 07 security headers, and Phase 08 telemetry & rate-limit guards.
3. Probed deployed `https://buildmyrig-six.vercel.app/api/v1/health` (`HTTP 200`, `supabase.reachable: true`, `commercialPrivacyGuard: "enforced"`).

## Verification Procedure
Reviewed build artifacts, Playwright execution logs, `PHASE39_PERF_JSON`, `PHASE7_INP_PROXY`, and live HTTPS `/api/v1/health` JSON response.

## Actual Results
- **Local Production Rehearsal:** `94 passed, 3 skipped (staging credentials absent), 0 failed` (`3.0m`); `themeToggleFrameMs: 20.7ms`, `builderPurposeFrameMs: 25.9ms`; `/` LCP `216ms` (`100ms` on `/builder` and `/visualizer`), `CLS: 0`.
- **Hosted Endpoint (`buildmyrig-six.vercel.app`):** Verified reachable & connected to Supabase `lcaavwhxeggboivzkhni`, serving baseline commit `cc949a3`.

## Issues Discovered
1. Uncommitted Phases 02–08 changes exist locally and have not yet been committed, pushed to GitHub, or deployed to Vercel Preview/Production.
2. Staging-authenticated flows (`phase36` `AUTH-CUS-LIVE-01`, `AUTH-SHOP-LIVE-01`, `AUTH-ADMIN-LIVE-01`) remain unverified against a live database until staging QA users are provisioned.

## Changes Made
Added automated readiness suite `tests/e2e/phase8-readiness-qa.spec.ts`.

## Remaining Limitations
No production database mutations, DNS modifications, customer notifications, or automated production promotions were executed.
