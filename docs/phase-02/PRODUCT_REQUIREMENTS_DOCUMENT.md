# Phase 02 – BuildMyRig Product Requirements Document (PRD)

**Document Version:** 1.0 (Phase 02 Specification)  
**Date:** 2026-12-11  
**Project:** BuildMyRig — Mobile-First Multi-Vendor Custom PC Builder Platform  
**Status:** Specification Only (Awaiting Approval Before Phase 03)

---

## 1. Product Vision & Strategic Context

BuildMyRig is a **mobile-first (~95% mobile user base), multi-vendor custom PC configuration and enquiry platform** that connects PC buyers with vetted, admin-approved computer retail shops.

Unlike NukePC (`nukepc.in`) — which operates as a single-vendor e-commerce storefront with public pricing, disconnected configurator/PSU tools, and desktop-biased navigation gaps — BuildMyRig provides:
1. **Three Strictly Separated Role Experiences:**
   - **Customer Application (Mobile-First Storefront & Builder):** Discover approved shops, select a shop, browse components available at that shop, configure a custom PC with real-time hardware compatibility and PSU wattage checks, save/edit builds, submit enquiries with profile autofill, contact the selected shop via WhatsApp Click-to-Chat, and track previous enquiries.
   - **Shop Owner Dashboard (Vendor Portal):** Manage shop profile & WhatsApp contact, toggle shop-specific component availability (and private internal inventory/cost data visible *only* to that shop), receive customer enquiries with full hardware build snapshots, manage enquiry statuses/notes/follow-ups, contact customers, and review shop business reports.
   - **Super Admin Console (Platform Governance):** Invite/approve/reject/suspend shops, manage users and RBAC permissions, curate component categories and the central master catalogue (including component approvals), monitor enquiries across shops, inspect audit logs, view platform analytics, and configure global platform settings.
2. **Mandatory Commercial Privacy Rule:** Customers **must never see** component prices, purchase prices, shop inventory costs, profit margins, internal quotations, or build totals at any layer (UI, API responses, DB queries, search results, saved builds, public endpoints, WhatsApp payloads, or customer logs). BuildMyRig acts as a **technical configuration & qualified-lead routing platform**, leaving commercial pricing and negotiation to direct Shop Owner ↔ Customer communication (e.g., via WhatsApp/phone).

---

## 2. Role Capability Matrix

| Capability Area | Customer (`CUSTOMER`) | Shop Owner (`SHOP_OWNER`) | Super Admin (`SUPER_ADMIN`) |
| :--- | :--- | :--- | :--- |
| **Account & Access** | Register, login, manage profile (autofill) | Register/accept invite, wait for Admin approval, manage shop profile | Manage all users, roles, permissions, shop approvals & suspensions |
| **Shop Discovery & Selection** | Browse/filter approved active shops, pick active shop | Manage own shop listing, hours, city, WhatsApp number | Approve, reject, feature, suspend, or audit shops |
| **Catalogue & Availability** | Browse/search/filter shop-available canonical specs (zero prices) | Toggle stock status & private internal costs for own shop; request new SKUs | Manage 18 component categories, master specs, and SKU approvals |
| **PC Builder & Compatibility** | Slot-based builder, swap/remove parts, live compatibility & PSU wattage | View compatibility & wattage snapshot on incoming enquiries | Configure/maintain hardware compatibility rules & wattage parameters |
| **Saved Builds & Enquiries** | Save/edit/clone builds, submit enquiry (autofill), open WhatsApp, track history | Receive shop-scoped inbox, update status, internal notes, follow-ups | Monitor all enquiries platform-wide, SLA/audit monitoring |
| **Pricing & Commercial Data** | **STRICTLY HIDDEN (Zero access)** | Private shop inventory cost/margin & private internal quote notes (shop-only) | Platform-level oversight (if permitted); never leaked to customers |
| **Analytics & Reports** | Personal build count & enquiry history | Shop enquiry volume, conversion, top requested parts, private margin reports | Platform KPIs, shop performance, category demand, audit logs, exports |

---

## 3. Core End-to-End Platform Flows

1. **Shop Onboarding Flow:** Shop Owner registers or accepts Admin invite → submits shop details, location, business contact, WhatsApp number, and verification docs (`PENDING_APPROVAL`) → Super Admin reviews and approves (`APPROVED`) → Shop becomes discoverable to Customers and Shop Owner unlocks Dashboard.
2. **Customer Configuration & Enquiry Flow:** Customer registers/logs in (or browses approved shops) → selects an approved Shop → enters Mobile-First Custom PC Builder → picks parts across required/optional categories filtered to the selected shop's available catalogue → views live Compatibility & PSU Wattage telemetry → saves build (editable anytime) → clicks **Submit Enquiry** (profile autofills name, email, phone, city/address) → system validates customer, shop, and build, generates unique `ENQ-...` ID + immutable component snapshot, routes enquiry to Shop Owner Dashboard, and builds a pre-filled `https://wa.me/<shop_whatsapp>?text=...` URL so the Customer can manually open WhatsApp and send the message.
3. **Shop Fulfillment & Follow-Up Flow:** Shop Owner sees new enquiry in Shop Inbox → reviews customer contact + immutable part snapshot + compatibility/PSU notes → contacts customer via WhatsApp/phone → logs internal notes, follow-up date, and updates status (`NEW` → `CONTACTED` → `QUOTED_OFFLINE` → `CONFIRMED` / `CLOSED`).

---

## 4. Non-Functional Requirements Summary

| Category | Target Requirement |
| :--- | :--- |
| **Mobile-First Performance** | Designed for 95% mobile traffic (`360px–430px` primary): `LCP <= 2.5s`, `INP <= 200ms`, `CLS <= 0.05`, `0px` horizontal overflow, `<= 3` WOFF2 font preloads, lazy-loaded non-critical media. |
| **Accessibility** | WCAG 2.1 AA across all roles (`>= 4.5:1` text contrast, `>= 44×44px` tap targets, skip-to-content link, semantic landmarks, `<label>` on every input, `prefers-reduced-motion` support). |
| **Security & Tenant Isolation** | `HttpOnly; Secure; SameSite=Lax` refresh cookies + short-lived access tokens (no `localStorage` JWTs); strict RBAC + DB Row-Level Security / `shop_id` scoping; Zod validation; CSRF/XSS/IDOR protections; rate-limited auth & enquiries. |
| **Commercial Privacy** | Zero price/cost/margin fields in customer DB queries, DTOs, API responses, search indexes, logs, or WhatsApp URLs—enforced at backend & DB layers, never CSS-only. |
| **Reliability & Data Integrity** | PostgreSQL ACID transactions on enquiry creation (`build` + immutable `enquiry_items` snapshot + audit log); graceful error states; structured `{ error: { code, message, requestId } }` responses. |
| **Scalability & Maintainability** | Indexed catalog/shop availability queries (`p95 API < 250ms` for catalog/compatibility checks); modular TypeScript domain services (Compatibility, PSU, Enquiry, RBAC); comprehensive automated unit/E2E/leakage tests. |
| **Browser Compatibility** | Latest Chrome Android, Safari iOS (`16+`), Desktop Chrome, Edge, Firefox, Safari; safe-area inset handling (`env(safe-area-inset-bottom)`). |

---

## 5. Companion Phase 02 Specification Documents

- [CUSTOMER_FEATURE_SPECIFICATION.md](file:///d:/My%20Project/BuildMyRig/docs/phase-02/CUSTOMER_FEATURE_SPECIFICATION.md) — Detailed requirements (`CUST-01`..`CUST-16`)
- [SHOP_OWNER_FEATURE_SPECIFICATION.md](file:///d:/My%20Project/BuildMyRig/docs/phase-02/SHOP_OWNER_FEATURE_SPECIFICATION.md) — Detailed requirements (`SHOP-01`..`SHOP-12`)
- [SUPER_ADMIN_FEATURE_SPECIFICATION.md](file:///d:/My%20Project/BuildMyRig/docs/phase-02/SUPER_ADMIN_FEATURE_SPECIFICATION.md) — Detailed requirements (`ADM-01`..`ADM-12`)
- [COMPONENT_CATALOGUE_REQUIREMENTS.md](file:///d:/My%20Project/BuildMyRig/docs/phase-02/COMPONENT_CATALOGUE_REQUIREMENTS.md) — All 18 categories, compatibility attributes & PSU math
- [ENQUIRY_AND_WHATSAPP_REQUIREMENTS.md](file:///d:/My%20Project/BuildMyRig/docs/phase-02/ENQUIRY_AND_WHATSAPP_REQUIREMENTS.md) — 10-step enquiry pipeline, snapshot schema & WhatsApp Click-to-Chat rules
- [SECURITY_AND_PRIVACY_REQUIREMENTS.md](file:///d:/My%20Project/BuildMyRig/docs/phase-02/SECURITY_AND_PRIVACY_REQUIREMENTS.md) — Commercial privacy enforcement, NFRs, RBAC & audit logging
- [FEATURE_PRIORITY_AND_ACCEPTANCE_CRITERIA.md](file:///d:/My%20Project/BuildMyRig/docs/phase-02/FEATURE_PRIORITY_AND_ACCEPTANCE_CRITERIA.md) — `P0`–`P3` roadmap, dependencies, acceptance matrix & Unresolved Decisions Register

---

## 6. Unresolved Decisions Summary (Requires Product Owner Input Before Phase 03)

1. **Guest Browsing vs. Auth-First:** Can unauthenticated visitors browse shops, components, and configure a draft PC before signing in at Save/Enquiry, or is login required earlier?
2. **Shop Owner Custom SKU Submissions:** Can approved Shop Owners propose new components (`PENDING_APPROVAL`) to Super Admin (`ADM-07`), or can only Super Admins create master components?
3. **Shop Invitation vs. Open Registration:** Should Shop Owner onboarding allow public self-registration + Admin approval, invite-only links, or both?
4. **Shop-Private Internal Cost/Quote Tracking:** Should Shop Owners optionally store private internal purchase prices/margins/offline quote notes in their private dashboard (strictly hidden from customers), or keep all pricing completely off-platform?
5. **Enquiry Rate Limits & Multi-Shop Submission:** Can a customer submit the same saved build to multiple shops sequentially, and what duplicate/spam cooldown should apply per shop/customer?
6. **Customer Verification Level:** Does customer registration/enquiry require Email OTP, Phone OTP (SMS), or both?
7. **Target Tech Stack & Hosting Confirmation:** Confirm Next.js App Router + PostgreSQL/Prisma (or Supabase) + Vercel/AWS deployment as proposed in Phase 00/01.
