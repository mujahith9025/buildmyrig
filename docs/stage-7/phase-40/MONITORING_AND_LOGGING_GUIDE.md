# Phase 40 – Monitoring and Logging Guide

**Project:** BuildMyRig  
**Verification Note:** Structured server logging (`src/lib/logger.ts`), error boundaries (`src/app/error.tsx`, `src/app/global-error.tsx`), and `/api/v1/health` (`src/services/health.service.ts`) are active in code. **External telemetry SDKs (`@sentry/nextjs`) and uptime webhooks are NOT yet installed/configured (`package.json` contains no Sentry dependency despite `NEXT_PUBLIC_SENTRY_DSN` in `.env.example` / `src/lib/env.ts`).**

---

## 1. Current Implemented Observability Capabilities

| Layer | Implementation Location | What Is Recorded | Privacy Protection Verified |
| :--- | :--- | :--- | :--- |
| **Structured Server Logging** | `src/lib/logger.ts` (`logEvent`) | ISO timestamp, level (`info`/`warn`/`error`), message, scrubbed metadata | Redacts `password`, `token`, `secret`, `apikey`, `servicerole`, `authorization`, `cookie`, `phone`, `whatsapp`, `email`, `purchaseprice`, `sellingprice`, `margin`, plus embedded DB connection string passwords (`://[REDACTED]@`) |
| **API Error Envelope** | `src/lib/api/response.ts` (`fail()`) | Unique `requestId` (`crypto.randomUUID()`), error name & sanitized message in logs | Returns generic HTTP `500` `"An unexpected server error occurred."` to clients without stack traces |
| **Health Probe** | `GET /api/v1/health` (`src/services/health.service.ts`) | Returns `"ok"` or `"degraded"` after probing `shops` head query | Never prints `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, or connection credentials |
| **React Error Boundaries** | `src/app/error.tsx`, `global-error.tsx`, `(shop)/error.tsx`, `(admin)/error.tsx` | Safe JSON log containing `{ event, digest, name }` | Zero sensitive customer/shop inputs exposed |
| **Security & Tenant Audit Ledger** | PostgreSQL `audit_logs`, `enquiry_activities`, `stock_movements` | Admin approvals/suspensions, role changes, enquiry lifecycle mutations, stock quantity movements | Immutable append-only storage (`prevent_stock_movement_mutation`), Super Admin / tenant scoped reads |

---

## 2. Production Telemetry Setup Requirements (Pending Launch Action)

1. **Error Tracking (`@sentry/nextjs`):** Install `@sentry/nextjs` cleanly, configure `sentry.client.config.ts` / `sentry.server.config.ts`, bind `NEXT_PUBLIC_SENTRY_DSN` and `SENTRY_AUTH_TOKEN`, and mirror `scrubRecord()` inside Sentry's `beforeSend` hook so zero customer phone numbers or shop prices reach Sentry.
2. **External Uptime Monitoring:** Configure Better Stack / Pingdom / Vercel Monitoring to poll `GET https://buildmyrig.in/api/v1/health` every 60 seconds and alert on non-200 or `data.status !== "ok"`.
3. **Supabase DB Telemetry:** Monitor PgBouncer connection saturation (`> 80%`), slow queries via `pg_stat_statements` (`p95 > 250ms`), Storage quota/4xx-5xx bursts, and Supabase Auth rate-limit rejections.
4. **CI/Deploy Alerts:** Route GitHub Actions failure alerts (`quality_and_build`, `deploy_staging`, `deploy_production`) and Vercel deploy hooks to Slack/Ops email.
5. **Distributed Rate Limit Telemetry:** Replace or upgrade single-node in-memory buckets (`src/lib/security/rate-limit.ts`) with Redis/Upstash before scaling horizontally across multiple edge/serverless workers.
