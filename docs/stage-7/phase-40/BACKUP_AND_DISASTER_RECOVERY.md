# Phase 40 – Backup and Disaster Recovery Runbook

**Project:** BuildMyRig  
**Current Verification Status:** **Not configured against a live remote Supabase instance yet** (`.env.local` absent; `docs/stage-7/phase-39/BACKUP_AND_RECOVERY_PLAN.md` established architectural requirements). This document defines exact production recovery procedures once Supabase Pro / PITR is provisioned.

---

## 1. Backup Scope, Frequency & Retention Targets

| Asset | Production Target Mechanism | Recommended Schedule | Retention Target | Status |
| :--- | :--- | :--- | :--- | :--- |
| **PostgreSQL Database** | Supabase Automated Backups + **Point-in-Time Recovery (PITR)** WAL archiving | Daily base backup + continuous WAL stream | 7–30 days PITR history | **Pending (Requires Supabase Pro PITR activation)** |
| **File Storage (`shop-media`, `component-media`)** | Cross-region S3 / Storage object sync job | Daily incremental sync | 30 days object version history | **Pending (Requires cloud storage setup)** |
| **Application Source & Migrations (`0001`–`0020`)** | Git repository + immutable CI build artifacts | Every commit & release tag | Permanent Git history | **Pending (Requires Git remote push)** |

---

## 2. Recovery Procedures

### A. Database Corruption / Accidental Deletion Recovery (PITR)
1. **Pause Writes:** Toggle maintenance notice or temporarily disable mutating traffic if data divergence is ongoing.
2. **Identify Clean Timestamp:** Determine exact pre-incident UTC timestamp from `audit_logs` / Sentry logs.
3. **Restore to Staging Verification Project First (Never blindly overwrite):**
   - Restore PITR snapshot into an isolated recovery project or Supabase branch.
   - Verify row counts (`profiles`, `shops`, `components`, `shop_components`, `enquiries`, `stock_movements`).
   - Confirm RLS enabled (`rowsecurity = true`) and zero price exposure.
4. **Promote / Cut Over:** Update `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in Vercel Production if switching instances, or promote PITR recovery in Supabase Console and redeploy cleanly.

### B. Failed Application Deployment Rollback
1. **Instant Vercel Rollback:** Re-promote the previous known-good immutable Vercel deployment via Vercel Dashboard (`Deployments -> Instant Rollback`) or `vercel rollback`.
2. **Verify Health:** Poll `/api/v1/health` + smoke-test `/`, `/shops`, `/builder`, and `/login`.

### C. Incident Response Triage Checklist
1. Check `/api/v1/health` and Supabase status dashboard.
2. Inspect structured logs (`requestId`) and Supabase Auth/Postgres logs for error spikes.
3. If a cross-tenant or commercial pricing breach is ever suspected, immediately revoke active `SUPABASE_SERVICE_ROLE_KEY`, suspend compromised shop/admin accounts via Super Admin `audit_logs`, preserve forensic tables (`audit_logs`, `stock_movements`), and execute security postmortem.
