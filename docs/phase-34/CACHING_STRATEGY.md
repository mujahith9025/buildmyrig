# BuildMyRig – Caching Strategy

## Implementation (`src/lib/cache/public-cache.ts`)

BuildMyRig uses a layered caching design separating **public reference metadata** from **user-scoped or transactional operational state**.

### Cache Targets & TTL Rules

| Data Category | Cache Key Prefix / Mechanism | TTL | Invalidation Tag | Privacy Boundary |
|---|---|---|---|---|
| Anonymous Global Search Suggestions (`mode=suggest`) | `search:public:suggest:*` (`withPublicCache` + `s-maxage=30`) | `30s` | `public:shops`, `public:components`, `public:categories` | Anonymous (`PUBLIC`) role ONLY; authenticated callers always bypass. |
| Active Component Categories (`GET /api/v1/categories`) | HTTP `s-maxage=60, stale-while-revalidate=120` | `60s` | `public:categories` | Public active category metadata only. |
| Public Shop Directory (`GET /api/v1/shops`) | HTTP `s-maxage=30, stale-while-revalidate=60` | `30s` | `public:shops` | Approved active public shop fields only. |
| Published Shop Reviews (`GET /api/v1/shops/[slug]/reviews`) | HTTP `s-maxage=60, stale-while-revalidate=120` | `60s` | `public:reviews` | Published reviews with masked names only; excludes pending/rejected/hidden rows. |

### Strictly Never Cached (Always Fresh & Private)

- Customer profiles, saved PC builds (`pc_builds`), and customer enquiries (`enquiries`).
- Shop inventory stock quantities (`shop_components.available_quantity`), stock reservations, and availability during build preparation or enquiry submission.
- Shop owner dashboards, follow-ups, internal notes, and Super Admin moderation queues / audit logs.
- Authenticated `GET /api/v1/search` responses emit `Cache-Control: private, no-store, no-cache, must-revalidate`.

### Bounded Failure Behavior

- `memoryStore` in `public-cache.ts` caps entries at `250` keys (FIFO eviction on capacity) and `withNextPublicDataCache` gracefully falls back to loader execution if Next.js runtime cache context is absent.
