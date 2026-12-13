# Phase 11 – Backend Foundation & Security Architecture

## 1. Request Proxy & Route Boundary (`src/proxy.ts`, `src/lib/supabase/middleware.ts`)

- Next.js 16 `src/proxy.ts` delegates requests to `updateSession(request)`.
- When Supabase credentials are configured (`isSupabaseConfigured() === true`), `updateSession` refreshes SSR cookies and enforces authenticated session redirects for:
  - Customer protected paths: `/my-builds`, `/my-enquiries`, `/account` -> `/login?next=...`
  - Shop protected paths: `/shop/dashboard`, `/shop/inventory`, `/shop/enquiries`, `/shop/customers`, `/shop/profile`, `/shop/reports`, `/shop/settings`, `/shop/pending` -> `/shop/login?next=...`
  - Admin protected paths: `/admin/*` -> `/admin/login?next=...`
- `sanitizeRedirectPath()` rejects protocol-relative (`//`) or external URLs to prevent open redirects.

## 2. Server API Conventions (`src/lib/api/`)

- `AppError` (`src/lib/api/errors.ts`): Standardized error codes (`BAD_REQUEST`, `VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `SHOP_NOT_APPROVED`, `ACCOUNT_SUSPENDED`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `COMMERCIAL_PRIVACY_VIOLATION`, `SUPABASE_NOT_CONFIGURED`, `INTERNAL_ERROR`).
- `ok()`, `fail()`, `withApiHandler()` (`src/lib/api/response.ts`):
  - Enforces consistent JSON envelope (`{ ok, data | error, meta: { requestId, timestamp } }`).
  - Maps `ZodError` issues cleanly into HTTP `400 VALIDATION_ERROR`.
  - Redacts unexpected exception stacks from HTTP responses while logging scrubbed metadata via `logEvent()`.

## 3. Authorization & Role Enforcement (`src/lib/auth/`)

- `src/lib/auth/roles.ts`: `AuthenticatedContext` contract binding `userId`, `role`, `accountStatus`, `shopId`, and `shopApprovalStatus`.
- `src/lib/auth/permissions.ts`: Pure role and shop-approval assertions (`assertRoleAccess`, `assertApprovedShopAccess`).
- `src/lib/auth/guards.ts` (`import "server-only"`): Queries Supabase Auth (`auth.getUser()`) + `public.profiles` + `public.shops` directly on the server, never trusting client role payloads. Provides `requireRole()`, `requireApprovedShop()`, and `requireSuperAdmin()`.

## 4. Commercial Price-Privacy Guard (`src/lib/validation/price-guard.ts`)

- `findForbiddenCommercialKeys()` and `assertCustomerPricePrivacy()` recursively block restricted commercial keys (`price`, `unit_price`, `cost_price`, `purchase_price`, `selling_price`, `mrp`, `profit_margin`, `margin`, `discount`, `quotation`, `quote_amount`, `total_price`, `build_total`, `subtotal`, `tax_amount` in snake_case or camelCase) from customer DTOs before response serialization.

## 5. Scrubbed Structured Logging (`src/lib/logger.ts`)

- `scrubRecord()` normalizes keys (case-insensitive, stripping `-` and `_`) and replaces sensitive secrets and PII (`password`, `token`, `secret`, `apikey`, `servicerole`, `authorization`, `cookie`, `phone`, `whatsapp`, `email`, `purchaseprice`, `sellingprice`, `margin`) with `[REDACTED]`.

## 6. Health Endpoint (`src/app/api/v1/health/route.ts`, `src/services/health.service.ts`)

- `GET /api/v1/health` reports service availability, Supabase configuration flags (`publicConfigured`, `serviceRoleConfigured`, `reachable`), and `commercialPrivacyGuard: "enforced"` without exposing any credentials or keys.
