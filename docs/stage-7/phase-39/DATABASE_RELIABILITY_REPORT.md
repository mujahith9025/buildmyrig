# Phase 39 – Database Reliability & Transaction Architecture Report

**Project:** BuildMyRig  
**Database Platform:** Supabase PostgreSQL (`20` versioned migrations under `supabase/migrations/0001` – `0020`)  
**Validation Scope:** SQL schema/constraint audit, RPC transaction review, index inspection, and Vitest deterministic concurrency simulation.

---

## 1. Atomic Transactions & Locking Mechanisms Audited

| Operation | Database Artifact / Service | Atomicity & Consistency Guarantee | Verified Evidence |
| :--- | :--- | :--- | :--- |
| **Customer PC Build Save** | `save_pc_build_atomic` (`0007`/`0008`), `src/services/builder.service.ts` | Replaces parent build row + `pc_build_items` snapshot inside single PL/pgSQL transaction; increments `version`; denies cross-customer updates. | `REL-CONC-04`, `tests/unit/phase19-builder.test.ts` |
| **Enquiry Creation & Snapshots** | `create_enquiry_atomic` (`0010_phase23_enquiries.sql`), `src/services/enquiry.service.ts` | Inserts frozen `enquiries`, `enquiry_items`, initial `enquiry_status_history` (`NEW`), `enquiry_activities`, and `audit_logs` atomically; enforces `idx_enquiries_customer_idempotency` unique index + `23505` replay lookup. | `0010_phase23_enquiries.sql`, `REL-CONC-03` |
| **Enquiry Status Transition** | `transition_shop_enquiry_atomic` (`0013_phase26_enquiry_lifecycle.sql`) | Acquires row-level lock (`SELECT ... FOR UPDATE`), verifies tenant `shop_id`, checks optimistic `p_expected_version` (`CONFLICT_STALE_VERSION`) and current status (`CONFLICT_STATUS_CHANGED`), increments `version`, writes append-only history + activity. | `0013_phase26_enquiry_lifecycle.sql`, `tests/unit/phase26-enquiry-lifecycle.test.ts` |
| **Shop Stock Adjustment** | `adjust_shop_stock_atomic` (`0017_phase30_advanced_inventory.sql`), `src/services/shop-stock.service.ts` | Acquires `FOR UPDATE` row lock on `shop_components`, checks `expectedVersion`, enforces `CHECK (reserved_quantity <= stock_quantity)` and `stock_quantity >= 0`, generates immutable `stock_movements` row. | `0017_phase30_advanced_inventory.sql`, `REL-CONC-02` |
| **Stock Movement Ledger** | `prevent_stock_movement_mutation` trigger (`0017_phase30_advanced_inventory.sql`) | `BEFORE UPDATE OR DELETE` trigger raises exception and `REVOKE UPDATE, DELETE ... FROM authenticated, anon` prevents historical tampering. | `0017_phase30_advanced_inventory.sql` (lines 85–99) |
| **Tenant Guard Triggers** | `guard_stock_ledger_tenant()` (`0017_phase30_advanced_inventory.sql`) | Verifies `shop_components.shop_id` & `component_id` match before allowing ledger/reservation writes. | `0017_phase30_advanced_inventory.sql` (lines 127–157) |

---

## 2. Database Constraints & Scalability Indexes Verified

- **Referential Integrity:** Foreign keys with strict `ON DELETE RESTRICT` on commercial/owner records (`enquiries.customer_id`, `enquiries.shop_id`, `stock_movements.performed_by`) and `ON DELETE CASCADE` on child snapshot items (`enquiry_items`, `pc_build_items`, `stock_movements`).
- **Generated Stock Consistency:** `shop_components.available_quantity` uses `GENERATED ALWAYS AS (GREATEST(stock_quantity - reserved_quantity, 0)) STORED` to prevent drift between stocked vs reserved counts.
- **Performance Indexes:** Covered across migrations `0001`–`0020`, including `idx_enquiries_customer_idempotency`, `idx_enquiries_customer_created`, `idx_shop_components_stock_levels`, `idx_stock_movements_shop_created`, `idx_stock_reservations_shop_status_expiry`, plus Phase 29 analytics and Phase 34 search/trigram indexes (`0020_phase34_search_and_performance_indexes.sql`).

---

## 3. Environment Limitation & Pre-Production Check Required

- **Staging Migration Replay Needed:** All 20 migrations exist cleanly as SQL files, but no live PostgreSQL instance is attached in this local workspace. Before go-live, execute `supabase db push` (or ordered migration deployment) against a clean staging database, verify `EXPLAIN ANALYZE` on high-cardinality search/inbox queries, and verify Supabase connection pooler (`PgBouncer` transaction mode) sizing under expected concurrency.
