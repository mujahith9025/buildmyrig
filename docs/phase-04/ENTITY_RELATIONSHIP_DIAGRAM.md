# Phase 04 – Entity Relationship Diagram (ERD)

**Date:** 2026-12-11  
**Scope:** Complete relational topology across Identity, Multi-Vendor Shops, 18-Category Catalogue, Saved PC Builds, Immutable Enquiries, and Governance Tables (`22` tables).

---

## 1. Master Entity-Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 identity"
    PROFILES ||--o{ CUSTOMER_ADDRESSES : "saves autofill addresses"
    PROFILES ||--o{ SHOPS : "owns"
    PROFILES ||--o{ SHOP_MEMBERS : "belongs to"
    PROFILES ||--o{ PC_BUILDS : "authors"
    PROFILES ||--o{ ENQUIRIES : "submits"
    PROFILES ||--o{ NOTIFICATIONS : "receives"
    PROFILES ||--o{ AUDIT_LOGS : "triggers"

    SHOPS ||--o{ SHOP_MEMBERS : "employs"
    SHOPS ||--o{ SHOP_INVITATIONS : "issues staff invites"
    SHOPS ||--o{ SHOP_COMPONENTS : "stocks"
    SHOPS ||--o{ PC_BUILDS : "selected in"
    SHOPS ||--o{ ENQUIRIES : "receives"
    SHOPS ||--o{ SHOP_REVIEWS : "rated by"

    SHOP_COMPONENTS ||--o| SHOP_COMPONENT_COMMERCIALS : "isolates private costs"
    COMPONENT_CATEGORIES ||--o{ COMPONENTS : "categorizes"
    COMPONENT_CATEGORIES ||--o{ PC_BUILD_ITEMS : "slots"
    COMPONENTS ||--o{ COMPONENT_IMAGES : "displays"
    COMPONENTS ||--o{ SHOP_COMPONENTS : "available at"
    COMPONENTS ||--o{ PC_BUILD_ITEMS : "selected in"
    COMPONENTS ||--o{ ENQUIRY_ITEMS : "referenced in"

    PC_BUILDS ||--o{ PC_BUILD_ITEMS : "contains"
    PC_BUILDS ||--o{ ENQUIRIES : "originates"

    ENQUIRIES ||--o{ ENQUIRY_ITEMS : "snapshots"
    ENQUIRIES ||--o{ ENQUIRY_STATUS_HISTORY : "logs transitions"
    ENQUIRIES ||--o{ ENQUIRY_INTERNAL_NOTES : "isolates private notes"
    ENQUIRIES ||--o| SHOP_REVIEWS : "verified by"
```

---

## 2. Key Relationship & Cardinality Summary

| Parent Entity | Child Entity | Cardinality | Foreign Key & Cascade Behavior |
| :--- | :--- | :---: | :--- |
| `auth.users` | `profiles` | `1 : 1` | `profiles.id -> auth.users.id` (`ON DELETE CASCADE`) |
| `profiles` | `customer_addresses` | `1 : N` | `customer_id -> profiles.id` (`ON DELETE CASCADE`) |
| `profiles` | `shops` | `1 : N` | `owner_user_id -> profiles.id` (`ON DELETE RESTRICT` — prevents accidental deletion of active shop owner) |
| `shops` | `shop_members` | `1 : N` | `shop_id -> shops.id` (`ON DELETE CASCADE`) |
| `shops` | `shop_invitations` | `0..1 : N` | `shop_id -> shops.id` (`ON DELETE CASCADE`, `NULL` for `NEW_SHOP` admin invites) |
| `component_categories` | `components` | `1 : N` | `category_id -> component_categories.id` (`ON DELETE RESTRICT`) |
| `components` | `component_images` | `1 : N` | `component_id -> components.id` (`ON DELETE CASCADE`) |
| `shops` & `components` | `shop_components` | `N : M` | `shop_id` (`CASCADE`), `component_id` (`CASCADE`); unique `(shop_id, component_id)` |
| `shop_components` | `shop_component_commercials` | `1 : 0..1` | `shop_component_id -> shop_components.id` (`ON DELETE CASCADE`) |
| `profiles` | `pc_builds` | `1 : N` | `customer_id -> profiles.id` (`ON DELETE CASCADE`) |
| `shops` | `pc_builds` | `0..1 : N` | `shop_id -> shops.id` (`ON DELETE SET NULL` — preserves customer's build if shop closes) |
| `pc_builds` | `pc_build_items` | `1 : N` | `build_id -> pc_builds.id` (`ON DELETE CASCADE`) |
| `components` | `pc_build_items` | `0..1 : N` | `component_id -> components.id` (`ON DELETE SET NULL` — `component_snapshot` keeps build readable) |
| `profiles` & `shops` | `enquiries` | `1 : N` | `customer_id -> profiles.id` (`RESTRICT`), `shop_id -> shops.id` (`RESTRICT`) |
| `pc_builds` | `enquiries` | `0..1 : N` | `build_id -> pc_builds.id` (`ON DELETE SET NULL` — enquiry stays intact if user deletes saved build) |
| `enquiries` | `enquiry_items` | `1 : N` | `enquiry_id -> enquiries.id` (`ON DELETE CASCADE`) |
| `enquiries` | `enquiry_internal_notes` | `1 : N` | `enquiry_id -> enquiries.id` (`ON DELETE CASCADE`) |
| `enquiries` | `enquiry_status_history` | `1 : N` | `enquiry_id -> enquiries.id` (`ON DELETE CASCADE`) |
| `enquiries` | `shop_reviews` | `1 : 0..1` | `enquiry_id -> enquiries.id` (`ON DELETE CASCADE`, `UNIQUE`) |
