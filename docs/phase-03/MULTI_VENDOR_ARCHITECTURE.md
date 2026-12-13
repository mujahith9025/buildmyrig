# Phase 03 – Multi-Vendor Data & Tenant Isolation Architecture

**Date:** 2026-12-11  
**Scope:** Multi-shop tenant isolation (`Task 3`), canonical vs. shop-scoped data ownership, and core relational entity topology.

---

## 1. Multi-Vendor Entity-Relationship Overview

```mermaid
erDiagram
    PROFILES ||--o{ SHOPS : "owns"
    PROFILES ||--o{ SAVED_BUILDS : "creates"
    PROFILES ||--o{ ENQUIRIES : "submits"
    SHOPS ||--o{ SHOP_COMPONENT_INVENTORY : "manages availability"
    SHOPS ||--o{ SHOP_PRIVATE_PRICING : "holds private costs"
    SHOPS ||--o{ ENQUIRIES : "receives"
    SHOPS ||--o{ ENQUIRY_INTERNAL_NOTES : "records private notes"

    CATEGORIES ||--o{ COMPONENTS : "classifies"
    COMPONENTS ||--o{ SHOP_COMPONENT_INVENTORY : "stocked by"
    COMPONENTS ||--o{ SAVED_BUILD_ITEMS : "referenced in"

    SAVED_BUILDS ||--o{ SAVED_BUILD_ITEMS : "contains"
    ENQUIRIES ||--o{ ENQUIRY_ITEMS : "snapshots"
    ENQUIRIES ||--o{ ENQUIRY_STATUS_HISTORY : "tracks"
    ENQUIRIES ||--o{ ENQUIRY_INTERNAL_NOTES : "annotates"
```

---

## 2. Canonical vs. Tenant-Owned Data Boundaries

BuildMyRig strictly separates **platform-shared canonical hardware truth** from **shop-isolated operational records**:

| Data Domain | Ownership | Isolation & Governance Rule |
| :--- | :--- | :--- |
| **Master Catalogue (`categories`, `components`)** | **Platform (`SUPER_ADMIN`)** | Shared across all approved shops so hardware compatibility rules, TDP/wattage, sockets, and physical dimensions stay consistent and normalized. Zero prices stored here. |
| **Shop Profile (`shops`)** | **Shop Owner** (Gated by `SUPER_ADMIN`) | Each shop has its own `id`, `slug`, `owner_user_id`, `approval_status` (`PENDING_APPROVAL \| APPROVED \| REJECTED \| SUSPENDED`), `city`, `service_areas`, `fulfillment_modes`, `whatsapp_number`, `logo_url`, `banner_url`. Only `APPROVED` & `is_active` shops appear publicly. |
| **Shop Component Availability (`shop_component_inventory`)** | **Shop-Isolated (`shop_id`)** | Maps `(shop_id, component_id)` with `is_enabled`, `availability_status` (`IN_STOCK \| ON_ORDER \| OUT_OF_STOCK`), and `lead_time_note`. Shop A cannot alter or query Shop B's unpublished draft state. |
| **Shop Private Costs (`shop_private_pricing`)** | **Shop-Isolated (`shop_id`)** *(if `UD-04` approved)* | Holds `private_purchase_cost` and `private_selling_price`. Strictly inaccessible to Customers, Anonymous users, and competing shops via PostgreSQL RLS. |
| **Customer Enquiries (`enquiries`, `enquiry_items`)** | **Customer (`customer_id`) + Target Shop (`shop_id`)** | Each enquiry binds to **one** `shop_id`. Shop A sees only `WHERE shop_id = shopA.id`; Shop B never sees customer enquiries or history with Shop A. |
| **Shop Notes & Follow-Ups (`enquiry_internal_notes`)** | **Shop-Isolated (`shop_id`)** | Private call notes, offline quote references, and `next_follow_up_at` visible only to the owning shop (`SHOP_OWNER`). Strictly hidden from Customers and other shops. |

---

## 3. Tenant Isolation Guarantees (`Shop A` vs. `Shop B`)

1. **Derived `shop_id` on Server:** Shop Owner endpoints **never** accept `shopId` as a trusted query parameter or JSON body field to authorize access. The server always resolves `ownShop = SELECT id, approval_status FROM shops WHERE owner_user_id = auth.uid()`.
2. **PostgreSQL RLS Predicate:** Every shop-owned table enforces:
   ```sql
   EXISTS (
     SELECT 1 FROM shops s
     WHERE s.id = table_row.shop_id
       AND s.owner_user_id = auth.uid()
       AND s.approval_status = 'APPROVED'
   )
   ```
3. **Cross-Shop Customer Privacy:** In `SHOP-11` (Shop-Scoped Customer History), querying a customer's prior builds/enquiries filters strictly by `shop_id = ownShop.id AND customer_id = targetCustomerId`. Shop Owners cannot inspect what a customer inquired about at competing shops.
4. **Shop Suspension Isolation:** When a Super Admin sets `approval_status = 'SUSPENDED'`, customer shop discovery hides the shop immediately, new enquiries fail at step 2 of `rpc.submit_enquiry`, and shop inventory/enquiry mutation routes return `403 SHOP_SUSPENDED`.

---

## 4. Multi-Vendor Scalability Readiness (`Task 8`)

- **Multiple Staff per Shop (Future `P2+`):** Currently 1 `owner_user_id` maps 1:1 to a `shops` row; reserving a `shop_members (shop_id, user_id, member_role)` bridge table allows future shop staff accounts without rewriting RLS patterns.
- **Multi-Location / City Filtering:** Indexed `shops(approval_status, is_active, city)` + `service_areas` supports scaling from local cities to nationwide multi-branch dealers.
