# Phase 15 – Master PC Component Catalogue Architecture

## 1. Core Database & Domain Structure (`supabase/migrations/0005_phase15_component_catalogue.sql`)

- **`public.component_categories`:** Stores the 19 seeded hardware & peripheral categories (`display_order`, `is_required_in_build`, `allow_multiple`, `max_quantity`, `spec_schema`, `image_path`, `is_active`).
- **`public.components`:** Canonical hardware SKUs separated cleanly from shop inventory costs and commercial quotes (**zero price columns**). Stores core B-tree-indexed attributes (`socket`, `ddr_generation`, `form_factor`, `tdp_watts`, `peak_watts`, `wattage_rating`, `has_igpu`, `length_mm`, `height_mm`), extensible `specs JSONB`, `approval_status`, `submitted_by_shop_id`, and `deleted_at`.
- **`public.component_images`:** Ordered gallery rows (`storage_path`, `alt_text`, `display_order`, `is_primary`).

---

## 2. Commercial Data Privacy Enforcement (`Task 8`)

1. **Zero Price Columns:** No retail, purchase, or margin columns exist in `component_categories`, `components`, or `component_images`.
2. **Write Guard (`assertNoCommercialFields()`):** Blocks any attempt to inject commercial keys into master catalogue inputs (`400 COMMERCIAL_PRIVACY_VIOLATION`).
3. **Read Guard (`assertCustomerPricePrivacy()` & `assertNoPriceSearchParams()`):** Customer endpoints (`/api/v1/components`, `/api/v1/components/[slug]`) explicitly reject `minPrice`, `maxPrice`, and `sort=price_*` queries (`400 VALIDATION_ERROR`) and recursively verify zero commercial keys in DTO outputs.
