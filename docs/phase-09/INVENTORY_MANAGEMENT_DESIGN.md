# Phase 09 – Shop Component Inventory Management Design (`/shop/inventory`)

**Date:** 2026-12-11  
**Scope:** Task 4 — Reusable centralized master catalogue mapped to shop-specific availability, stock status, notes, approval state, and optional private commercial fields.

---

## 1. Hybrid / Centralized Catalogue Model in UI

Shop Owners **browse Super Admin's centralized 18-category Master Catalogue** (`components`) and manage **shop-specific availability rows** (`shop_components`) for `ownShop.id`—eliminating duplicate hardware specs across shops while giving each shop full stock control.

### Mobile Inventory Card Wireframe (`390px`)
```text
+-----------------------------------------------+
| [<-] Shop Inventory               [+ Request] |
+-----------------------------------------------+
| [Search SKU, brand, model...             (x) ]|
| [Category: All (18) v] [Status: All v]        |
| Tabs: [My Shop Stock (312)] [Master Catalog]  |
+-----------------------------------------------+
| +-------------------------------------------+ |
| | [48x48] AMD · Ryzen 7 9700X   [In Shop ON]| |  <- 44px Switch
| |         AM5 · 8C/16T · 65W · [Approved]   | |
| | Stock:  [ In Stock (v) ]  Updated: 2h ago | |  <- 44px Select
| | Note:   "Available for same-day pickup"   | |
| | [ View Specs ]  [ Private Cost (Lock) ]   | |
| +-------------------------------------------+ |
+-----------------------------------------------+
```

---

## 2. Core Inventory Capabilities (`Task 4`)

1. **Master Catalogue Browser & Shop View Toggle:**
   - **Tab 1 — `My Shop Stock`:** Shows components currently linked (`is_enabled = true` or previously added) to this shop.
   - **Tab 2 — `Add from Master Catalogue`:** Lets the shop search all `18` categories of approved master components and tap **`Add to Shop`** (`44px` button) to create a `shop_components` record immediately.
2. **Category Filters & Search:** Horizontal/dropdown filter across all `18` categories + search by `Brand`, `Model`, or `SKU` + quick filters (`In Stock`, `On Order`, `Out of Stock`, `Disabled`, `Pending Approval`).
3. **Availability & Stock Status Controls:**
   - **`Active in Shop` (`is_enabled` switch):** Master on/off toggle (`Remove / Disable from Shop` without deleting historical enquiry references).
   - **`Stock Status` (`availability_status` select):** `IN_STOCK` (green), `ON_ORDER` (amber + `lead_time_note` input e.g. `"2–3 days"`), `OUT_OF_STOCK` (red).
   - **Shop-Specific Note (`shop_component_note`):** Non-price operational note (e.g., `"OEM tray pack"` or `"Sealed retail box"`).
   - **Real-Time Timestamp:** Displays `"Updated <relative time>"` (`shop_components.updated_at`).
4. **Component Technical Details & Approval Status:**
   - Tapping **`View Specs`** opens a read-only drawer displaying canonical specifications (`socket`, `lengthMm`, `wattage`, etc.) and `components.approval_status` (`Approved`, or `Pending Admin Review` if `UD-02` shop-submitted SKU proposals are enabled in `P2`).
5. **Private Commercial Workspace (`UD-04`, Strictly Shop-Only):**
   - If enabled (`shop_component_commercials`), an expandable **`Private Cost & Margin`** drawer (badged with lock icon: *"Private to your shop — never visible to customers or other shops"*) stores `purchase_price`, `internal_selling_price`, and calculated margin.
