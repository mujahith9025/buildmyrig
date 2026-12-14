# 03 — Supabase Migration & Database Validation

- **Completion Status:** PASS (Schema & Security Verified)

## Objective
Verify schema consistency, RLS enforcement, storage policies, and advisor telemetry on Supabase project `lcaavwhxeggboivzkhni` without executing destructive SQL or unapproved migrations.

## Scope
Repository `supabase/migrations/0001`–`0021` compared against live PostgreSQL `17.12.0.002` in `lcaavwhxeggboivzkhni` (`ap-south-1`).

## Repository Files Inspected
- `supabase/migrations/*.sql` (`21` files)
- Hosted metadata via `supabase_mcp` (`list_migrations`, `list_tables`, `get_advisors` security + performance, read-only SQL checks)

## Work Performed
Audited applied migration records, table list & row counts, storage bucket rules, and Supabase Security & Performance Advisor findings.

## Verification Procedure
Queried `list_migrations`, `list_tables(schemas=["public"])`, `get_advisors(type="security")`, `get_advisors(type="performance")`, and read-only `storage.buckets` metadata.

## Actual Results
- **Remote Applied Migrations (`10` consolidated records):** `phase04_schema_reference` (`20261213045230`) through `phase40_supabase_security_hardening` (`20261213051149`). Repo contains `21` granular files (`0001`–`0021`) representing the exact consolidated schema.
- **RLS Coverage:** **`28` of `28`** tables in `public` report `rls_enabled: true`. Seeded state confirms `component_categories` (`19` rows), `profiles` (`1` active `SUPER_ADMIN`), `audit_logs` (`1` row), and `0` sample shops/components/enquiries yet.
- **Storage Buckets:** `component-images` (public, `2 MB`, JPEG/PNG/WebP), `shop-assets` (public, `2 MB`, JPEG/PNG/WebP), `shop-verification-docs` (private, `10 MB`, PDF/JPEG/PNG).

## Issues Discovered (From Supabase Advisors — Non-Blocking / Post-Release Hardening)
1. **Security Advisor (`WARN`):** `auth_leaked_password_protection` is disabled in Supabase Auth settings (recommend enabling HaveIBeenPwned protection in Supabase Auth dashboard); `pg_trgm` extension sits in `public` (`extension_in_public`).
2. **Security Advisor (`WARN`):** Helper `SECURITY DEFINER` predicates (`current_app_role`, `is_super_admin`, etc.) and atomic RPCs flag `anon_security_definer_function_executable` (`5`) / `authenticated_security_definer_function_executable` (`9`). Helper functions intentionally evaluate caller RLS expressions; RPCs restrict `anon` execution via `0021`.
3. **Performance Advisor:** `20` `auth_rls_initplan` warnings (`auth.uid()` can be wrapped as `(select auth.uid())`), `31` `multiple_permissive_policies` notices, `41` unindexed FKs (`INFO`), and `47` unused indexes (`INFO` due to `0`-row empty staging tables).

## Changes Made
Zero production/remote DDL changes applied (in strict compliance with safety rules). Service-level query projections optimized separately in Stage 08.

## Remaining Limitations
Migration numbering on local (`21` files) vs hosted consolidated history (`10` entries) should be reconciled cleanly (`supabase migration repair` or baseline check) before relying on automated `supabase db push --include-all` in CI.
