# Phase 20 Database Schema Additions (`0008_phase20_build_management.sql`)

## 1. Altered Columns on `public.pc_builds`

Extending `supabase/migrations/0007_phase19_pc_builds.sql`:
- `version INT NOT NULL DEFAULT 1 CHECK (version >= 1)`: Monotonic per-build revision counter incremented on save edits and renames.
- `workflow_status VARCHAR(40) NOT NULL DEFAULT 'DRAFT'`: Persisted customer-facing readiness status (`DRAFT | INCOMPLETE | NEEDS_COMPATIBILITY_REVIEW | INCOMPATIBLE | READY_FOR_ENQUIRY`).
- `duplicated_from_build_id UUID REFERENCES public.pc_builds(id) ON DELETE SET NULL`: Optional lineage reference linking copied builds back to their source build without coupling updates or deletions.
- **Index**: `idx_pc_builds_duplicated_from` on `(duplicated_from_build_id) WHERE duplicated_from_build_id IS NOT NULL`.

## 2. Transactional Stored Function (`public.save_pc_build_atomic`)

- Parameters: `p_customer_id`, `p_build_id`, `p_shop_id`, `p_name`, `p_purpose`, `p_purpose_notes`, `p_compatibility_status`, `p_compatibility_report`, `p_estimated_load_watts`, `p_recommended_psu_watts`, `p_build_status`, `p_workflow_status`, `p_duplicated_from_build_id`, `p_items (JSONB)`.
- Enforces `customer_id = p_customer_id AND deleted_at IS NULL` inside PostgreSQL before incrementing `version` and replacing `public.pc_build_items`.

## 3. Privacy & RLS Notes

- Zero price, cost, margin, discount, or quotation columns exist on `public.pc_builds` or `public.pc_build_items`.
- Existing RLS policies `pc_builds_customer_own`, `pc_build_items_customer_own`, and `pc_builds_admin_read` remain active.
