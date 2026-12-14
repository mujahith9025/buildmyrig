# 12 — Backup, Disaster Recovery & Rollback Plan

- **Completion Status:** PASS (Procedures Verified; Live Restore Rehearsal Not Executed on Live DB)

## Objective
Establish actionable recovery, backup, and rollback runbooks for application code, authentication, rate limiting, database migrations, and security incidents before release.

## Scope
Vercel deployments (`dpl_J6Vpc8MzH64rAgKLffwd16X15hD1`, `dpl_BWrJf83JvLyFc3c35ASy1WVkET6C`), Supabase `lcaavwhxeggboivzkhni`, Next.js/API configuration.

## Repository Files Inspected
- `supabase/migrations/*.sql`, `next.config.ts`, `src/lib/security/rate-limit.ts`
- Hosted Vercel deployment rollback candidates via `list_deployments` (`isRollbackCandidate: true`).

## Work Performed
Verified Vercel rollback candidate flags, inspected destructive/irreversible DDL risks across `supabase/migrations/`, and authored scenario-based recovery playbooks.

## Verification Procedure
Confirmed active rollback candidate deployment IDs on Vercel (`dpl_J6Vpc8MzH64rAgKLffwd16X15hD1`, `dpl_BWrJf83JvLyFc3c35ASy1WVkET6C`) and verified fail-open fallback behavior when distributed rate-limiting is unavailable.

## Actual Results & Scenario Playbooks
1. **Failed Application Deployment / Performance Regression / Broken Auth UI:** Trigger instant rollback in Vercel Dashboard (`Deployments -> Instant Rollback` to previous `isRollbackCandidate: true` deployment) or `npx vercel rollback`.
2. **Database Connectivity Outage:** Verify `GET /api/v1/health` (`status: "degraded"` indicates unreachable Supabase), inspect Supabase project status (`ap-south-1`), verify pooler/connection limits.
3. **Incorrect / Failing Database Migration (Irreversible Constraints/Data Changes):** Additive column/index migrations can be reversed with targeted forward-fix SQL; `DROP` / destructive column edits require restoring Supabase Point-In-Time Recovery / daily backup snapshot (`lcaavwhxeggboivzkhni`) BEFORE promoting broken code. Take a fresh manual backup checkpoint before every `supabase db push`.
4. **Rate-Limiter / Upstash Redis Outage:** Automated fail-open fallback (`checkDistributedRateLimit`) immediately shifts traffic to per-isolate sliding-window enforcement + throttled warning logs with zero outage; enable Vercel WAF challenge if active abuse coincides with Redis downtime.
5. **Commercial Privacy or Tenant-Isolation Incident:** Immediately disable affected public endpoint/shop visibility (`shops.is_active = false`), rotate compromised keys ONLY with owner authorization, audit `audit_logs`, and deploy hotfix + verify `price-guard.ts` unit/E2E gates.

## Issues Discovered
Restore-testing of a live Supabase backup snapshot was **NOT EXECUTED** (requires a dedicated non-production clone/branch per safety restrictions).

## Changes Made
Documentation runbook only; zero destructive operations performed.

## Remaining Limitations
Supabase backup retention tier and PITR recovery SLA depend on the project's Supabase billing plan and were not restore-tested against a live clone.
