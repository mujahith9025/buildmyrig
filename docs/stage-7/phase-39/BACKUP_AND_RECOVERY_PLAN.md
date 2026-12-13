# Phase 39 – Backup & Disaster Recovery Plan

**Project:** BuildMyRig  
**Target Persistence:** Supabase Managed PostgreSQL + Supabase Storage Buckets (`shop-media`, `component-media`) + Git Versioned Migrations (`supabase/migrations/0001` – `0020`)

> **Verification Status:** Because no managed production Supabase project is linked locally, the operational backup schedules and RPO/RTO targets below represent required **Stage 7 / Production Deployment Controls** that must be enabled and verified prior to customer launch.

---

## 1. Critical Assets & Backup Scope

| Asset Tier | Contents | Required Mechanism | Target Frequency |
| :--- | :--- | :--- | :--- |
| **Transactional Relational Data** | `profiles`, `shops`, `shop_members`, `component_categories`, `components`, `shop_components`, `shop_component_commercials`, `stock_movements`, `stock_reservations`, `pc_builds`, `enquiries`, `enquiry_items`, `enquiry_status_history`, `enquiry_follow_ups`, `shop_reviews`, `audit_logs`, `platform_settings` | Supabase Automated Daily Backups + **Point-in-Time Recovery (PITR)** WAL archiving | Daily snapshot + continuous WAL (target RPO <= 5 minutes with PITR enabled) |
| **Schema & Security Policies** | Versioned SQL DDL, RLS policies, triggers, and RPCs (`0001`–`0020`) | Git repository + migration checksum tracking | On every release tag / PR merge |
| **Uploaded Media Assets** | Shop logos/banners and master component product images (`Supabase Storage`) | Storage bucket versioning / scheduled cross-region bucket sync | Daily incremental mirror |
| **Secrets & Configuration** | `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SENTRY_DSN` | Deployment secrets manager (e.g., Vercel Environment Variables), never committed to Git | On secret rotation |

---

## 2. Recovery Objectives & Verification Procedure

- **Target RPO (Recovery Point Objective):** <= 5 minutes via Postgres PITR (or <= 24 hours if only daily snapshots are enabled — **PITR strongly recommended** before commercial launch because `stock_movements`, `enquiries`, and `audit_logs` are customer/vendor operational records).
- **Target RTO (Recovery Time Objective):** <= 60 minutes to restore database + redeploy Next.js application pointing to recovered Supabase instance.
- **Quarterly Restoration Drill (Pre-Launch Mandatory):**
  1. Restore latest production PITR snapshot into an isolated staging Supabase project (`staging-restore-verify`).
  2. Re-run row-count and checksum checks across `enquiries`, `shop_components`, `stock_movements`, `audit_logs`, and `profiles`.
  3. Confirm RLS policies remain active (`SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public'`) and verify commercial pricing isolation (`shop_component_commercials` inaccessible to anon/customer).
  4. Re-verify `GET /api/v1/health` returns `{ ok: true, data: { status: "ok" } }` cleanly.

---

## 3. Data Integrity & Corruption Containment

- `stock_movements`, `enquiry_status_history`, `enquiry_activities`, and `audit_logs` are append-only in PostgreSQL (`prevent_stock_movement_mutation`, `REVOKE UPDATE, DELETE`) to ensure forensic trace reconstruction during incident triage.
- Soft-delete (`deleted_at`) columns protect `shops`, `components`, `pc_builds`, `enquiries`, and `profiles` against accidental permanent cascade deletion.
