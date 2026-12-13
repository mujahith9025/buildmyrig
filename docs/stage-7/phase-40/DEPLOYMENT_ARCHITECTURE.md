# Phase 40 – Deployment Architecture

**Project:** BuildMyRig – Mobile-First Multi-Vendor Custom PC Builder Platform  
**Status:** Architecture prepared & validated locally; **not yet deployed to live production** (awaiting explicit user authorization).

---

## 1. High-Level Topology

```
Customer / Shop Owner / Super Admin Browser (HTTPS)
   │
   ▼
Vercel Edge / Next.js 16.5.0 Application Host (Node/Serverless + Static Edge Assets)
   ├── App Router SSR + API Routes (`/api/v1/*`) + Proxy Middleware (`src/proxy.ts`)
   ├── Security Headers (`next.config.ts`: CSP, HSTS, X-Frame-Options, X-Robots-Tag)
   └── Static Assets / 3D Visualizer Chunk (`next/dynamic`, `ssr: false`)
   │
   ▼ (HTTPS + RLS JWT / Server-Only Service Role)
Supabase Cloud Platform (Single Managed Backend Stack)
   ├── Supabase PostgreSQL (`0001`–`0020` migrations, Row Level Security, Atomic RPCs)
   ├── Supabase Auth (Session cookies, email/password, password recovery)
   ├── Supabase Realtime (Customer live notifications; polling fallback if unavailable)
   └── Supabase Storage (`shop-media`, `component-media` buckets)
```

---

## 2. Environment Strategy

| Environment | Hosting Target | Database / Auth Target | Purpose & Access Control |
| :--- | :--- | :--- | :--- |
| **Development** | Local Node (`npm run dev` / `npm run start`) | Dedicated dev Supabase project (`.env.local`, currently unconfigured in this workspace) | Local development, Vitest unit/concurrency checks, local Playwright UI & security verification |
| **Staging / Preview** | Vercel Preview / Staging Branch (`staging`) | Isolated Staging Supabase project (`0001`–`0020` applied + `QA_*` seed accounts) | End-to-end live RLS verification (`tests/e2e/phase36/role-workflows-backend.spec.ts`), PITR restore rehearsal, founder UAT |
| **Production** | Vercel Production (`main` branch, manually gated via GitHub `environment: production`) | Dedicated Production Supabase project (PITR enabled, restricted service role access) | Live customers, approved local computer shops, and Super Admin governance |

---

## 3. Portal & Tenant Isolation Architecture

- **Single Next.js Application with Scoped Route Groups:**
  - `(customer)/*`: Public discovery, catalogue, 2D PC builder, 3D visualizer, build comparison, `/my-builds`, `/my-enquiries`, `/notifications`. Enforces zero commercial price exposure.
  - `(shop)/shop/*`: Protected via `src/proxy.ts` + `requirePageAccess(["SHOP_OWNER"])`, plus server-side tenant scoping (`shop_id`) and PostgreSQL RLS.
  - `(admin)/admin/*`: Protected via `src/proxy.ts` + `requirePageAccess(["SUPER_ADMIN"])` + `noindex, nofollow` headers (`next.config.ts`).
- **No Redundant Infrastructure Changes:** Preserves the approved Next.js 16.5 + React 19 + Tailwind CSS v4 + Supabase PostgreSQL + Storage stack already implemented and tested across Phases 11–39.
