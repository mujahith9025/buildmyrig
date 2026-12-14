# 12 — Production Approval Gate Matrix

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 09 (Stage 12)  
**Date:** 2026-12-14  

## 1. Objective

Consolidate every technical, infrastructure, security, and verification readiness criterion into an unambiguous Go / Conditional / Blocked matrix so the project owner can make an informed staging vs. production release decision.

## 2. Files & Telemetry Inspected

- Phase 09 release-closure deliverables `01` through `11`
- Live Vercel (`prj_2Qn9AnjADbYcWq1nDIkm6UvbZqMf`) & Supabase (`lcaavwhxeggboivzkhni`) inspection results

## 3. Work Performed

Cross-referenced every production readiness dimension against verified test runs, code guards, and SaaS platform configurations.

## 4. Verification Procedure

Consolidated directly observed outputs across Stages 01–11 (no synthetic pass claims).

## 5. Actual Readiness Gate Matrix

| Gate Category | Requirement | Current State | Gate Decision |
|---|---|---|---|
| **Build, Types, Lint & Format** | Zero syntax, type, formatting, or lint regressions | `format:check`, `typecheck`, `lint`, `next build` all pass | **GO** |
| **Unit & Privacy Guards** | Business logic, RLS helper checks, commercial price hiding | `32/32` Vitest files (`130/130` tests) passing; `0` npm prod vulnerabilities | **GO** |
| **Distributed Rate-Limiter Outage Policy** | High-risk routes do not amplify brute-force across isolates if Upstash fails | `"bounded-strict"` applied to 8 auth/profile/enquiry routes + tested | **GO (Code)**; Upstash keys unset (**CONDITIONAL**) |
| **PostgreSQL Schema & RLS** | All public tables protected by RLS; synced migrations | 28/28 tables RLS enabled; 10 migrations applied on `lcaavwhxeggboivzkhni` | **GO** |
| **Chromium End-to-End & WCAG AA** | Zero severe Axe violations, zero overflow (320px–1920px), GSAP/3D lifecycle | `96/99` Chromium E2E passed (`3` live-auth skipped) | **GO** |
| **Cross-Browser (`Firefox` / `WebKit`)** | Automated cross-engine verification | CI workflow configured on `ubuntu-latest`; awaits first push/CI run | **NOT VERIFIED (Pending Push/CI)** |
| **Isolated Staging DB & `phase36` Live Auth** | Real Customer/Shop/Admin login, RLS isolation, write workflows on non-prod DB | No staging Supabase (`tier_free` org has no branching) & no `QA_*` creds | **BLOCKED (User Decision Required)** |
| **Hosted Preview Parity** | Preview URL serves admin routes & allows automated QA | `SUPABASE_SERVICE_ROLE_KEY` missing on Vercel `preview`; SSO blocks unauthenticated CI | **BLOCKED (User Secrets Required)** |
| **Supabase Auth Leaked Password Protection** | HaveIBeenPwned compromise check enabled | Currently `WARN` disabled in Supabase Auth (`free` plan org) | **BLOCKED (User Dashboard/Plan Action)** |
| **Database Backups & PITR** | Automated daily backups / point-in-time recovery | `tier_free` lacks automated backups; manual `pg_dump` runbook documented | **CONDITIONAL (Risk Accepted on Free Tier or Upgrade to Pro)** |
| **External Error Monitoring & Log Drain** | Persistent off-platform error & telemetry alerting | `list_drains: []`; `@sentry/nextjs` not installed / DSN unset | **CONDITIONAL (Optional for Initial Soft Launch; Recommended Before Scale)** |

## 6. Overall Readiness Verdict

**STAGING / CONTROLLED PREVIEW CANDIDATE: READY (Pending User Commit/Push Approval)**  
**PUBLIC UNRESTRICTED PRODUCTION RELEASE: CONDITIONALLY BLOCKED** until:
1. User approves committing & pushing Phase 01–09 changes to a staging/preview branch so GitHub Actions verifies **Ubuntu Chromium/Firefox/WebKit (`cross_browser_smoke`)**.
2. User either provisions an isolated staging Supabase project (`buildmyrig-staging` or upgrades org to Pro) and runs **`phase36`** live-auth role isolation tests, **or** explicitly accepts pre-launch staging smoke risks.
3. User decides whether to upgrade Supabase to Pro (unlocking automated backups, PITR, branching, and Auth Leaked Password Protection) and attach Upstash Redis + Log Drain / Sentry secrets before public traffic.

## 7. Remaining Blockers

- Listed explicitly in Section 5 & Section 6 above. Zero code defects blocking staging submission.

## 8. Completion Status

**PASS (Decision Matrix Accurate & Complete; Production Deployment Strictly Held for User Sign-Off)**
