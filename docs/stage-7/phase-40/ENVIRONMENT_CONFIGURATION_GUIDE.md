# Phase 40 – Environment Configuration Guide

**Updated Template File:** [.env.example](file:///d:/My%20Project/BuildMyRig/.env.example)  
**Validation Reader:** [src/lib/env.ts](file:///d:/My%20Project/BuildMyRig/src/lib/env.ts)  
**Policy:** `.env.example` contains **placeholder keys only**. Never commit `.env.local` or real secrets to Git.

---

## 1. Complete Variable Inventory (Observed Directly from `src/` and `tests/`)

| Variable Name | Scope | Required For | Notes & Security Rules |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_SITE_URL` | Public (Build & Runtime) | Canonical URLs, `sitemap.xml`, OpenGraph (`src/lib/seo/site-url.ts`) | Set to `http://localhost:3000` locally, staging domain in staging, and `https://buildmyrig.in` (or approved custom domain) in production. |
| `NEXT_PUBLIC_SUPABASE_URL` | Public (Client & Server) | All Supabase Auth, Postgres, Realtime, Storage calls | Project HTTPS URL (`https://<ref>.supabase.co`). Matches CSP `connect-src` and `img-src`. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public (Client & Server) | Browser/SSR authenticated requests governed by PostgreSQL RLS | Safe only when PostgreSQL RLS policies remain strictly enabled on all tables. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-Only Secret** | Privileged admin operations, storage uploads, health checks (`getServerSupabaseServiceRoleKey()`) | **NEVER** prefix with `NEXT_PUBLIC_`. Throws runtime guard error if accessed in browser (`typeof window !== "undefined"`). |
| `DATABASE_URL` | **CLI / Ops Secret Only** | Running PostgreSQL migrations (`supabase db push` / `psql`) | Omit from Next.js runtime containers if unused at runtime. |
| `NEXT_PUBLIC_SENTRY_DSN` | Public (Optional Telemetry) | Client/server Sentry DSN validation (`src/lib/env.ts`) | Currently optional placeholder; requires installing `@sentry/nextjs` to emit telemetry. |
| `SENTRY_AUTH_TOKEN` | **CI/Build Secret Only** | Uploading source maps during CI build (once Sentry SDK is added) | Never exposed to client runtime. |
| `RESEND_API_KEY` | **Server-Only Secret** (Optional) | Transactional email notifications (`src/lib/notifications/provider.ts`) | If unset, notifications persist cleanly in PostgreSQL `IN_APP` table without external email dispatch. |
| `SMTP_HOST` | **Server-Only Secret** (Optional) | Fallback SMTP provider when `RESEND_API_KEY` is absent | Must pair with `EMAIL_FROM`. |
| `EMAIL_FROM` | **Server Config** (Optional) | Sender address for transactional emails | Checked by `getNotificationChannelStatus()`. |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Public (Optional) | Web Push browser subscription key | Checked by `getNotificationChannelStatus()`. |
| `VAPID_PRIVATE_KEY` | **Server-Only Secret** (Optional) | Web Push signing key | Never exposed to browser. |
| `QA_CUSTOMER_EMAIL` / `QA_CUSTOMER_PASSWORD` | **Staging CI Only** | `tests/e2e/phase36/role-workflows-backend.spec.ts` | Dedicated non-production staging customer account. |
| `QA_SHOP_EMAIL` / `QA_SHOP_PASSWORD` | **Staging CI Only** | `tests/e2e/phase36/role-workflows-backend.spec.ts` | Dedicated approved non-production staging shop owner account. |
| `QA_ADMIN_EMAIL` / `QA_ADMIN_PASSWORD` | **Staging CI Only** | `tests/e2e/phase36/role-workflows-backend.spec.ts` | Dedicated non-production staging Super Admin account. |
| `VERCEL_TOKEN` / `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID` | **GitHub Actions Secret Only** | `.github/workflows/ci-cd.yml` staging/production deploy jobs | Scoped cleanly to GitHub `staging` and `production` protected environments. |

---

## 2. Environment-Specific Setup Summary

1. **Local Development:** Copy `.env.example` to `.env.local` and supply dev Supabase URL/anon/service keys. (Even unconfigured, public UI routes & unit tests run safely via graceful degradation.)
2. **Staging:** Configure all variables in Vercel **Preview / Staging** and GitHub `staging` environment secrets, including non-production `QA_*` Playwright test accounts.
3. **Production:** Configure verified production URL, production Supabase keys, observability secrets, and email credentials inside Vercel **Production** + GitHub `production` environment. Do **not** populate `QA_*` test user passwords in production.
