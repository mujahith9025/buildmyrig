# Phase 03 – Frontend & Application Structure Architecture

**Date:** 2026-12-11  
**Primary Constraint:** ~95% mobile traffic (`360px–430px` primary viewport), WCAG 2.1 AA, zero customer price visibility, and strict role separation across Customer, Shop Owner, and Super Admin experiences.

---

## 1. Application Structure Decision: Route Groups vs. Separate Apps (Task 2)

**Evaluated Options:**
- **Option A (Chosen): Single Next.js App Router Application with Role-Isolated Route Groups** (`(customer)`, `(auth)`, `(shop)`, `(admin)`).
- **Option B:** Three separate Next.js/Vite deployments (e.g., `buildmyrig.in`, `shop.buildmyrig.in`, `admin.buildmyrig.in` — similar to NukePC's split `nukepc.in` + `support.nukepc.in`).

### Comparison & Trade-Offs

| Criterion | Single App with Route Groups (Chosen) | Three Separate Apps |
| :--- | :--- | :--- |
| **Shared Compatibility & PSU Engine** | Direct TypeScript imports (`src/lib/domain/compatibility.ts`, `psu.ts`, `types/`) with zero package-publishing overhead. | Requires setting up a monorepo (`pnpm`/Turborepo) and syncing versions across 3 builds. |
| **Authentication & Session Sharing** | Single Supabase Auth origin & `HttpOnly` cookie; zero cross-subdomain cookie/SSO friction (avoids NukePC's split `nukepc.in` vs `support.nukepc.in` login bug). | Requires cross-subdomain cookie config or separate logins. |
| **Deployment & Cost (MVP)** | 1 Vercel project, 1 CI/CD pipeline, 1 atomic PR preview covering Customer + Shop + Admin end-to-end tests. | 3 separate deploys and environment configurations. |
| **Bundle & Security Risk (Trade-Off)** | **Risk:** Accidental import of Shop/Admin components or private DTOs into Customer client bundles. **Mitigation:** Strict ESLint/directory isolation (`src/components/customer` never imports `shop`/`admin`), Server Component data fetching, and Edge Middleware blocking `/shop/*` & `/admin/*` before any page executes. | Physical bundle separation by deploy. |

> **Extensibility Note:** If BuildMyRig later spins out a dedicated Shop Owner or Admin subdomain/mobile app, all `/shop/*` and `/admin/*` UI modules already talk to `/api/v1/shop/*` and `/api/v1/admin/*`, making extraction straightforward.

---

## 2. Directory & Route Group Topology

```text
src/
├── app/
│   ├── layout.tsx                       # Root fonts (<=3 WOFF2), SkipLink, Toast, Theme/Auth providers
│   ├── (auth)/                          # Split/clean auth shell (no storefront footer/dock)
│   │   ├── login/page.tsx
│   │   ├── register/page.tsx
│   │   ├── forgot-password/page.tsx
│   │   └── shop-register/page.tsx       # Prospective Shop Owner application / invite redemption
│   ├── (customer)/                      # Mobile-first Customer App (CustomerShell + MobileDock)
│   │   ├── page.tsx                     # Mobile-first landing + quick shop & builder entry
│   │   ├── shops/page.tsx               # Approved shop discovery & city filter
│   │   ├── shops/[slug]/page.tsx        # Shop profile + CTA to build with this shop
│   │   ├── builder/page.tsx             # Unified Slot-Based PC Builder + Compatibility + PSU Engine
│   │   ├── components/page.tsx          # 18-category component catalogue (shop-filtered, zero prices)
│   │   ├── components/[slug]/page.tsx   # Technical spec detail page (zero prices)
│   │   ├── my-builds/page.tsx           # Saved & editable builds
│   │   ├── enquiries/page.tsx           # Enquiry history + immutable snapshots + WhatsApp reopen
│   │   ├── profile/page.tsx             # Customer profile & autofill contact settings
│   │   └── (legal)/{privacy,terms,disclaimer}/page.tsx
│   ├── (shop)/shop/                     # Shop Owner Dashboard (ShopShell, gated to SHOP_OWNER + APPROVED)
│   │   ├── pending/page.tsx             # Pending / Rejected / Suspended status screen
│   │   ├── dashboard/page.tsx           # Shop KPIs & follow-up alerts
│   │   ├── profile/page.tsx             # Shop profile, hours, WhatsApp E.164 setup
│   │   ├── inventory/page.tsx           # Toggle availability (+ private costs if UD-04 approved)
│   │   ├── enquiries/page.tsx           # Shop-scoped enquiry inbox
│   │   ├── enquiries/[id]/page.tsx      # Customer contact, immutable build snapshot, status, internal notes
│   │   └── reports/page.tsx             # Shop analytics & CSV export
│   ├── (admin)/admin/                   # Super Admin Console (AdminShell, gated to SUPER_ADMIN)
│   │   ├── dashboard/page.tsx           # Platform KPIs & pending approval queues
│   │   ├── shops/page.tsx               # Invitations, approvals, rejections, suspensions
│   │   ├── users/page.tsx               # User directory & role/RBAC management
│   │   ├── catalogue/page.tsx           # 18 categories + Master Component CRUD
│   │   ├── enquiries/page.tsx           # Platform-wide enquiry & SLA monitoring
│   │   ├── analytics/page.tsx           # Global reports & CSV export
│   │   ├── audit-logs/page.tsx          # Immutable security & governance log viewer
│   │   └── settings/page.tsx            # Global PSU headroom, rate limits, legal/WA settings
│   └── api/v1/...                       # REST API Route Handlers
├── components/
│   ├── ui/                              # shadcn/ui accessible primitives (>=44px mobile touch targets)
│   ├── customer/                        # Builder slots, bottom-sheet part picker, compatibility bar, WhatsApp card
│   ├── shop/                            # Shop inbox, stock toggle table, internal notes panel
│   ├── admin/                           # Approval queue, component spec editor, audit table
│   └── three/                           # P2 lazy-loaded 3D rig canvas (unused in P0)
└── lib/
    ├── domain/                          # Shared pure TS: compatibility.ts, psu.ts, whatsapp.ts, dtos.ts
    ├── supabase/                        # client.ts, server.ts, middleware.ts, admin.ts (service role)
    └── validators/                      # Zod schemas for requests and strict Customer DTO outputs
```

---

## 3. Mobile-First Frontend Architecture (`95%` Mobile Focus)

Learning directly from NukePC's Phase 01 responsive defects (`DEF-01`..`DEF-10`):

1. **Zero Navigation Dead Zones (`320px`–`1920px`):**
   - **Mobile (`< 640px`):** Sticky compact top header (`56px`: Brand logo + Active Shop selector pill + Account/Menu trigger `>= 44×44px`) + Fixed bottom navigation dock (`Shops`, `Builder`, `My Builds`, `Enquiries` — all `>= 44×48px` with `env(safe-area-inset-bottom)` padding).
   - **Tablet (`640px–1023px`):** Explicit `>= 44×44px` slide-out navigation drawer + top bar links (eliminating NukePC's `640–1099px` dead zone).
   - **Desktop (`>= 1024px`):** Full top navigation bar + Shop/Admin persistent collapsible sidebars.
2. **No Floating FAB Collisions (`DEF-03`):**
   - Never float Phone + WhatsApp circles on top of product cards or primary builder actions. WhatsApp Click-to-Chat lives cleanly inside the Enquiry Confirmation screen, Enquiry History cards, and Shop Profile header.
3. **Bottom-Sheet Mobile PC Builder UX:**
   - Core builder renders a vertical slot checklist (`Processor`, `Motherboard`, `RAM`, `GPU`, `SSD`, `PSU`, `Cabinet`, `Cooler`, plus collapsible `Storage/Fans/Peripherals`).
   - Selecting/swapping any slot opens a full-height mobile **Drawer/Bottom Sheet** (`shadcn/ui` Drawer/Sheet) with instant search, `Compatible Only` switch (ON by default), `Available at <Shop>` filter, and spec-only component cards (**zero price tags**).
   - **Sticky Builder Summary Bar:** Compact sticky bar above the bottom dock showing `Slots: 5/8`, `Status: Compatible` (tappable to open issue details), `Est. PSU: 650W`, and `Save / Enquire` CTA.
4. **WCAG 2.1 AA & CWV Discipline:**
   - Primary CTA colors verified `>= 4.5:1` contrast (e.g., `#0B0B0B` ink on bright accent `#FF5123` = `6.1:1`, or darkened accent `#C93810` with white text).
   - Max `3` self-hosted WOFF2 fonts via `next/font/google` (`Plus Jakarta Sans` / `Inter` + `Space Grotesk`).
   - All images via `next/image` with fixed aspect-ratio wrappers (`CLS <= 0.05`).
