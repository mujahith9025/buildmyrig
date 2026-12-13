# BuildMyRig – Security Audit Report (Phase 34)

## Audited Areas & Verified Controls

1. **Role & Ownership Enforcement:**
   - Global search enforces `isSearchScopePermitted` server-side: anonymous requests for private scopes (`BUILDS`, `ENQUIRIES`, `INVENTORY`, `USERS`) fail with HTTP `403`.
   - Customer search (`pc_builds`, `enquiries`) strictly checks `customer_id = context.userId`.
   - Shop Owner search strictly scopes `enquiries`, `shop_components`, `enquiry_follow_ups`, and `customers` to `context.shopId` when `shopApprovalStatus === "APPROVED"`. Staff without `SHOP_ENQUIRY_CUSTOMER_PII_VIEW` see masked names (`Aarav V.`) without customer email addresses.
   - Protected SSR routes (`/shop/search`, `/admin/search`) use `requirePageAccess` redirecting unauthenticated callers (`307`).

2. **Price-Privacy & PII Guards:**
   - `assertNoSearchPriceLeak` runs on all `PUBLIC` and `CUSTOMER` search payloads ensuring zero commercial pricing, margin, or discount keys leak.
   - `computerStore` JSON-LD on `/shops/[slug]` escapes `<` characters (`replace(/</g, "\\u003c")`) to prevent script-tag injection.

3. **Caching & Service Worker Isolation:**
   - Authenticated API search responses emit `Cache-Control: private, no-store, no-cache, must-revalidate`.
   - `public/sw.js` (`isPrivateOrDynamicPath`) explicitly bypasses `/api/`, `/admin`, `/shop`, `/my-builds`, `/my-enquiries`, `/account`, `/notifications`, `/auth/`, and cross-origin `supabase.co` hosts.

4. **HTTP Security Headers & Secret Hygiene (`next.config.ts`):**
   - `poweredByHeader: false`, CSP (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Strict-Transport-Security`.
   - Service-role keys remain confined to `server-only` service modules; zero hardcoded secrets or `.env` files committed.

5. **CSRF & Throttling:**
   - State-mutating API routes continue enforcing `assertSameOrigin` and `enforceRateLimit`; `/api/v1/search` throttles requests at `90/min`.
