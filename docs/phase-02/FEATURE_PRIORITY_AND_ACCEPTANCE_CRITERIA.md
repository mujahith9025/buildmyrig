# Phase 02 – Feature Priority Matrix, Acceptance Criteria & Unresolved Decisions

**Audit Date:** 2026-12-11  
**Priority Scale:**  
- **P0:** Essential for MVP launch  
- **P1:** Important for full operational launch / post-core milestone  
- **P2:** Advanced enhancement  
- **P3:** Future roadmap

---

## 1. Master Feature Priority & Dependency Matrix

| Priority | Feature ID(s) | Feature Name | Role(s) | Direct Dependencies | Primary Acceptance Gate |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **P0** | `SEC-01`, `SEC-02`, `SEC-03` | Commercial Price-Hiding DTOs, `HttpOnly` Auth & 3-Role RBAC | All | Database schema | Zero price keys in customer API/SSR payloads; `403` on cross-role/cross-shop access. |
| **P0** | `CUST-01`, `CUST-02`, `CUST-03` | Customer Registration, Login & Profile Autofill | Customer | Auth/RBAC | Customer registers, logs in via `HttpOnly` cookie, and profile autofills enquiry forms. |
| **P0** | `SHOP-01`, `SHOP-02`, `ADM-03`, `ADM-04` | Shop Registration/Onboarding, Admin Approval & Suspension | Shop Owner, Super Admin | Auth/RBAC | Pending/suspended shops blocked from customer discovery and shop dashboard mutations. |
| **P0** | `SHOP-03` | Shop Profile, Business Contact & E.164 WhatsApp Setup | Shop Owner | `SHOP-02` | Validated WhatsApp number saved and used in customer enquiry links. |
| **P0** | `ADM-06`, `ADM-07`, `ADM-05` | 18-Category Seed, Master Component Catalogue & User Mgmt | Super Admin | Auth/RBAC | All 18 categories & compatibility specs editable; archived parts preserve old snapshots. |
| **P0** | `SHOP-04` | Shop-Specific Component Availability Management | Shop Owner | `SHOP-02`, `ADM-07` | Toggling stock (`IN_STOCK`/`ON_ORDER`/`OUT_OF_STOCK`) updates customer builder immediately. |
| **P0** | `CUST-04`, `CUST-05`, `CUST-06`, `CUST-07` | Mobile Shop Discovery, Selection, Search & Spec Filtering | Customer | `ADM-03`, `SHOP-04`, `SEC-01` | Approved shops discoverable; switching shops flags unavailable parts; zero prices rendered. |
| **P0** | `CUST-09`, `CUST-10`, `COMPAT-01`, `PSU-01` | Mobile Slot Builder, Replace/Remove, Compatibility & PSU Engine | Customer | `CUST-05`, `ADM-07` | Socket/DDR/clearance/PSU checks update live (`<100ms`); blocking errors prevent invalid submit. |
| **P0** | `CUST-11`, `CUST-12` | Save, Name, Edit, Duplicate & Delete Builds | Customer | `CUST-02`, `CUST-09` | Saved builds editable without altering historical submitted enquiry snapshots. |
| **P0** | `ENQ-01`..`03`, `CUST-13`..`15`, `SHOP-07`..`09` | 10-Step Enquiry Pipeline, Immutable Snapshot, WhatsApp Click-to-Chat, Customer History & Shop Inbox/Status | Customer, Shop Owner | `CUST-03`, `CUST-10`, `SHOP-03` | Atomic enquiry + `ENQ-...` ID + immutable snapshot + price-free `wa.me` link (`whatsappOpenedAt` logged accurately without claiming delivery). |
| **P0** | `ADM-01`, `ADM-12` (Audit) | Super Admin Overview Dashboard & Immutable Audit Logs | Super Admin | `ADM-03`, `ADM-04`, `ADM-05` | All approvals, suspensions, role changes, and catalogue changes logged immutably. |
| **P1** | `CUST-08` | Detailed Component Spec Modal / Page | Customer | `CUST-06` | Full hardware specs & compatibility shown cleanly on mobile with zero prices. |
| **P1** | `SHOP-10`, `SHOP-11` | Shop Internal Notes, Follow-Up Reminders & Shop-Scoped Customer History | Shop Owner | `SHOP-07` | Notes/follow-ups visible only to owning shop; never returned on customer endpoints. |
| **P1** | `SHOP-12` | Shop Owner Analytics & Business Reports (+ CSV) | Shop Owner | `SHOP-07`, `SHOP-09` | Accurate shop-scoped conversion, demand, and stock-out metrics. |
| **P1** | `SHOP-05` | Shop-Private Cost & Margin Fields *(Pending `UD-04`)* | Shop Owner | `SHOP-04`, `SEC-01` | Private cost/margin visible exclusively to owning Shop Owner. |
| **P1** | `ADM-02`, `ADM-09`, `ADM-10`, `ADM-11`, `ADM-12` (Settings) | Shop Invites, Global Enquiry Monitoring, Platform Analytics, RBAC Matrix & Settings UI | Super Admin | `ADM-01`, `ENQ-01` | Platform KPIs, SLA alerts, CSV exports, and dynamic platform config functional. |
| **P1** | `NFR-01`..`04` | Legal Pages, WCAG 2.1 AA Audit & Mobile CWV Gates | All | Core UI | `0` empty legal pages, `>=4.5:1` contrast, `>=44px` tap targets, tablet nav fixed, CWV passing. |
| **P2** | `SHOP-06`, `ADM-08` | Shop Owner New Component Requests & Admin Approval Queue *(Pending `UD-02`)* | Shop Owner, Super Admin | `ADM-07` | Shops submit missing SKUs; Admin deduplicates and publishes to master catalogue. |
| **P2** | `UI-3D` / Presets | Curated Workload Starter Templates & Optional Mobile-Safe 3D Rig Preview | Customer | `CUST-09` | Starter rigs load into builder without prices; optional 3D preview uses Meshopt + baked AO. |
| **P2** | `CUST-16` / `SHOP-13` | Verified Shop Ratings & Reviews + Multi-Shop Build Comparison | Customer, Shop Owner | `CUST-15`, `SHOP-09` | Customers rate shops after enquiry interaction; compare availability across approved shops. |
| **P3** | `ENQ-04` | Automated WhatsApp Business Cloud API Templates & Delivery Webhooks | All | Meta Business API | Official Meta webhook statuses (`sent`, `delivered`, `read`) with opt-in alerts. |
| **P3** | `PWA-01` | Installable PWA Offline Saved-Build Viewing & Push Notifications | Customer, Shop Owner | Core App | Service worker caches saved builds; Web Push alerts Shop Owners of new enquiries. |

---

## 2. Unresolved Decisions Register (Do Not Assume — Confirm Before Phase 03)

| Decision ID | Topic | Options / Open Questions | Recommended Default (Awaiting Confirmation) |
| :---: | :--- | :--- | :--- |
| **`UD-01`** | **Guest Browsing & Builder Access** | (A) Allow anonymous visitors to discover shops, browse components, and configure a draft PC, requiring login only to Save or Submit Enquiry; OR (B) Require login before entering the Builder. | **Option A** (matches mobile conversion best practices while preserving `localStorage` draft across login). |
| **`UD-02`** | **Shop Owner Component Submissions** | (A) Only Super Admins add components to the master catalogue; OR (B) Approved Shop Owners can propose missing components (`PENDING_APPROVAL`) for Super Admin review (`SHOP-06`/`ADM-08`). | **Option A for P0 launch**, adding **Option B in P2** to avoid duplicate messy SKUs at launch. |
| **`UD-03`** | **Shop Registration Model** | (A) Self-registration + Super Admin approval; (B) Invite-only links from Super Admin; (C) Both. | **Option C (Self-registration + Invite support, always gated by Admin approval)** for maximum growth control. |
| **`UD-04`** | **Shop-Private Cost & Margin Fields** | Should Shop Owners store private purchase cost & target margin in their dashboard (`SHOP-05`) for private margin reports, or keep all rupee/dollar amounts completely out of the database? | Confirm whether `SHOP-05` private vendor columns are wanted in Phase 03 DB schema (strictly isolated via RLS & never exposed to customers). |
| **`UD-05`** | **Enquiry Anti-Spam & Multi-Shop Limits** | Can a customer send the same build to multiple shops (e.g., compare quotes offline from 3 shops), and what cooldown prevents spam (e.g., 1 enquiry per `(customer, shop, build)` per 24h, max `N` active enquiries/day)? | Allow sending to multiple distinct shops, with a `24h` cooldown per `(customer, shop, buildHash)` and daily cap (e.g., `5` enquiries/day). |
| **`UD-06`** | **Customer Verification Method** | Does customer signup / enquiry require (A) Email OTP verification only, (B) SMS Phone OTP verification, or (C) Email verification + optional/required phone verification? | Clarify SMS OTP budget/provider vs Email-verified + E.164 phone validation for MVP. |
| **`UD-07`** | **Technology & Database Stack** | Confirm **Next.js (App Router, TypeScript, Tailwind CSS + shadcn/ui)** + **PostgreSQL + Prisma ORM** (hosted on **Supabase** or managed Postgres + **Vercel**) as recommended in Phase 00/01. | Next.js App Router + TypeScript + PostgreSQL/Prisma (or Supabase) + Vitest + Playwright. |
| **`UD-08`** | **Operating System & Accessory Mandatory Status** | Confirm whether `CPU`, `Motherboard`, `RAM`, `Primary SSD`, `PSU`, `Cabinet`, `CPU Cooler` (unless stock cooler included), and `GPU` (unless iGPU present) are required to submit an enquiry, or if customers can submit partial upgrade builds (e.g., CPU + Mobo + RAM only). | Support **"Full PC Build" (all core slots required)** plus an optional **"Partial / Upgrade Build" mode** if desired. |
