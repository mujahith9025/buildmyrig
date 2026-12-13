# BuildMyRig – Final Technical Handover Document

**Project:** BuildMyRig – Mobile-First Multi-Vendor Custom PC Builder Platform  
**Repository Root:** `d:/My Project/BuildMyRig`  
**Stack Verified:** Next.js `16.5.0` (App Router + Turbopack + Proxy middleware) · React `19.3.1` · TypeScript `5.x` (`strict: true`, `noUncheckedIndexedAccess: true`) · Tailwind CSS `4.3.3` · Radix UI / shadcn-style primitives · Three.js `0.187.0` · Supabase (`@supabase/ssr`, `@supabase/supabase-js`) + PostgreSQL (`0001`–`0020`) · Vitest `5.1.2` · Playwright `1.65.2` + Axe-core `4.14.1`

---

## 1. Architecture & Repository Map

| Area | Path | Responsibility |
| :--- | :--- | :--- |
| **Customer Portal** | `src/app/(customer)/` | Homepage, `/shops`, `/shops/[slug]`, `/components`, `/builder`, `/visualizer`, `/compare`, `/search`, `/my-builds`, `/my-enquiries`, `/notifications`, `/account`, legal pages |
| **Shop Owner Portal** | `src/app/(shop)/shop/` | `/shop/dashboard`, `/shop/profile`, `/shop/inventory`, `/shop/enquiries`, `/shop/customers`, `/shop/follow-ups`, `/shop/reviews`, `/shop/reports`, `/shop/search`, `/shop/settings`, `/shop/pending` |
| **Super Admin Portal** | `src/app/(admin)/admin/` | `/admin/dashboard`, `/admin/shops`, `/admin/users`, `/admin/categories`, `/admin/components`, `/admin/enquiries`, `/admin/reviews`, `/admin/analytics`, `/admin/shop-performance`, `/admin/audit-logs`, `/admin/search`, `/admin/settings` |
| **Auth Routes** | `src/app/(auth)/` & `src/app/auth/callback/` | Login/register/reset portals + safe callback redirect sanitization (`src/lib/auth/redirects.ts`) |
| **API Layer** | `src/app/api/v1/` | RESTful endpoints protected via `withApiHandler`, Zod validation (`src/lib/validation/`), `assertSameOrigin`, `enforceRateLimit`, role guards, and commercial privacy assertions |
| **Domain Services** | `src/services/` | Tenant-isolated business logic (`builder`, `enquiry`, `whatsapp`, `shop-stock`, `shop-customers`, `review`, `search`, `admin-analytics`, `public-shop`, `catalogue`, `health`) |
| **Database Schema** | `supabase/migrations/` | `20` ordered SQL migrations (`0001`–`0020`) defining tables, RLS policies, append-only audit/ledger triggers, search indexes, and atomic PL/pgSQL RPCs |
| **Error Boundaries & Offline** | `src/app/error.tsx`, `global-error.tsx`, `not-found.tsx`, `offline/page.tsx`, `public/sw.js` | Segment/global error recovery cards, branded 404, and offline PWA fallback |
| **CI/CD & Env Template** | `.github/workflows/ci-cd.yml`, `.env.example` | Automated quality + Playwright pipeline and manual-gated production deploy template |
| **Tests** | `tests/unit/` (`29` files) & `tests/e2e/` (`25` spec items) | Comprehensive coverage across Stages 1–7 (`120` unit tests, `76` active E2E specs + `3` staging-env E2E specs) |

---

## 2. Operational Commands (Verified Locally)

```bash
npm ci                 # Install locked dependencies
npm run dev            # Run local Next.js Turbopack dev server
npm run format:check   # Verify Prettier compliance across src/ and tests/
npm run typecheck      # Run next typegen && tsc --noEmit
npm run lint           # Run ESLint (0 warnings/errors policy)
npm run test           # Execute Vitest unit, security & concurrency suite (29 files / 120 tests)
npm run build          # Create production build (89 routes compiled)
npm run test:e2e       # Run Playwright suite against production server
```

---

## 3. Core Non-Negotiable Architecture Rules for Future Engineers

1. **Zero Customer Price Exposure:** Never join or return `shop_component_commercials` or any pricing/cost/margin columns in customer routes, public APIs, search indices, `pc_builds`, or `enquiries`. Maintain `findForbiddenCommercialKeys()` test assertions.
2. **Strict Multi-Vendor Tenant Isolation:** Always filter shop queries by the server-verified `shopId` from `assertShopPermission()` **and** preserve PostgreSQL RLS policies. Never trust client-passed `shopId` parameters.
3. **Never Bypass Server Authorization:** Always validate roles (`CUSTOMER`, `SHOP_OWNER`, `SUPER_ADMIN`) on server actions and API handlers; never rely on UI hiding as a security control.
4. **Honest WhatsApp Tracking:** Click-to-Chat opening records intent timestamps only; never automatically transition an enquiry to `CONTACTED` or `DELIVERED` on link click.

---

## 4. Immediate Handover Actions for Engineering / Ops Team

1. **Initialize Git History & Remote:** Commit the verified codebase to `main` / `staging` branches (currently `git log` has zero commits).
2. **Provision Staging Environment:** Create a staging Supabase project, apply migrations `0001`–`0020`, seed `QA_*` test accounts, populate `.env.local` / Vercel Staging secrets, and execute `tests/e2e/phase36/role-workflows-backend.spec.ts` to verify all `3` live-auth end-to-end flows.
3. **Production Hardening Before Cutover:** Install `@sentry/nextjs` (wired to `NEXT_PUBLIC_SENTRY_DSN`), configure distributed Redis-backed rate limiting if running multi-instance serverless workers, enable Supabase PITR backups + automated daily Storage backups, and configure domain DNS/custom SMTP auth templates.
4. **Obtain Founder Release Sign-Off:** Complete manual staging acceptance testing, then trigger `.github/workflows/ci-cd.yml` (`target_environment: production`) under GitHub protected environment approval.
