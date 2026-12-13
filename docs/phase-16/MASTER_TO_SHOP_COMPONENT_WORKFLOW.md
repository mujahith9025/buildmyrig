# Master-to-Shop Component Workflow

## 1. Central Governance Model

All hardware technical metadata (`brand`, `model_name`, `socket`, `ddr_generation`, `form_factor`, `tdp_watts`, `wattage_rating`, `specs`) lives centrally in `public.components` under Super Admin approval (`approval_status = 'APPROVED'`).

## 2. Shop Onboarding of Master Parts

1. Approved shop users (`OWNER`, `MANAGER`, `STAFF`) open **Add from Master Catalogue** inside `/shop/inventory` (`GET /api/v1/shop/inventory/master`).
2. `listMasterCatalogueForShop()` filters strictly to active, approved, non-deleted master components and tags each record with `alreadyInShop` (`true`/`false`) by checking existing `shop_components` rows for `scoped.shopId`.
3. Selecting **Add to Inventory** calls `POST /api/v1/shop/inventory` with `componentId`, initial `availabilityStatus`, `stockStatus`, optional `shopSku` / `leadTimeNote` / `internalNotes`, and optional `commercial` fields (processed only for `OWNER` / `MANAGER`).
4. `addMasterComponentToShop()`:
   - Checks `masterComp.approval_status === "APPROVED" && masterComp.is_active && masterComp.deleted_at === null` (`400 BAD_REQUEST` otherwise).
   - Prevents duplicate `(shop_id, component_id)` rows (`409 CONFLICT`).
   - Inserts into `public.shop_components` and records an audit event (`SHOP_INVENTORY_ADDED`) in `public.audit_logs`.

## 3. Master Specification Protection

- Ordinary shop owners cannot alter central component specs via inventory endpoints; `assertNoMasterSpecTampering()` throws `403 FORBIDDEN` if master specification keys are submitted.
- Missing parts that do not yet exist in the master catalogue continue to use the Phase 15 moderated proposal workflow (`POST /api/v1/shop/components/propose`), keeping unapproved submissions out of public listings until Super Admin review.
