# Phase 15 – Component Search, Indexing & Filtering

## 1. PostgreSQL Indexes (`0005_phase15_component_catalogue.sql`)

| Index Name | Definition | Target Query Path |
| --- | --- | --- |
| `idx_categories_order_active` | `(is_active, display_order ASC)` | Active category navigation ordering |
| `idx_components_catalogue_filter` | `(category_id, approval_status, is_active, brand) WHERE deleted_at IS NULL` | Category + manufacturer browsing |
| `idx_components_compat_attrs` | `(socket, ddr_generation, form_factor) WHERE deleted_at IS NULL AND approval_status = 'APPROVED' AND is_active = TRUE` | Socket/DDR/Form Factor filtering |
| `idx_components_search_trgm` | `USING gin ((brand \|\| ' ' \|\| model_name \|\| ' ' \|\| sku_code) gin_trgm_ops)` | Trigram keyword search |
| `idx_components_specs_gin` | `USING gin (specs jsonb_path_ops)` | JSONB technical spec predicates |

---

## 2. Paginated Search & Price-Filter Rejection (`Task 6 & Task 8`)

- **Customer Endpoints:** `GET /api/v1/components` (`page`, `pageSize` max `36`, never loads entire catalogue into browser) and `GET /api/v1/components/[slug]`, plus UI in `src/components/customer/public-catalogue-client.tsx` (`/components`) and `src/app/(customer)/components/[slug]/page.tsx`.
- **Supported Filters:** `category`, `brand` (manufacturer), `socket`, `ddr` (`ddr_generation`), `formFactor`, `minCapacityGb`, and search `q`.
- **Prohibited Filters (`AUTHZ-12`):** `assertNoPriceSearchParams()` rejects `minPrice`, `maxPrice`, `min_price`, `max_price`, `price`, or `sort=price_*` with HTTP `400 VALIDATION_ERROR`.
