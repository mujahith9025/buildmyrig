# 03 — Supabase Staging Isolation & Database Readiness

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 09 (Stage 03)  
**Date:** 2026-12-14  
**Supabase Project:** `buildmyrig` (`lcaavwhxeggboivzkhni`, `ap-south-1`, PostgreSQL `17.12.0.002`)

## 1. Objective

Inspect Supabase organization plan tier, project health, branching availability, migration parity, and database security/performance advisor lints to assess staging isolation options without altering live production schemas or data.

## 2. Files & Cloud State Inspected

- `supabase_mcp` read-only tools: `get_project`, `get_organization`, `list_branches`, `list_migrations`, `get_advisors` (`security` & `performance`).

## 3. Work Performed

1. Inspected Supabase organization `mujahith9025's Org` (`pqlkfjrtgguqlimdafre`) billing tier and branching capability.
2. Verified applied migrations on `lcaavwhxeggboivzkhni`.
3. Audited full PostgreSQL security and performance advisor findings on 2026-12-14.

## 4. Verification Procedure

- Direct MCP tool execution (`list_migrations`, `get_advisors` for `security` and `performance`).

## 5. Actual Results

- **Project Status:** `ACTIVE_HEALTHY`, PostgreSQL `17.12.0.002`, region `ap-south-1`.
- **Organization Plan:** `free` (`tier_free`).
- **Database Branches:** `[]` — **Supabase Branching is unavailable on the Free tier** (requires Supabase Pro plan or higher).
- **Applied Migrations:** All 10 migrations applied cleanly through `20261213051149_phase40_supabase_security_hardening`.
- **Security Advisors Summary (`get_advisors` `type=security`):**
  1. `auth_leaked_password_protection` (`WARN`): Disabled in Supabase Auth (HaveIBeenPwned check off).
  2. `extension_in_public` (`WARN`, 1 finding): `pg_trgm` installed in `public` schema.
  3. `anon_security_definer_function_executable` (`WARN`, 5 findings): Helper predicate functions (`current_app_role`, `has_shop_member_role`, `is_approved_shop_member`, `is_shop_owner_only`, `is_super_admin`) callable by `anon` via RPC (note: read-only boolean/role checks, though revoking direct RPC execute or schema isolation can be tightened later).
  4. `authenticated_security_definer_function_executable` (`WARN`, 9 findings): 5 helper functions + 4 atomic workflow RPCs (`adjust_shop_stock_atomic`, `create_enquiry_atomic`, `save_pc_build_atomic`, `transition_shop_enquiry_atomic`). Note: Server routes/services invoke these deliberately; revoking direct client RPC access without testing service context breaks callers if they run under user JWTs.
- **Performance Advisors Summary (`get_advisors` `type=performance`):**
  - 41 `unindexed_foreign_keys` (`INFO`) — low/audit foreign keys (`*_by`, secondary audit FKs).
  - 20 `auth_rls_initplan` (`WARN`) — RLS policies calling `auth.uid()` directly rather than `(select auth.uid())`.
  - 47 `unused_index` (`INFO`) — expected on low-traffic / pre-launch database before workload accumulates.
  - 31 `multiple_permissive_policies` (`WARN`) — combined admin + public/owner SELECT policies per role.

## 6. Issues Discovered

1. **No Isolated Supabase Staging Database:** Because `mujahith9025's Org` is on `tier_free`, preview branching is unavailable and only 1 active project (`lcaavwhxeggboivzkhni`) exists in the organization (`tier_free` allows up to 2 free projects org-wide only if a second dedicated `buildmyrig-staging` project is created by the user).
2. **Risk of Live-Auth Mutation on Production DB:** Running destructive E2E write workflows against `lcaavwhxeggboivzkhni` before staging isolation risks polluting live production tables.

## 7. Changes Made

- Zero schema mutations or live database writes performed.

## 8. Remaining Blockers

- **User Decision Required:** Either create a separate `buildmyrig-staging` Supabase project (second Free-tier project or Pro plan branching) OR upgrade org to Pro to unlock preview branches, automated backups, and Leaked Password Protection.

## 9. Completion Status

**PASS (Audit Complete) — Dedicated Staging DB Remains `BLOCKED` Pending User Provisioning**
