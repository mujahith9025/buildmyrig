# Phase 10 – Master Component Catalogue & Category Management Design

**Date:** 2026-12-11  
**Scope:** Task 5 (Master Component Catalogue `/admin/components`) & Task 6 (Category Management `/admin/categories`).  
**Compatibility Guarantee:** Every component publish action validates mandatory compatibility & power attributes before activating.

---

## 1. Master Component Catalogue (`/admin/components`, `Task 5`)

### Key Workspace Views
1. **Catalogue List & Filter Toolbar:**
   - Tabs: `Published (Approved)` | `Pending Approval` (`UD-02` shop proposals if enabled) | `Drafts` | `Archived`.
   - Search by `Brand`, `Model Name`, `SKU Code`, or `Slug`.
   - Category Filter across all `18+` categories + `Incomplete Specs` filter (surfaces components missing required compatibility attributes like `length_mm` or `socket` so Admins can fix `Incomplete specifications` warnings!).
   - Actions: **`+ Add Component`**, **`Bulk CSV Import`** (`P1`), **`Edit`**, **`Archive / Soft-Delete`**.
2. **Add / Edit Component Form:**
   - **Identity Section:** `Category` (select), `Brand`, `Model Name`, `SKU Code` (unique), `Slug` (auto-generated + editable), `Short Spec Summary`, `Warranty Text`, `Description`.
   - **Compatibility & Power Core Fields (Validated for `COMPAT-01` & `PSU-01`):**
     - Dynamically displays required typed fields for the chosen category (e.g., `Processor`: `socket`, `tdp_watts`, `peak_watts`, `has_igpu`, `supportedRamTypes[]`; `Motherboard`: `socket`, `ddr_generation`, `form_factor`, `ramSlots`, `maxRamGb`, `m2SlotCount`, `sataPorts`; `GPU`: `length_mm`, `tdp_watts`, `wattage_rating`, `powerConnectors[]`; `Cabinet`: `supportedMoboFormFactors[]`, `maxGpuLengthMm`, `maxCpuCoolerHeightMm`, `supportedRadiatorSizesMm[]`).
     - Live **"Compatibility Readiness Badge"** confirms `"All required engine attributes populated"` before publishing.
   - **Technical Specifications (`specs JSONB`):** Dynamic fields rendered cleanly from `component_categories.spec_schema`.
   - **Component Images (`component_images`):** Drag/tap uploader to `component-media` bucket (`<= 2MB`, `WebP/PNG/JPG`), reorderable gallery, `Set Primary` toggle, `alt_text` input, and automatic `width`/`height` capture.
   - **Delete vs. Archive:** Soft-archives (`deleted_at` / `is_active = false`) with confirmation dialog so historical `pc_build_items` & `enquiry_items` snapshots stay intact.
3. **Component Approval Queue (`Pending Approval` tab):**
   - Compares shop-submitted SKU specs against existing master records (duplicate SKU warning), lets Super Admin normalize specs, and **`Approve & Publish`** or **`Reject`** with reason.

---

## 2. Category Management (`/admin/categories`, `Task 6`)

- **Category List (`/admin/categories`):** Lists all `18` seeded categories (+ any custom categories added later) showing `Display Order`, `Icon/Image`, `Name`, `Slug`, `Builder Rule` (`Required` / `Conditional` / `Optional`, `Allow Multiple` + `Max Qty`), `Component Count`, and `Active` status switch.
- **Add / Edit Category Modal/Page:**
  - `Category Name`, `Slug`, `Icon Key` / `Category Image` uploader, `Description`.
  - `Builder Behavior`: `display_order` (numeric / drag reorder), `is_required_in_build`, `allow_multiple`, `max_quantity`, `is_active` toggle.
  - **Technical Attribute Configuration (`spec_schema` Builder):** Visual row editor allowing Super Admin to define category attributes (`fieldKey`, `label`, `type: text | number | boolean | enum`, `unit` e.g. `mm`/`W`/`MHz`, `requiredForCompatibility`, `showInFilterDrawer`) — allowing Category #19+ to launch with zero DB redesign!
