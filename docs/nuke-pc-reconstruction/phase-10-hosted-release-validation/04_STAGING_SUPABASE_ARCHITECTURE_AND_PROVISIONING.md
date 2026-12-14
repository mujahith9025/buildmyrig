# 04 — Staging Supabase Architecture & Provisioning Plan

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 04)  
**Date:** 2026-12-14  

## Objective

Evaluate staging Supabase architecture options against live organization constraints and prepare an isolated, safe provisioning plan that protects production data, storage, and customer accounts.

## Scope

- Supabase organization `pqlkfjrtgguqlimdafre` (`mujahith9025's Org`), existing projects, migration set (`0001`–`0021`), storage buckets, and cost/security trade-offs.

## Files & Cloud State Inspected

- `supabase_mcp` `list_projects` and `get_organization` (inherited verified org tier `free` + live project list)
- `supabase/migrations/` (`0001`–`0021`, 21 SQL migration files)
- `supabase/README.md` (5 storage buckets documented: `component-images`, `shop-assets`, `user-avatars`, `build-attachments`, `shop-verification-docs`)

## Work Performed

1. Inspected active projects inside `mujahith9025's Org` (`pqlkfjrtgguqlimdafre`) via `list_projects`:
   - `buildmyrig` (`lcaavwhxeggboivzkhni`, `ap-south-1`, **`ACTIVE_HEALTHY`** — Production)
   - `webinspect-ai` (`cyiyadacwuswegvysnte`, `ap-south-1`, **`ACTIVE_HEALTHY`**)
   - `Deenly` (`crdbbvvpwlylfcvocrji`, `INACTIVE`)
   - `safesteps` (`wnwmuzvbtdcaktqpvbgx`, `INACTIVE`)
2. Evaluated three concrete staging architectures cleanly.

## Architecture Options Comparison

| Option | Isolation & Features | Cost Impact | Operational Complexity | Recommendation |
|---|---|---|---|---|
| **Option A — Pause 1 inactive/unused project OR use a separate Free Supabase Org to create `buildmyrig-staging` (`ap-south-1`)** | Separate database, auth user pool, service-role key, and storage buckets; 21 migrations push cleanly via `supabase db push` | **\$0 / month** (within Free tier limits if slot freed in org or 2nd Free org used) | Low; separate project ref `SUPABASE_STAGING_PROJECT_REF` + manual `pg_dump` backups | **Recommended if staying on Free tier** |
| **Option B — Upgrade `mujahith9025's Org` to Supabase Pro + Branching Add-on** | Native Preview/Staging DB branching per Git branch, automated daily backups + PITR, and Auth Leaked Password Protection unlocked | **\$25/mo org base + add-on (~+\$10/mo for branching/compute per branch)** | Lowest ongoing sync friction; built-in governance | **Recommended for production readiness & scale** |
| **Option C — Reuse Production DB (`lcaavwhxeggboivzkhni`) for staging/QA** | Violates non-negotiable staging isolation; pollutes production tables, mixes QA and customer PII, breaks non-mutation rules | \$0 | Unacceptable risk | **REJECTED** |

## Verification Method

- Live `list_projects` check confirming Free-tier 2-active-project slot consumption (`buildmyrig` + `webinspect-ai`).
- Migration sequence inspection (`0001`–`0021`).

## Actual Results

- Confirmed `mujahith9025's Org` already uses both active Free-tier project slots (`buildmyrig` + `webinspect-ai`), so creating a new project inside the same Free org without pausing/deleting a project or upgrading to Pro is blocked by quota.
- Confirmed all 21 SQL migrations under `supabase/migrations/` are self-contained and ready for `supabase db push --include-all` onto a fresh staging target, alongside the 5 storage buckets (`component-images`, `shop-assets`, `user-avatars`, `build-attachments`, `shop-verification-docs`).

## Proposed Type B Approval Options

**Choose one before execution:**
- **Path A (\$0/mo):** Free an active slot on `mujahith9025's Org` (or create a dedicated staging org), create `buildmyrig-staging` in `ap-south-1`, apply migrations `0001`–`0021`, create the 5 storage buckets, and set GitHub `vars.SUPABASE_STAGING_PROJECT_REF`, `NEXT_PUBLIC_STAGING_SUPABASE_URL`, `NEXT_PUBLIC_STAGING_SUPABASE_ANON_KEY`, plus Vercel Preview envs.
- **Path B (Paid Pro Tier, ~\$25+/mo):** Upgrade `mujahith9025's Org` to Supabase Pro, enabling Preview/Staging branching, automated daily backups/PITR, and HaveIBeenPwned Leaked Password Protection.

## Changes Made

- Zero Supabase projects created, paused, or upgraded.

## Issues Discovered

- Free-tier 2-active-project quota is currently full (`buildmyrig` + `webinspect-ai`).

## Remaining Blockers

- User decision between Option A (slot-freed/second Free project) vs Option B (Pro upgrade) and explicit approval to provision.

## Completion Status

**BLOCKED** — Staging architecture options and migration steps documented cleanly; provisioning awaits explicit user approval.
