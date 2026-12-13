# BuildMyRig – Customer Price & Commercial Data Protection Audit

## Confidentiality Boundary

BuildMyRig's commercial isolation policy prohibits exposing shop purchase costs, internal selling prices, margins, discounts, supplier notes, or price-filtered queries to public visitors or customers.

## Verified Multi-Layer Controls

1. **Database Separation (`0006_phase16_shop_inventory.sql`):**
   - Commercial columns (`purchase_price_paise`, `internal_selling_price_paise`, `target_margin_bps`, `supplier_note`) are isolated in `public.shop_component_commercials`.
   - `shop_component_commercials` has **only** `shop_commercials_owner_manager_only` RLS policy (`OWNER` & `MANAGER` ONLY) — zero `anon`, zero `CUSTOMER`, and zero `STAFF` policies exist.
   - Public projection `public.v_customer_shop_components` excludes commercial fields and `internal_notes`.

2. **Server DTO Guards (`src/lib/validation/price-guard.ts`):**
   - `assertCustomerPricePrivacy` & `assertNoCommercialFields` recursively scan serialized DTOs and incoming client inputs for forbidden commercial field names across `public-shop.service.ts`, `catalogue.service.ts`, `builder.service.ts`, `comparison.service.ts`, `enquiry.service.ts`, `review.service.ts`, and `search.service.ts`.

3. **Automated Negative Tests:**
   - `tests/unit/price-guard.test.ts` & `phase37-security.test.ts` assert recursive rejection of nested commercial keys.
   - Playwright `phase19-builder.spec.ts`, `phase23-enquiry.spec.ts`, `phase31-comparison-recommendations.spec.ts`, and `phase36/role-rbac-negative.spec.ts` confirm injected `purchase_price`, `internal_selling_price_paise`, and `maxPrice` params fail with `400` and never leak into network payloads.
