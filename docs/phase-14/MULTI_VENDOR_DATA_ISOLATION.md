# Phase 14 – Multi-Vendor Data Isolation Architecture

## 1. Zero-Trust Tenant Derivation

- Shop API endpoints (`/api/v1/shop/*`) **never** trust a `shopId` parameter from query strings, URL paths, or JSON request bodies.
- `assertNoShopRestrictedKeys()` rejects incoming `shopId`, `shop_id`, or `owner_user_id` fields with `403 FORBIDDEN`.
- `getAuthenticatedContext()` resolves `shopId`, `shopApprovalStatus`, and `shopMemberRole` directly from `auth.getUser()` joined with `public.profiles`, `public.shops`, and `public.shop_members`.

---

## 2. Defense-in-Depth Isolation Layers

| Layer | Enforcement Mechanism | Scope Covered |
| --- | --- | --- |
| **Proxy & Server Page Guards** | `src/lib/supabase/middleware.ts` & `requirePageAccess()` | Blocks unauthenticated, cross-role, and unapproved/suspended access to `/shop/*` |
| **API & Service Scoping** | `.eq("id", scoped.shopId)` & `.eq("shop_id", scoped.shopId)` | Isolates `shops`, `shop_members`, `shop_components` (Phase 15), `enquiries` (Phase 16+), and `notifications` |
| **Member Cross-Tenant Masking** | `PATCH`/`DELETE /api/v1/shop/members/[id]` | Returns `404 NOT_FOUND` if the target `memberId` belongs to Shop B |
| **Storage Path Isolation** | `${scoped.shopId}/${assetType}-...` + `isOwnedShopStoragePath()` | Prevents Shop A from overwriting or removing Shop B logos/banners |
| **PostgreSQL RLS** | `has_shop_member_role()`, `is_shop_owner_only()`, and `shop_assets` storage policies | Enforces strict database-level tenant boundary even on direct PostgREST queries |
