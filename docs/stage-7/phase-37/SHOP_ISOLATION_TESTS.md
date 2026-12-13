# BuildMyRig – Multi-Tenant Shop Isolation Audit & Tests

## Isolation Architecture

1. **Tenant Key Binding:** Every shop operational resource (`shop_components`, `shop_component_commercials`, `stock_movements`, `stock_reservations`, `enquiries`, `enquiry_internal_notes`, `enquiry_follow_ups`, `shop_reviews`, `shop_review_responses`, `shop_review_reports`, `shop_members`) carries a non-null `shop_id` foreign key to `public.shops(id)`.
2. **Server-Side Identity Derivation:** `getAuthenticatedContext()` derives `context.shopId` solely from Supabase Auth `user.id` -> `shops.owner_user_id` or active `shop_members.user_id`. Client-submitted `shopId` parameters on shop endpoints are rejected or ignored (`never trusted`).
3. **Database RLS Enforcement:** PostgreSQL RLS helper `public.has_shop_member_role(shop_id, roles[])` verifies active membership per row on both `USING` and `WITH CHECK` predicates.

## Cross-Shop Isolation Test Coverage (`Shop A` vs. `Shop B`)

| Domain | Verification Assertion | Suite & Status |
|---|---|---|
| **Inventory & Stock** | Shop B querying/adjusting/reserving Shop A SKUs fails authorization; movements/reports isolated to `context.shopId` | `tests/unit/phase16-inventory.test.ts`, `phase30-advanced-inventory.test.ts` (**Pass**) |
| **Enquiries & Notes** | Shop B opening/transitioning/noting Shop A enquiries fails (`403`/`404`); private notes hidden from customers | `tests/unit/phase25-shop-inbox.test.ts`, `phase26-enquiry-lifecycle.test.ts`, `phase28-followups-reports.test.ts` (**Pass**) |
| **Shop Customers** | `listShopCustomersForOwner(SHOP_B_OWNER)` returns `0` for customers who only enquired with Shop A | `tests/unit/phase35-platform-integration.test.ts` (**Pass**) |
| **Reviews & Responses** | `listShopReviewsForOwner`, `upsertShopReviewResponse`, and `flagShopReview` reject cross-shop calls (`403`) | `tests/unit/phase33-reviews.test.ts` (**Pass**) |
| **Global Search** | `searchPlatform(SHOP_A_OWNER)` returns Shop A SKUs/enquiries/follow-ups/customers only, never Shop B | `tests/unit/phase34-search-performance.test.ts` (**Pass**) |
