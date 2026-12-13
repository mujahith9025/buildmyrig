# Phase 15 – Super Admin Catalogue & Approval Workflow

## 1. Admin Management Screens

- **Master List (`/admin/components`, `AdminComponentsClient`):**
  - Tabs: `All`, `Approved`, `Pending`, `Rejected`, `Archived`.
  - Filters: Text Search (`brand`, `model_name`, `sku_code`, `slug`), Category, Manufacturer, and **`Incomplete`** compatibility attributes toggle.
  - Paginated (`page`, `pageSize` max `48`) via `GET /api/v1/admin/components`.
- **Detail, Images & Lifecycle (`/admin/components/[id]`, `AdminComponentDetailClient`):**
  - Edit all typed compatibility columns and `specs` JSONB (`PATCH /api/v1/admin/components/[id]`).
  - Upload, reorder/promote primary, and remove images (`POST`/`PATCH`/`DELETE /api/v1/admin/components/[id]/images`).
  - Execute `APPROVE`, `REJECT` (mandatory reason), `ACTIVATE`, `DEACTIVATE`, or soft `ARCHIVE` (`POST /api/v1/admin/components/[id]/review`).

---

## 2. Shop Proposal Governance (`Task 7`)

- `POST /api/v1/shop/components/propose` allows an approved shop (`SHOP_INVENTORY_MANAGE`) to submit a new hardware SKU.
- Server forces `approval_status = 'PENDING_APPROVAL'`, `is_active = false`, and `submitted_by_shop_id = actor.shopId`.
- PostgreSQL `guard_component_approval_columns()` blocks non-admins from self-publishing.
- Super Admin review runs `assessCompatibilityReadiness()` before `APPROVE` succeeds.
