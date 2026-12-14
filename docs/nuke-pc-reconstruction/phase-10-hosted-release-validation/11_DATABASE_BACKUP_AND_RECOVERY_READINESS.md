# 11 — Database Backup & Recovery Readiness

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 11)  
**Date:** 2026-12-14

## Objective

Verify database backup and recovery readiness now that `buildmyrig-staging` (`izdveqmcwmjuvwgytpoj`) is provisioned and cleanly running all 21 SQL migrations, while accurately documenting Free-tier backup limitations and restore-drill status.

## Scope

- Production Supabase `buildmyrig` (`lcaavwhxeggboivzkhni`, `free` tier)
- Staging Supabase `buildmyrig-staging` (`izdveqmcwmjuvwgytpoj`, `free` tier, Postgres `17.12.0.002`)
- `supabase/migrations/0001`–`0021`, Vercel rollback targets (`list_deployments`)

## Work Performed

1. Verified deterministic greenfield provisioning: applying `0001`–`0021` cleanly reconstructed all 28 RLS-enabled tables, enums, RPCs, indexes, and 19 component categories on an empty PostgreSQL 17 instance (`buildmyrig-staging`).
2. Confirmed Supabase `free` tier provides **zero automated daily backups and zero Point-in-Time Recovery (PITR)** on both `lcaavwhxeggboivzkhni` and `izdveqmcwmjuvwgytpoj`.
3. Confirmed Vercel production rollback targets remain intact (`isRollbackCandidate: true`).

## Backup & Restore Record (Current State)

| Attribute | Current State |
|---|---|
| **Last Executed Restore Drill (`pg_dump` -> `pg_restore`)** | **NOT VERIFIED** (Not executed against a live data snapshot; clean-slate `0001`–`0021` provisioning verified on `izdveqmcwmjuvwgytpoj`) |
| **Automated Backups / PITR** | **Disabled** (`free` tier limitation; requires Supabase Pro `+$25/mo`) |
| **Manual Backup Standard** | `pg_dump --format=custom --no-owner --no-privileges`, AES-256 encrypted off-repo archive, >= 30-day retention |
| **App Bundle Rollback Target** | Ready on Vercel (`< 2 min` RTO) |

## Verification Method

- Live `0001`–`0021` staging database provisioning on `izdveqmcwmjuvwgytpoj` and `vercel-plugin_vercel` `list_deployments`.

## Actual Results

- Schema reproducibility from scratch (`0001`–`0021`): **PASS (`izdveqmcwmjuvwgytpoj`)**.
- Full `pg_dump` / `pg_restore` data-recovery drill & automated Pro backups/PITR: **NOT VERIFIED / BLOCKED**.

## Changes Made

- Applied full migration history deterministically to isolated staging DB `buildmyrig-staging`.

## Issues Discovered

- Production (`lcaavwhxeggboivzkhni`) still relies exclusively on manual `pg_dump` cadences unless upgraded to Supabase Pro before launch.

## Remaining Blockers

- Execute a manual `pg_dump` -> `pg_restore` snapshot drill into staging, and decide whether to enable Supabase Pro daily backups + PITR before opening Production traffic.

## Completion Status

**PARTIAL (`0001`–`0021` Greenfield Schema Rebuild Verified Live; Live Data Restore Drill & Pro PITR Pending)**
