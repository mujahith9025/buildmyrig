# Phase 08 – Component Catalogue & Detail UI/UX Design

**Date:** 2026-12-11  
**Scope:** Task 3 (All 18 Category Pages), Task 4 (Component Listing Experience), Task 5 (Component Detail Page), and Task 11 (UI States).  
**Mandatory Rule:** **Never display component prices, MRP, currency symbols, or price placeholders/hidden fields anywhere.**

---

## 1. Consistent 18-Category Catalogue Architecture (`/components`, `/components/category/[slug]`)

All **18** required categories share one unified, template-driven layout (`ComponentCatalogueTemplate`) parameterized by `component_categories.slug`:
1. `processor` (Processor) | 2. `motherboard` (Motherboard) | 3. `ram` (RAM) | 4. `gpu` (Graphics Card) | 5. `ssd` (SSD) | 6. `hdd` (HDD) | 7. `psu` (PSU) | 8. `cabinet` (Cabinet) | 9. `cpu-cooler` (CPU Cooler) | 10. `case-fans` (Fans) | 11. `monitor` (Monitor) | 12. `keyboard` (Keyboard) | 13. `mouse` (Mouse) | 14. `headset` (Headset) | 15. `ups` (UPS) | 16. `wifi-bluetooth` (Wi-Fi/Bluetooth) | 17. `os` (Operating System) | 18. `accessories` (Accessories).

### Mobile Category Listing Wireframe (`390px`)
```text
+-----------------------------------------------+
| [<-] Graphics Cards          Shop: Apex PCs   |  <- Shop-scoped header
+-----------------------------------------------+
| [Search GPU model, chipset, VRAM...      (x) ]|
| [ Filters (Brand, VRAM, Compatible) ] [Sort v]|
| [Compatible Only (ON)] [In Stock Only (ON)]   |  <- flex-wrap pills (>=44px)
+-----------------------------------------------+
| +-------------------------------------------+ |
| | [64x64]  NVIDIA · GeForce RTX 4070 Super  | |
| |  Img     12GB GDDR6X · 220W · 244mm       | |  <- JetBrains Mono spec chips
| |          [In Stock]  [Compatible ✓]       | |
| |  [ View Details ]     [ Select for Build ]| |  <- ZERO PRICE FIELDS
| +-------------------------------------------+ |
| ...                                           |
|        [ Prev ]  Page 1 of 4  [ Next ]        |
+-----------------------------------------------+
```

### Required Listing Features (`Task 4`)
- **Card Content:** `64×64px` (mobile) / `aspect-square` (desktop) `next/image` WebP thumbnail, Manufacturer (`brand`), Model (`model_name`), up to `4` key technical spec chips, Shop Availability badge (`In Stock`, `On Order`, `Out of Stock`, or `"Select a shop to check stock"` when browsing without an active shop), Compatibility badge (when a build draft exists), `"View Details"`, and `"Select"` / `"Replace"` CTA.
- **Search & Filters:** Tokenized search (`brand`, `model_name`, `sku_code`, `specs`) + Bottom Sheet (`< 1024px`) / Sticky Sidebar (`>= 1024px`) displaying **category-specific technical filters** (e.g., `Socket` & `iGPU` for CPUs; `DDR Gen` & `Form Factor` for Motherboards; `Wattage` & `Efficiency` for PSUs; `Max GPU Length` for Cabinets).
- **Sorting (Spec-Only — Never Price):** `Recommended / Popular`, `Name A–Z`, `Wattage (Low → High)`, `Newest`.

---

## 2. Component Detail Page Design (`/components/[slug]`, `Task 5`)

### Mobile Wireframe (`390px`)
```text
+-----------------------------------------------+
| [<- Back]  Processor Spec             [Share] |
+-----------------------------------------------+
| +-------------------------------------------+ |
| |           [ Large Product Image ]         | |
| |               (1/3) [Zoom ↗]              | |
| +-------------------------------------------+ |
| [thumb1] [thumb2] [thumb3]                    |
| AMD                                           |  <- Brand Eyebrow
| Ryzen 7 9700X Desktop Processor               |  <- Single H1 (24px)
| [In Stock at Apex PCs]  [Compatible w/ Build] |
|                                               |
| COMPATIBILITY SUMMARY                         |
|  Fits Socket AM5 · Supports DDR5 · Has iGPU   |
|                                               |
| TECHNICAL SPECIFICATIONS                      |
|  Manufacturer      | AMD                      |
|  Socket            | AM5                      |
|  Cores / Threads   | 8 Cores / 16 Threads     |
|  Base / Peak TDP   | 65 W / 88 W              |
|  Integrated GPU    | Yes (Radeon Graphics)    |
|  Warranty          | 3 Years Manufacturer     |
|                                               |
| DESCRIPTION                                   |
|  Plain technical summary & workload suitability|
+-----------------------------------------------+
| [ Select / Replace in Build (48px Primary) ]  |  <- Sticky Bottom Action
+-----------------------------------------------+
```

- **Smart Primary CTA:**
  - If slot empty: `"Add to Build"` (adds part and returns to Builder or shows confirmation toast).
  - If same slot already occupied: `"Replace <Current Part>"`.
  - If already selected in current build: `"Selected in Current Build ✓"` + `"Remove"`.
  - If `OUT_OF_STOCK` at selected shop: disabled `"Out of Stock at <Shop>"` + `"Switch Shop"` link.

---

## 3. Catalogue & Detail UI States (`Task 11`)

| State | Behavior |
| :--- | :--- |
| **Loading** | Stacked `ComponentCard` skeletons (`140px` height) matching exact layout. |
| **No Search Results** | `"No <Category> matched '<query>'."` + `"Clear Search"` + `"Reset Technical Filters"`. |
| **No Available Components** | `"No <Category> parts are currently stocked at <Shop Name>."` + `"Show Unavailable Parts"` or `"Explore Other Shops"`. |
| **Offline / Error** | Error alert banner (`role="alert"`) + `"Retry"` preserving filter query params. |
| **Empty (Category Empty)** | `"No components published in this category yet."` + `"Back to All Categories"`. |
