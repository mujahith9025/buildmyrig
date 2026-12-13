# BuildMyRig – API Performance Report

## Optimizations Implemented

1. **Unified Role-Aware Search (`GET /api/v1/search`):**
   - Single round-trip endpoint supporting `mode=suggest` (fast autocomplete, capped `pageSize <= 8`) and `mode=full` (`pageSize <= 24`).
   - Enforces sliding-window throttling (`enforceRateLimit`: `90 req/min` per IP/user) and reports exact server query duration (`durationMs`).
   - Uses narrow `.select(...)` field projections instead of returning full database records (`*`).
   - Applies strict HTTP caching split: `Cache-Control: public, s-maxage=30, stale-while-revalidate=60` ONLY for anonymous `PUBLIC` queries; `private, no-store, no-cache, must-revalidate` for authenticated `CUSTOMER`, `SHOP_OWNER`, and `SUPER_ADMIN` callers.

2. **Public Endpoint HTTP Cache Headers:**
   - `GET /api/v1/categories`: sets `Cache-Control: public, s-maxage=60, stale-while-revalidate=120`.
   - `GET /api/v1/shops`: sets `Cache-Control: public, s-maxage=30, stale-while-revalidate=60`.
   - `GET /api/v1/shops/[slug]/reviews`: sets `Cache-Control: public, s-maxage=60, stale-while-revalidate=120`.

3. **Unchanged Freshness on Critical Operations:**
   - PC Builder hydration, Compatibility validation, Saved build saves, Enquiry creation, Inventory stock updates, and Notifications intentionally remain dynamic with zero stale CDN caching.
