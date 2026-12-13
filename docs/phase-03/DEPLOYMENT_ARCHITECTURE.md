# Phase 03 – Deployment, Environments & Monitoring Architecture

**Date:** 2026-12-11  
**Hosting Stack:** **Vercel** (Next.js App Router Web + `/api/v1/*`) + **Supabase Cloud** (PostgreSQL, Auth, RLS, Storage) + **GitHub Actions** CI/CD (`gh` CLI authenticated as `mujahith9025`).

---

## 1. Environment Topology

| Environment | Purpose | Web / API Host | Database & Auth | Access & Data Policy |
| :--- | :--- | :--- | :--- | :--- |
| **Local Development** | Feature dev, Vitest, Playwright local tests | `http://localhost:3000` (`next dev`) | Linked Supabase Dev Project *(or local Supabase Docker stack if Docker installed later)* | Uses test/seed data only; `.env.local` gitignored. |
| **Preview / Staging** | Automated per-PR verification & UAT | Vercel Preview URLs (`pr-*.vercel.app`) | Dedicated Supabase Staging Project | Mirrors production RLS & migrations; seeded with synthetic shops/parts. |
| **Production** | Live mobile-first platform | Vercel Production (`buildmyrig.*`) | Dedicated Supabase Production Project (PITR backups enabled) | Strict TLS, HSTS, rate limits, Sentry alerts, restricted DB console access. |

---

## 2. Deployment & CI/CD Pipeline

```mermaid
flowchart LR
    Dev["Developer Push / PR to GitHub"] --> CI["GitHub Actions CI"]
    CI --> Lint["TypeScript (tsc --noEmit) + ESLint"]
    Lint --> Unit["Vitest (Compatibility, PSU Math, Price-Leakage DTO Tests)"]
    Unit --> Build["Next.js Production Build"]
    Build --> E2E["Playwright Mobile/Tablet/Desktop + Axe A11y"]
    E2E --> Review["Optional CodeRabbit PR Review (Once Authenticated)"]
    Review --> Mig["Supabase DB Migration (supabase db push on merge)"]
    Mig --> Deploy["Vercel Production Deploy"]
```

### Required CI Quality Gates (Before Production Deploy)
1. **Static Checks:** `tsc --noEmit` (`strict: true`) + `eslint`.
2. **Unit & Security Privacy Suite (`Vitest`):**
   - `COMPAT-01` compatibility rules across valid/invalid CPU/Mobo/RAM/GPU/Cooler/PSU/Case combinations.
   - `PSU-01` wattage, headroom, `12V`, EPS, and UPS calculations.
   - **Commercial Price-Leakage Gate:** Asserts customer DTO schemas & mock API responses contain zero price/cost/margin keys.
3. **E2E & Accessibility (`Playwright` + `@axe-core/playwright`):**
   - Mobile (`375×812`, `390×844`), Tablet (`768×1024`, `1024×768`), Desktop (`1440×900`) — verifying `0px` horizontal overflow, fixed tablet navigation drawer, `>= 44×44px` tap targets, zero FAB overlap, and WCAG 2.1 AA compliance.
   - Multi-vendor isolation E2E (Shop A cannot access Shop B enquiries/inventory; Customer cannot access `/shop` or `/admin` or see prices).

---

## 3. Environment Variables & Secret Management

| Variable | Visibility | Environment Scope | Purpose |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public (Client + Server) | All | Supabase project REST/Auth endpoint |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public (Client + Server) | All | Public anon key (safe only because strict **RLS** protects every table) |
| `NEXT_PUBLIC_SITE_URL` | Public | All | Canonical domain for OAuth redirects & metadata |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-Only Secret** | Server only | Trusted admin/background ops (never `NEXT_PUBLIC_`, never client-bundled) |
| `DATABASE_URL` | **Server-Only Secret** | CI / Migrations | Direct/pooled Postgres connection string for `supabase db push` |
| `SENTRY_DSN` / `SENTRY_AUTH_TOKEN` | **Server-Only Secret** (DSN optional) | Preview / Prod | Error telemetry & source-map upload |
| `UPSTASH_REDIS_REST_URL` & `TOKEN` | **Server-Only Secret** *(Optional P0/P1)* | Preview / Prod | Distributed sliding-window rate limiting |

---

## 4. Monitoring, Backups & Rollback Strategy

- **Application Monitoring:** Sentry captures server Route Handler exceptions (`requestId` correlated) and client boundary crashes; Vercel Speed Insights tracks real-user mobile `LCP`, `INP`, and `CLS`.
- **Database Backups & Migrations:**
  - All schema & RLS policies live version-controlled in `supabase/migrations/*.sql`.
  - Production Supabase enables daily automated backups + Point-in-Time Recovery (PITR); schema changes follow **expand-and-contract** forward migrations (never destructive `DROP COLUMN` without migration staging).
- **Instant Rollback:** Vercel preserves immutable deployment builds allowing 1-click instant rollback for web/API regressions; backward-compatible SQL migrations prevent rollback breakage.
- **Repository Isolation Reminder (From Phase 00):** Initialize a dedicated Git repository inside `d:\My Project\BuildMyRig\` (distinct from parent `d:\My Project\.git`) when implementation begins in Phase 04+.
