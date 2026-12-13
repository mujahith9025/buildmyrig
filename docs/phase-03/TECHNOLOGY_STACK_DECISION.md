# Phase 03 – Technology Stack Decision & Evaluation

**Date:** 2026-12-11  
**Evaluation Grounded In:** Phase 00 (`DEVELOPMENT_ENVIRONMENT.md`, `MISSING_DEPENDENCIES.md`), Phase 01 (`NUKEPC_RESEARCH_SUMMARY.md`), and Phase 02 (`PRODUCT_REQUIREMENTS_DOCUMENT.md`).

---

## 1. Host Environment & Sibling Baseline Reality Check

From Phase 00 inspection:
- **Verified Installed:** `Node.js v26.14.0`, `npm 11.21.3`, `Git 2.55.0`, `GitHub CLI 2.103.0` (`mujahith9025`), `Python 3.11.9`, `Chrome 158`, `Edge 158`, `@playwright/cli 0.1.25`, `coderabbit 0.9.9` (signed out).
- **Proven Compatible on This Windows Machine (via sibling repos `Safe Steps/` & `WebInspect AI/`):** `Next.js 16.x`, `React 19.x`, `TypeScript 5.x`, `Tailwind CSS 4.x`, `@supabase/ssr`, `@supabase/supabase-js`, `zod 4.x`, `vitest 5.x`, `@playwright/test 1.65.x`, `@axe-core/playwright`, `three 0.187.0`, `@sentry/nextjs`.
- **Missing Globally (Must Install Later After Approval):** `supabase` CLI, `vercel` CLI, `docker`, `psql`, `pnpm` (optional), and BuildMyRig's project-local `node_modules`.

---

## 2. Stack Evaluation & Decisions

| Layer | Candidate Evaluated | Decision | Justification & Trade-Offs |
| :--- | :--- | :---: | :--- |
| **Frontend Framework** | **Next.js (App Router) + React + TypeScript (`strict: true`)** | **ADOPT** | Matches NukePC's SSR/SEO strengths while fixing its 4-CSS-engine bloat. Server Components allow filtering shops & stripping any internal fields server-side before HTML/flight serialization. Proven working on this host (`Next 16.x` / `React 19.x`). **Trade-off:** App Router server/client boundary discipline required so shop/admin code never leaks into customer bundles. |
| **UI Styling & Components** | **Tailwind CSS + `shadcn/ui` (Radix UI) + `lucide-react`** | **ADOPT** | Directly supported by installed `ui-styling`, `impeccable`, `ui-ux-pro-max`, `hallmark`, and `web-design-guidelines` skills. Radix primitives provide accessible mobile drawers/bottom sheets, comboboxes, and dialogs out of the box (fixing NukePC's focus/ARIA bugs). **Trade-off:** Needs intentional custom design tokens (`DESIGN.md`) to avoid generic SaaS look. |
| **Client State & Forms** | **Zustand (`localStorage` draft) + React Hook Form + Zod** | **ADOPT** | Replaces NukePC's heavy Redux Toolkit + Formik + Yup stack with lightweight type-safe schemas shared directly between client forms and server `/api/v1/*` handlers (`1` validation source of truth). |
| **Backend Architecture** | **Next.js Server Tier (RSC + Route Handlers `/api/v1/*` + Server Actions)** vs **Separate Express/Fastify API** | **ADOPT Next.js Server Tier (Modular Monolith)** | Eliminates deploying/maintaining a separate Node server (`api.nukepc.in`) and cross-origin cookie headaches at MVP, while keeping all business logic in framework-agnostic `src/lib/domain/` services + `/api/v1/*` JSON endpoints. **Trade-off:** Serverless function execution limits (`10–60s` on Vercel) mean no long-running background jobs inside request handlers; if future workloads need heavy queues/workers, `src/lib/domain/` extracts cleanly. |
| **Database, Auth, RLS & Storage** | **Supabase (PostgreSQL + Supabase Auth + RLS + Supabase Storage)** vs **Self-hosted Postgres + Prisma + Custom JWT** | **ADOPT Supabase** *(with strict SQL migrations & typed client)* | Phase 00 confirmed **no local Docker or PostgreSQL** is installed on this Windows machine. Supabase provides managed Postgres, built-in Google OAuth + Email/OTP Auth, `@supabase/ssr` `HttpOnly` cookie sessions, native **Row Level Security** for multi-vendor tenant isolation + price privacy, and S3-compatible Storage buckets in one platform. **Trade-off:** Vendor lock-in to Supabase Auth/RLS helpers (`auth.uid()`), mitigated by keeping all SQL schema & RLS standard PostgreSQL inside `supabase/migrations/`. *(Note: Pure `supabase-js` PostgREST lacks multi-statement client transactions; solved cleanly via PostgreSQL `PL/pgSQL` RPC functions like `submit_enquiry` for ACID transactions.)* |
| **Testing & QA** | **Vitest + Testing Library + `@playwright/test` + `@axe-core/playwright`** | **ADOPT** | **Vitest** runs compatibility rules, PSU wattage math, and Zod DTO price-leakage assertions in milliseconds. **Playwright + Axe** tests `375×812`, `390×844`, `768×1024`, and `1440×900` viewports (fixing NukePC's tablet nav dead zone & mobile FAB overlaps). `playwright-cli` (`0.1.25`) and `rea` MCP complement visual verification. |
| **Deployment & Hosting** | **Vercel (Web/API) + Supabase Cloud (DB/Auth/Storage)** | **ADOPT** | Zero-ops Git-based preview deployments per PR (`gh` CLI already authenticated), native Next.js App Router optimization, built-in Edge CDN and security headers. **Trade-off:** Bandwidth/serverless invocation quotas on free/hobby tiers; mitigated via static caching of catalogue pages and direct Supabase Storage CDN URLs for media. |
| **3D Visualization** | **Three.js + `@react-three/fiber` + `@react-three/drei`** | **DEFER TO P2** | Phase 02 targets `95%` mobile users and marks 3D preview `P2`. Deferring avoids shipping `~1.7 MB` JS+GLB to mobile P0 users while reserving a clean `src/components/three/` dynamic-import seam (replacing NukePC's buggy `GTAOPass` with baked AO + `EXT_meshopt_compression`). |

---

## 3. Missing Dependencies & Setup Checklist (Deferred Until Implementation Phase)

Per Phase 00 and Phase 03 rules, **nothing is installed yet**:
1. **Local CLIs / Packages Needed at Project Scaffolding:**
   - Project dependencies: `next`, `react`, `react-dom`, `typescript`, `tailwindcss`, `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `zustand`, `react-hook-form`, `@hookform/resolvers`, `lucide-react`, `@sentry/nextjs` (optional).
   - Dev/Test dependencies: `vitest`, `@testing-library/react`, `@playwright/test`, `@axe-core/playwright`, `eslint`, `prettier`.
   - Global/npx CLIs: `supabase` CLI (for managing `supabase/migrations/` & `supabase gen types typescript`), `vercel` CLI (optional for local link/deploy).
2. **External Accounts / Provisioning Needed Later:**
   - Supabase Cloud project (URL, Anon Key, Service Role Key — server-only).
   - Google Cloud OAuth Client ID/Secret (for Google Sign-In via Supabase Auth).
   - Vercel project linked to GitHub repository.
   - Optional Marketplace plugins (`antigravity-plugins-partners/plugin/supabase`, `vercel-plugin`, `context7`) if user approves adding them.
