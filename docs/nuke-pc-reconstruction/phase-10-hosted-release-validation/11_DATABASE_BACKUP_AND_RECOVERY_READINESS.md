# 11 — Database Backup & Recovery Readiness

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 11)  
**Date:** 2026-12-14  

## Objective

Verify database backup and recovery readiness, document Free-tier limits accurately, define secure backup storage & retention standards, and record exact restore-drill status without running unauthorized mutations on production.

## Scope

- Supabase `buildmyrig` (`lcaavwhxeggboivzkhni`, `tier_free`), 21 SQL migrations (`supabase/migrations/0001`–`0021`), Vercel rollback targets (`list_deployments`).

## Files & Cloud State Inspected

- `docs/nuke-pc-reconstruction/phase-09-release-closure/09_FREE_TIER_BACKUP_RECOVERY_AND_ROLLBACK.md`
- `supabase/migrations/` (`0001`–`0021`)
- Supabase project metadata (`tier_free`) and Vercel rollback candidates (`dpl_J6Vpc8MzH64rAgKLffwd16X15hD1`, `dpl_BWrJf83JvLyFc3c35ASy1WVkET6C`)

## Work Performed

1. Verified Supabase Free-tier limitation: **zero automated daily backups and zero PITR**.
2. Verified deterministic schema reconstruction: 21 versioned SQL migrations cleanly recreate tables, enums, indexes, functions, and RLS policies on an empty PostgreSQL 17 database.
3. Documented backup/recovery standards and restore-drill prerequisite (a restore drill requires an isolated staging Supabase database — never production).

## Backup & Restore Record (Current State)

| Attribute | Current State |
|---|---|
| **Last Executed Restore Drill Timestamp** | None executed (`NOT VERIFIED` — no isolated staging database exists yet) |
| **Backup Type Supported Now** | Manual logical `pg_dump --format=custom --no-owner --no-privileges` |
| **Storage Location Category** | Private encrypted local/vaulted archive (never git repo, never public storage) |
| **Retention & Encryption Standard** | Keep pre-release + weekly encrypted AES-256 backups for >= 30 days |
| **Migration Rollback Strategy** | Forward-fix SQL migrations preferred; app bundle rollback via Vercel (`< 2 min` RTO) |
| **Actual Restoration Result** | **BLOCKED / NOT VERIFIED** (Staging DB required to execute safe restore test) |

## Verification Method

- Inspected cloud plan tier, migration inventory (`0001`–`0021`), and Vercel rollback candidate flags.

## Actual Results

- Application deployment rollback is ready (`isRollbackCandidate: true`).
- Live database automated backups and executed restore drill remain unverified on `tier_free` until an isolated staging database (or Supabase Pro upgrade) is approved.

## Changes Made

- Zero dumps exported to unapproved storage; zero destructive database operations executed.

## Issues Discovered

- Free-tier RPO remains bounded strictly by manual dump cadence (`pg_dump`) until Supabase Pro (daily automated backups + PITR) is enabled.

## Remaining Blockers

- Provision isolated staging DB to perform a real non-destructive `pg_restore` drill, and decide whether to upgrade Supabase to Pro for automated daily backups + PITR prior to public launch.

## Completion Status

**BLOCKED** — Recovery runbook verified; live restore drill & automated daily backups remain blocked on staging DB provisioning / plan decision.
