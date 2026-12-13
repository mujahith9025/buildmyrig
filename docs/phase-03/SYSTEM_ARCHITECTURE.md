# Phase 03 – BuildMyRig System Architecture Overview

**Document Version:** 1.0 (Phase 03 Specification)  
**Date:** 2026-12-11  
**Project:** BuildMyRig — Mobile-First Multi-Vendor Custom PC Builder Platform  
**Status:** Architecture Specification Only (No Code Implemented Yet)

---

## 1. Architectural Goals & Design Drivers

Informed by **Phase 00** (Windows toolchain & missing local DB/Docker CLIs), **Phase 01** (NukePC strengths and mobile/accessibility/security defects), and **Phase 02** (3-role multi-vendor requirements & strict zero-price customer privacy):

1. **Mobile-First Performance (`95%` Mobile Users):** Fast first paint (`LCP <= 2.5s`), low interaction latency (`INP <= 200ms`), `0px` horizontal overflow, and `<= 3` WOFF2 font preloads.
2. **Strict Multi-Vendor Isolation:** Every Shop Owner accesses only their own `shop_id` records, enforced by **both** server-side RBAC checks and **PostgreSQL Row Level Security (RLS)**.
3. **Zero-Leakage Customer Price Privacy:** Commercial data (purchase costs, selling prices, profit margins, offline quote amounts) is physically isolated in shop-only tables/columns, denied by RLS to `CUSTOMER`/`ANON`, and stripped by Zod output DTOs.
4. **Atomic Enquiry Persistence + Honest WhatsApp Routing:** Enquiries save atomically via PostgreSQL transaction (`saved_build` + `enquiries` + immutable `enquiry_items` snapshot) before opening a pre-filled `wa.me` Click-to-Chat link—never claiming WhatsApp message delivery.
5. **Extensible Clean Boundaries:** Modular TypeScript domain core and `/api/v1/*` JSON contracts ready for future 3D rig previews (`P2`), prebuilt starter templates (`P2`), notifications (`P3`), and native mobile apps.

---

## 2. High-Level System Topology

```mermaid
flowchart TB
    subgraph Clients["Client Layer (95% Mobile Browsers + Desktop)"]
        CustUI["Customer App (Mobile-First Builder & Shops)"]
        ShopUI["Shop Owner Dashboard (/shop/*)"]
        AdminUI["Super Admin Console (/admin/*)"]
    end

    subgraph Edge["Vercel Edge & Next.js App Router"]
        MW["Auth & Role Middleware (@supabase/ssr Cookies)"]
        RSC["React Server Components & SSR Pages"]
        API["REST API Route Handlers (/api/v1/*) & Server Actions"]
        Domain["Shared TS Domain Core (Compatibility, PSU Engine, DTO Mappers)"]
    end

    subgraph Supabase["Supabase Managed Backend"]
        Auth["Supabase Auth (Email/Password, Google OAuth, OTP)"]
        PG["PostgreSQL + Row Level Security (RLS) + ACID RPCs"]
        Storage["Supabase Storage (Public Media & Private Docs Buckets)"]
    end

    subgraph External["External Channels & Observability"]
        WA["WhatsApp App / Web (wa.me Click-to-Chat)"]
        Sentry["Error & Performance Telemetry (Sentry / Vercel Analytics)"]
    end

    CustUI & ShopUI & AdminUI --> MW
    MW --> RSC & API
    RSC --> Domain
    API --> Domain
    Domain --> Auth
    Domain --> PG
    API --> Storage
    CustUI -. "Manual Tap to Send" .-> WA
    Edge --> Sentry
```

---

## 3. Architecture Layer Breakdown (Task 1)

| Layer | Architecture & Responsibilities |
| :--- | :--- |
| **Frontend Architecture** | Single Next.js App Router (`React 19`, `TypeScript`, `Tailwind CSS`, `shadcn/ui`) organized into isolated Route Groups: `(customer)`, `(auth)`, `(shop)`, and `(admin)`. Ephemeral mobile builder selections live in `Zustand` + `localStorage` draft persistence; server state uses RSC streaming + `TanStack Query` / fetch wrappers. |
| **Backend Architecture** | Modular server monolith inside Next.js Route Handlers (`/api/v1/*`) and Server Actions. Enforces Zod input validation, session verification, RBAC + shop ownership checks, deterministic compatibility/PSU re-validation, and strict output DTO projection (`CustomerComponentDTO`, `CustomerEnquiryDTO`). |
| **Database Architecture** | **PostgreSQL (Supabase)** with normalized relational tables across identity (`profiles`), shops (`shops`), 18-category master catalogue (`categories`, `components` + typed specs), shop availability (`shop_component_inventory`), shop-private costs (`shop_private_pricing`), builds (`saved_builds`, `saved_build_items`), enquiries (`enquiries`, `enquiry_items`, `enquiry_internal_notes`), and immutable `audit_logs`. |
| **Authentication** | **Supabase Auth** integrated via `@supabase/ssr` storing short-lived JWTs in `HttpOnly; Secure; SameSite=Lax` cookies (remediating NukePC's `localStorage.id_token` XSS flaw). Supports Email/Password, Google OAuth, and OTP verification. |
| **Authorization** | Defense-in-depth: **(1) Edge Middleware** role-gate redirects; **(2) Server Route Handler** explicit `requireRole()` + `requireApprovedShop()` verification; **(3) PostgreSQL RLS** policies tying `auth.uid()` to `profiles.role` and `shops.owner_user_id`. |
| **API Communication** | SSR pages fetch via server-side Supabase/domain helpers directly; client interactions call `/api/v1/*` JSON endpoints (documented in `API_ARCHITECTURE.md`) with uniform `{ data }` / `{ error: { code, message, requestId } }` envelopes. Ready for future mobile app clients. |
| **Storage** | **Supabase Storage** segmented into public read buckets (`component-media`, `shop-branding`, `user-avatars`) and private signed-URL buckets (`shop-verification-docs`, `enquiry-attachments`), paired with Next.js `<Image>` responsive sizing. |
| **External Integrations** | **WhatsApp Click-to-Chat (`wa.me`)** with sanitized, price-free pre-filled configuration messages (`whatsapp_opened_at` click logging only); **Google OAuth** via Supabase Auth; **Email/SMS OTP** via Supabase Auth / configured SMTP or Twilio provider (per `UD-06`). |
| **Hosting** | **Vercel** for Next.js SSR, Edge Middleware, automatic PR preview environments, and CDN caching of static assets; **Supabase Cloud** for managed Postgres, Auth, and Storage. |
| **Monitoring** | **Sentry** (`@sentry/nextjs`, already proven on host in `Safe Steps/`) with PII & price-key scrubbing, **Vercel Analytics / Speed Insights** for real-user mobile Core Web Vitals (`LCP`, `INP`, `CLS`), and immutable Postgres `audit_logs` for admin/security governance. |

---

## 4. Future Extensibility Seams (Task 8 — Designed Now, Not Implemented Yet)

| Future Capability | Architectural Seam Reserved in P0/P1 |
| :--- | :--- |
| **Advanced 3D PC Visualization (`P2`)** | Isolated `src/components/three/` lazy-loaded slot (`next/dynamic`, `ssr: false`) + nullable `components.model_3d_key` metadata; zero Three.js bytes shipped to mobile P0 users until opt-in. |
| **Prebuilt Configurations (`P2`)** | `starter_templates` + `starter_template_items` tables reuse `COMPAT-01`, `PSU-01`, and `CustomerComponentDTO` (still zero customer prices) to pre-load builds into the Builder. |
| **More Component Categories (`P2+`)** | Data-driven `categories` table (`slug`, `is_required`, `allow_multiple`, `attribute_schema`) + `components.specs_jsonb` indexed via GIN alongside typed core columns (`CPU`, `Mobo`, `RAM`, `GPU`, `PSU`, `Cabinet`, `Cooler`). |
| **Additional Shops & Multi-Location (`P1+`)** | `shops` + `shop_service_areas` 1:N design scales horizontally to hundreds of approved shops; indexed `(shop_id, availability_status)` keeps builder filtering fast. |
| **Notifications (`P2/P3`)** | Domain event emitter pattern (`enquiry.created`, `shop.approved`) decoupled from `submit_enquiry` RPC so Email/Push/WhatsApp Cloud API adapters plug in cleanly later. |
| **Verified Shop Reviews (`P2`)** | `shop_reviews` table keyed to `(enquiry_id, customer_id, shop_id)` ensuring only customers who actually submitted an enquiry to a shop can review it. |
| **Advanced Compatibility Rules (`P1/P2`)** | Versioned pure TypeScript rule registry (`rules/*.ts`) supporting rule metadata overrides (e.g., RAM height vs dual-tower cooler clearance, PCIe lane sharing). |
| **Future Mobile Apps (iOS / Android)** | All mutations and read queries exposed as clean `/api/v1/*` REST JSON endpoints accepting Bearer tokens in addition to web `HttpOnly` cookies. |
