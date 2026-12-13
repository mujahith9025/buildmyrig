# Phase 39 – Production Monitoring & Observability Requirements

**Project:** BuildMyRig  
**Current Observable Telemetry State (Verified Directly in Workspace):**
- Structured JSON server logging exists in `src/lib/logger.ts` (`logEvent(level, message, meta)` with recursive PII, commercial-price, service-key, and URI-credential scrubbing).
- Health check probe endpoint exists at `GET /api/v1/health` (`src/services/health.service.ts`).
- `NEXT_PUBLIC_SENTRY_DSN` and `SENTRY_AUTH_TOKEN` environment keys are declared in `.env.example` and `src/lib/env.ts` (Zod optional URL validation), **however `@sentry/nextjs` is NOT currently installed in `package.json`**.

---

## 1. Monitoring & Alerting Matrix

| Signal Area | Verified Current Implementation | Production / Launch Requirement | Recommended Alert Threshold |
| :--- | :--- | :--- | :--- |
| **Application & Client Error Tracking** | `src/app/error.tsx`, `src/app/global-error.tsx`, `src/app/(shop)/error.tsx`, `src/app/(admin)/error.tsx`, `src/lib/logger.ts` structured console logs | Install & initialize error-tracking SDK (e.g., `@sentry/nextjs` wired to `NEXT_PUBLIC_SENTRY_DSN`) with `beforeSend` scrubbing preserving zero PII/price leakage | Alert immediately on any spike > 5 unhandled 5xx/client exceptions in 5 min |
| **API Uptime & DB Connectivity** | `GET /api/v1/health` (`src/services/health.service.ts`) checks `shops` head query and returns `"ok"` vs `"degraded"` | External synthetic uptime check polling `/api/v1/health` every 60s from primary user region | Page on-call if status != `200` or `"ok"` for 2 consecutive checks |
| **Database & Connection Pooling** | Supabase PostgreSQL queries (`0001`–`0020`) | Enable Supabase query performance insights + PgBouncer pool saturation alerts + `pg_stat_statements` slow query alerts | Alert when p95 query time > 250ms or connection pool > 80% |
| **API Rate Limiting & Abuse** | In-memory sliding window `enforceRateLimit()` (`src/lib/security/rate-limit.ts`) | Migrate or back rate limiting with distributed store (e.g., Upstash Redis) if deploying across multi-region / multi-instance serverless workers so limits share state globally | Alert on sustained `RATE_LIMITED` bursts on `/api/v1/auth/*` or `/api/v1/enquiries` |
| **Real-User Core Web Vitals (RUM)** | Playwright baseline (`PERF-CWV-01`) verified locally (`CLS = 0`, `LCP <= 568ms`) | Enable Next.js / Vercel Speed Insights or Web Vitals `reportWebVitals` beacon for mobile 4G telemetry | Track p75 Mobile LCP < 2.5s, INP < 200ms, CLS < 0.1 |
| **Security & Tenant Anomaly Auditing** | PostgreSQL `audit_logs` table + structured `SECURITY` warning logs | Daily digest / SIEM forwarding of failed admin actions, `CONFLICT` spikes, and shop suspension/approval transitions | Alert on repeated `401`/`403` admin probe bursts |

---

## 2. Telemetry Privacy Guardrails (Mandatory)

All log aggregators and APM/error-tracking payloads MUST preserve BuildMyRig's privacy boundaries:
1. Never ship customer phone numbers, WhatsApp numbers, email addresses, or `SUPABASE_SERVICE_ROLE_KEY` to external browser telemetry.
2. Never log or attach `shop_component_commercials` (`purchase_price`, `selling_price`, `margin`) to customer-visible diagnostics or Sentry breadcrumbs.
