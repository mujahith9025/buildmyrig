# 08 — Supabase Auth Hardening & Database Advisor Review

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 09 (Stage 08)  
**Date:** 2026-12-14  

## 1. Objective

Inspect Supabase Auth security posture (including Leaked Password Protection), PostgreSQL `public` schema exposure advisories, and RLS policy design to document actionable hardening decisions without introducing breaking live-DB changes.

## 2. Files & Cloud State Inspected

- `supabase_mcp` `get_advisors` (`type="security"`) on `lcaavwhxeggboivzkhni`
- `supabase_mcp` `get_advisors` (`type="performance"`) on `lcaavwhxeggboivzkhni`
- `supabase_mcp` `list_migrations` on `lcaavwhxeggboivzkhni`

## 3. Work Performed

1. Executed live Supabase security advisor check (`2026-12-14T06:47:06Z`).
2. Evaluated every `WARN` finding against application behavior and Free-tier platform limits.

## 4. Verification Procedure

- Direct MCP execution of `get_advisors` (`security` and `performance`).

## 5. Actual Results

### Live Supabase Security Advisor Findings

| Lint Rule | Level | Count | Root Cause & Risk Assessment |
|---|---|---|---|
| `auth_leaked_password_protection` | `WARN` | 1 | HaveIBeenPwned password breach screening is **disabled** in Supabase Auth. Availability in Supabase Auth typically requires Pro plan or manual dashboard toggle where supported. |
| `extension_in_public` (`pg_trgm`) | `WARN` | 1 | `pg_trgm` resides in `public`; moving it requires updating search index operator classes safely via migration tested on staging first. |
| `anon_security_definer_function_executable` | `WARN` | 5 | `current_app_role`, `has_shop_member_role`, `is_approved_shop_member`, `is_shop_owner_only`, `is_super_admin` are `SECURITY DEFINER` helpers used by RLS expressions. Because RLS policies evaluate under calling roles, revoking `EXECUTE` from `anon` without careful testing can break public RLS evaluation! |
| `authenticated_security_definer_function_executable` | `WARN` | 9 | Includes the 5 RLS helpers plus 4 atomic RPC workflows (`adjust_shop_stock_atomic`, `create_enquiry_atomic`, `save_pc_build_atomic`, `transition_shop_enquiry_atomic`). All 4 enforce `p_*_id` / role assertions inside PL/pgSQL and are called by Next.js server services. |

## 6. Issues Discovered

1. **Disabled Compromised-Password Screening (`auth_leaked_password_protection`):** Users can currently set common breached passwords unless length/complexity is supplemented by HaveIBeenPwned checks in Supabase Auth.
2. **Free-Tier Feature Constraint:** Enabling Supabase's managed HaveIBeenPwned Auth protection may require upgrading `mujahith9025's Org` from `free` to `pro` (dashboard check needed by project owner).

## 7. Changes Made

- Zero unauthorized live Auth/DDL mutations made to production project `lcaavwhxeggboivzkhni`.

## 8. Remaining Blockers

- **User Action Required:** Inspect Authentication -> Attack Protection / Password Settings in Supabase Dashboard for `lcaavwhxeggboivzkhni` (upgrade org plan to Pro if gated by billing tier) and enable Leaked Password Protection.
- Stage any future `pg_trgm` schema move (`extensions`) or RPC `REVOKE` refinements on staging DB before applying to production.

## 9. Completion Status

**BLOCKED (External Auth Setting Requires User Dashboard/Plan Action)**
