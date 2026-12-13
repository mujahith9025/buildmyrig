# Shop Inventory Multi-Vendor Security & Privacy Controls

## 1. Authentication, Authorization & CSRF Protection

- **Page Guard**: `/shop/inventory` calls `requirePageAccess(["SHOP_OWNER"], { loginPath: "/shop/login", requireApprovedShop: true })` in `src/app/(shop)/shop/inventory/page.tsx`.
- **API Guards**:
  - `GET /api/v1/shop/inventory` and `GET /api/v1/shop/inventory/summary`: require `SHOP_DASHBOARD_VIEW`.
  - `GET /api/v1/shop/inventory/master`, `POST /api/v1/shop/inventory`, `PATCH /api/v1/shop/inventory/[id]`, `DELETE /api/v1/shop/inventory/[id]`: require `SHOP_INVENTORY_MANAGE` + `assertSameOrigin(request)` on all mutations.
  - Pending, rejected, or suspended shops (`shopApprovalStatus !== "APPROVED"`) and non-shop accounts (`CUSTOMER`, anonymous) are denied with `401` or `403`.

## 2. Multi-Vendor Tenant Isolation

1. Every query in `src/services/shop-inventory.service.ts` filters strictly by `.eq("shop_id", scoped.shopId)`.
2. `updateShopInventoryItem()` and `removeShopInventoryItem()` verify `.eq("id", shopComponentId).eq("shop_id", scoped.shopId)` and return `404 NOT_FOUND` when targeting another shop's UUID (preventing ID enumeration across shops).
3. PostgreSQL RLS policy `shop_components_tenant_manage` enforces `public.has_shop_member_role(shop_id, ARRAY['OWNER', 'MANAGER', 'STAFF']::shop_member_role[]) OR public.is_super_admin()`.
4. Database trigger `guard_shop_component_integrity()` rejects `UPDATE` attempts changing `shop_id` or `component_id`.

## 3. Commercial Price Privacy & Role Tiering

- Commercial pricing (`purchase_price_paise`, `internal_selling_price_paise`, `target_margin_bps`, `supplier_note`) lives exclusively in `public.shop_component_commercials`.
- PostgreSQL RLS policy `shop_commercials_owner_manager_only` allows access only to `OWNER` and `MANAGER` roles within that shop; `STAFF`, `CUSTOMER`, and `anon` have zero RLS policies on `shop_component_commercials`.
- Application service layer checks `hasShopPermission(scoped.shopMemberRole, "SHOP_PROFILE_EDIT")` before hydrating or upserting commercial fields.
- Customer API route `GET /api/v1/shops/[slug]/components` runs `assertNoPriceSearchParams()` on query parameters and `assertCustomerPricePrivacy()` on the serialized output payload.
