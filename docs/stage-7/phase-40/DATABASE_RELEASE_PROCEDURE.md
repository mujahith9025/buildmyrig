# Phase 40 – Database Release & Migration Procedure

**Migrations Directory:** `supabase/migrations/` (`20` sequential SQL files: `0001_phase04_schema_reference.sql` through `0020_phase34_search_and_performance_indexes.sql`)  
**Safety Mandate:** **NEVER** run `supabase db reset` or destructive table drops in staging/production. Always apply forward additive migrations cleanly.

---

## 1. Verified Migration Sequence (`0001`–`0020`)

| Range | Functional Coverage | Critical Security / Integrity Artifacts |
| :--- | :--- | :--- |
| `0001`–`0004` | Core profiles, auth RLS, Super Admin onboarding, shops, storage, shop members | Role checks, shop approval states, multi-tenant `has_shop_member_role` / `is_super_admin` helpers |
| `0005`–`0006` | Master component catalogue, categories, shop-specific `shop_components` | Separation of public catalogue vs `shop_component_commercials` confidential tables |
| `0007`–`0009` | Customer `pc_builds`, build management RPCs (`save_pc_build_atomic`), summary prep | Owner-scoped RLS, immutable config snapshot prep |
| `0010`–`0015` | Enquiries (`create_enquiry_atomic`), WhatsApp tracking, shop inbox, lifecycle transitions (`transition_shop_enquiry_atomic`), notifications, follow-ups/reports | `idx_enquiries_customer_idempotency` unique index, `FOR UPDATE` row locking, append-only history/activities |
| `0016`–`0020` | Admin analytics indexes, advanced stock ledger (`adjust_shop_stock_atomic`), comparison/recommendations, shop reviews, global search/trigram indexes | `prevent_stock_movement_mutation` trigger, `guard_stock_ledger_tenant`, `shop_reviews` verified eligibility checks, search performance indexes |

---

## 2. Standard Safe Release Workflow (Staging -> Production)

1. **Pre-Release Migration Audit:**
   - Verify no destructive `DROP TABLE`, `TRUNCATE`, or unrestricted `GRANT ALL` statements exist in new migrations.
   - Confirm RLS is explicitly `ENABLE ROW LEVEL SECURITY` on every new table (`SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public'`).
2. **Pre-Migration Backup Snapshot:**
   - Before running any schema change on production Supabase, trigger/verify a fresh daily snapshot + confirm active WAL Point-in-Time Recovery (PITR) checkpoint timestamp.
3. **Dry-Run on Staging First:**
   - Link staging CLI (`supabase link --project-ref <staging-ref>`) and push migrations (`supabase db push`) — **never against production first**.
   - Run full `tests/e2e/phase36/role-workflows-backend.spec.ts` + query `EXPLAIN ANALYZE` checks on staging.
4. **Production Release Execution (After Approval):**
   - Link production ref (`supabase link --project-ref <prod-ref>`).
   - Execute `supabase db push --dry-run` and review exact SQL plan.
   - Apply during low-traffic maintenance window (`supabase db push`), immediately re-checking:
     - All tables remain RLS-enabled.
     - `shop_component_commercials` returns zero rows to `anon` and `CUSTOMER` JWT sessions.
     - `GET /api/v1/health` returns `{ ok: true, data: { status: "ok" } }`.
5. **Rollback Plan:**
   - Prefer forward-fix corrective migrations (e.g., `0021_rollback_...sql`) over downward destructive drops.
   - If a catastrophic migration corruption occurs, restore the production database to the exact pre-migration PITR timestamp into a clean recovery point and re-point Vercel env secrets if failover is invoked.
