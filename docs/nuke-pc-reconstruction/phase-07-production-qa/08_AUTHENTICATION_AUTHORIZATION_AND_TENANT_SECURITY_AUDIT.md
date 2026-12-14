# Authentication, Authorization & Multi-Tenant Security Audit

## Server-Side Authentication & Middleware Enforcement
- **Middleware (`src/proxy.ts` -> `src/lib/supabase/middleware.ts`):**
  - Verifies live Supabase user identity via `supabase.auth.getUser()` (never trusting unsigned cookies or client headers).
  - Separates login portals strictly: unauthenticated access redirects `/my-builds*`, `/my-enquiries*`, `/notifications*`, `/account*` to `/login`; operational `/shop/*` routes to `/shop/login`; and `/admin/*` (excluding `/admin/login`) to `/admin/login`.
  - Unapproved (`PENDING_APPROVAL`, `REJECTED`, `SUSPENDED`) Shop Owners are redirected to `/shop/pending`; cross-role navigation redirects users to their authorized landing route.
  - Suspended or deactivated profiles (`account_status === 'SUSPENDED' | 'DEACTIVATED'`) are rejected across middleware AND API context resolution (`src/lib/auth/guards.ts`).
- **API & Route Guard Coverage (`100%` verified via automated codebase scan):**
  - Every API route under `src/app/api/v1/admin/` calls `requireSuperAdmin()` (`0` unguarded routes).
  - Every API route under `src/app/api/v1/shop/` calls `requireShopPermission(...)` / `requireApprovedShopAccess(...)` / `getAuthenticatedContext()` (`0` unguarded routes).
  - Never imports `getSupabaseAdminClient()` / `SUPABASE_SERVICE_ROLE_KEY` in browser code (guarded by `import "server-only"` and `typeof window !== "undefined"` check in `src/lib/env.ts`).

## PostgreSQL Row Level Security (RLS) & Cross-Tenant Isolation
- **100% Public Table RLS Coverage:** Automated verification across all 21 SQL migrations confirms **28 of 28** created tables in `public.*` enable Row Level Security (`MISSING RLS: 0`).
- **Multi-Tenant Shop Isolation:**
  - `shops`, `shop_members`, `shop_components`, `shop_component_commercials`, `stock_movements`, `stock_reservations`, `enquiries`, `enquiry_internal_notes`, `enquiry_follow_ups` scope reads and writes via `auth.uid()`, `is_approved_shop_member(shop_id)`, and `is_shop_owner_only(shop_id)` / `has_shop_member_role(...)`.
  - Column-level triggers (`guard_profile_privileged_columns`, `guard_shop_approval_columns`, `guard_component_approval_columns`, `guard_shop_component_integrity`, `guard_stock_ledger_tenant`, `guard_shop_review_eligibility`) prevent privilege escalation or forged cross-tenant `shop_id` tampering even at raw SQL level.
- **Unauthenticated & Escalation Verification:** Verified via `tests/e2e/phase12-auth.spec.ts`, `phase13-admin.spec.ts`, `phase14-shops.spec.ts`, and `phase37-security.spec.ts` + Vitest `tests/unit/phase37-security.test.ts` (redirect to `/login`, `/shop/login`, `/admin/login`; 401/403 API rejections).
- **Limitation Disclosed:** Interactive two-tenant cross-account live database probe (`Shop A` vs `Shop B` active Supabase sessions) depends on staged live Supabase test accounts (`phase36`), which were skipped cleanly in offline local execution without `.env.local`.
