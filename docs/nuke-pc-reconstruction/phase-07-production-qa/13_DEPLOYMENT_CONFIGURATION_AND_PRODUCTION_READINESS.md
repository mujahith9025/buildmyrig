# Deployment Configuration & Production Readiness Checklist

## Infrastructure & CI/CD Inventory
- **CI/CD Workflow (`.github/workflows/ci-cd.yml`):**
  - Runs Prettier (`format:check`), TypeScript (`typecheck`), ESLint (`lint`), Vitest (`test`), optional automated Supabase CLI migrations (`supabase db push --include-all` when `SUPABASE_PROJECT_REF` + secrets exist), Next.js production build (`build`), and Playwright Chromium E2E suite (`test:e2e`) with failure trace artifact retention (`7` days).
  - Gateways deploy to Staging preview on `staging` branch push / dispatch, and require manual `workflow_dispatch` targeting `production` environment (`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`).
- **Next.js Config (`next.config.ts`):** `poweredByHeader: false`, `images.formats: ["image/avif", "image/webp"]`, Supabase remote image wildcard (`*.supabase.co`), full security header matrix, and `X-Robots-Tag: noindex, nofollow, noarchive` on private/admin/shop routes.

## Environment Variable Classification (Values Never Logged)
- **Public (`NEXT_PUBLIC_*`):** `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, optional `NEXT_PUBLIC_SENTRY_DSN`, optional `NEXT_PUBLIC_VAPID_PUBLIC_KEY`.
- **Server-Only Secrets:** `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` (migrations CLI only), optional `RESEND_API_KEY` / `SMTP_HOST` / `EMAIL_FROM`, optional `SENTRY_AUTH_TOKEN`, optional `VAPID_PRIVATE_KEY`.
- **CI / Staging QA Only (Never Production):** `QA_CUSTOMER_EMAIL/PASSWORD`, `QA_SHOP_EMAIL/PASSWORD`, `QA_ADMIN_EMAIL/PASSWORD`.

## Production Release Readiness Matrix
| Item | Status | Notes |
| --- | --- | --- |
| Build (`next build`), TypeScript, Lint, Formatting | **Verified** | Zero errors/warnings across all app routes and APIs |
| Dependency Security (`npm audit`) | **Verified** | `0` vulnerabilities reported |
| Database Migrations & RLS Coverage | **Verified (SQL Inspection)** | `21` SQL files, `28/28` tables RLS-enabled, `65` indexes, `0021` advisor hardening present in repo; live remote Supabase push not executed locally |
| Monitoring & Healthcheck Endpoint | **Partially Verified** | Structured JSON redacting logger (`src/lib/logger.ts`) + `/api/v1/health` verified; external APM (`@sentry/nextjs`) & Vercel Web Analytics remain optional unconfigured integrations (`NEXT_PUBLIC_SENTRY_DSN` optional) |
| Multi-Region Edge Rate Limiting | **Partially Verified** | In-memory limiter active (`src/lib/security/rate-limit.ts`); external Upstash Redis / WAF custom rule recommended at high concurrency |
| Live Staging Auth E2E (`phase36`) | **Blocked Locally (Missing Credentials)** | Local `.env.local` intentionally absent; pass in CI when staging secrets are bound |

## Pre-Release Deployment Checklist (Manual Approval Required)
1. Confirm Vercel & GitHub environment variables (`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
2. Take Supabase PostgreSQL backup before applying any pending migrations (`0001`–`0021`).
3. Verify Supabase Auth URL Configuration (`Site URL` and `Redirect URLs` include production origin + `/**`).
4. Confirm at least one verified `SUPER_ADMIN` profile exists securely in PostgreSQL (never via public signup).
5. Verify Cloudflare / Vercel WAF + TLS HTTPS active on production domain and re-verify `/api/v1/health` returns `ok: true` post-deploy.
6. Keep Rollback Ready: Vercel instant deployment rollback + point-in-time DB recovery if schema changed.
