# 11 — Database Backup & Recovery Readiness

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 11)  
**Date:** 2026-12-14

## Objective

Verify database backup and recovery readiness under the user-approved **Supabase Free Tier (\$0/mo)** strategy by automating and executing a real non-destructive PostgreSQL 17 **`pg_dump` -> `pg_restore`** recovery drill without modifying Production (`lcaavwhxeggboivzkhni`) or Staging QA (`izdveqmcwmjuvwgytpoj`).

## Scope

- `.github/workflows/backup-recovery-drill.yml`
- Production Supabase `buildmyrig` (`lcaavwhxeggboivzkhni`, `free` tier) -> ephemeral PostgreSQL 17 service container inside GitHub Actions Ubuntu `24.04` runner

## Work Performed

1. Created [backup-recovery-drill.yml](../../../.github/workflows/backup-recovery-drill.yml) (`workflow_dispatch` + `staging` path trigger) using existing GitHub Secrets (`SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`).
2. Executed GitHub Actions Run **`49313891978`** (Job `151738503414`, `1m2s`):
   - Resolved Production `lcaavwhxeggboivzkhni`'s IPv4 Session Pooler host via Supabase Management API.
   - Ran `pg_dump --format=custom --no-owner --no-privileges --schema=public --schema=supabase_migrations` inside `postgres:17`, producing a `216K` verified custom dump (`/tmp/bmr-drill/prod_pre_release.dump`).
   - Restored cleanly into an ephemeral `postgres:17` database with `pg_restore --exit-on-error` (filtering only the pre-existing `SCHEMA - public` TOC line while keeping 100% of tables, `public.gin_trgm_ops` indexes, functions, RLS policies, triggers, and data).
   - Verified post-restore assertions inside PostgreSQL: **`tables=28, rls=28, migrations=10, categories=19, profiles=1`**.
   - Shredded ephemeral dump files immediately (`rm -rf /tmp/bmr-drill`; zero artifact uploads).

## Backup & Restore Record (Current State)

| Attribute | Verified State |
|---|---|
| **Last Executed Restore Drill Timestamp** | **2026-12-14T14:51:33Z** (GitHub Actions Run `49313891978` — **PASS**) |
| **Dump Format & Size Verified** | Custom-format PostgreSQL 17 (`216K`, `pg_dump` over Session Pooler) |
| **Post-Restore Verification** | `28/28` public tables (`28/28` RLS), `10` consolidated prod migrations, `19` categories, `1` profile — `0` errors |
| **Automated Daily Backups / PITR** | **Not enabled (Supabase Free Tier \$0/mo approved by user)** — manual/scheduled encrypted off-repo dumps recommended |
| **App Bundle Rollback Target** | Ready on Vercel (`< 2 min` RTO) |

## Completion Status

**PASS (Manual `pg_dump` -> `pg_restore` Recovery Drill Verified; Free-Tier Auto-Backup/PITR Trade-off Accepted)**
