# BuildMyRig – API Integration Report

## API Inventory & Uniformity Audit

Inspected all **101 API route handlers** across `src/app/api/v1/**`:

- **Unified Envelope Contract:** Every route uses `withApiHandler` and `ok(data, status, requestId)` / `fail(err, requestId)` (`src/lib/api/response.ts`), returning standardized `{ ok: true, data, meta: { requestId, timestamp } }` or `{ ok: false, error: { code, message, details? }, meta }`.
- **Client Fetch Verification:** Matched every client `fetch("/api/v1/...")` call across UI components and hooks against live Next.js App Router handlers (`route.ts`) — zero dangling or unbacked API paths were detected.
- **Authorization & Input Guards:**
  - `CUSTOMER` routes verify `requireRole(["CUSTOMER"])` + ownership checks.
  - `SHOP_OWNER` routes verify `requireShopPermission(...)` scoped to `context.shopId`.
  - `SUPER_ADMIN` routes verify `requireSuperAdmin()`.
  - State-mutating routes verify `assertSameOrigin(request)` and Zod schemas under `src/lib/validation/`.
  - Public vs. private `Cache-Control` separation verified on `/api/v1/search`, `/api/v1/categories`, `/api/v1/shops`, and `/api/v1/shops/[slug]/reviews`.
  - `/api/v1/health` returns verified system readiness and enforces `commercialPrivacyGuard: "enforced"` with zero credential leakage.
