# Phase 02 – Security, Commercial Privacy & Non-Functional Requirements

**Audit Date:** 2026-12-11  
**Scope:** Mandatory Commercial Price-Hiding Rules (`TASK 6`), Security Architecture, and Non-Functional Requirements (`TASK 8`).

---

## 1. Mandatory Commercial Privacy Enforcement (`SEC-01` — Priority P0)

**Rule:** Customers **must NEVER see** component prices, purchase prices, shop inventory costs, profit margins, internal quotations, or build totals. **CSS hiding or `if (role !== 'CUSTOMER')` frontend checks alone are explicitly forbidden.**

### Seven-Layer Enforcement Architecture

| Layer | Mandatory Technical Control | Acceptance Verification |
| :--- | :--- | :--- |
| **1. Database Schema & RLS** | Master `components`, `saved_builds`, `saved_build_items`, `enquiries`, and `enquiry_items` **contain zero price/cost/margin columns**. Any private shop pricing (`privatePurchaseCost`, `privateSellingPrice`, `internalQuoteAmount`) lives in isolated shop tables/columns protected by PostgreSQL Row-Level Security (`shopId = current_shop_id()`). | Schema migration review + RLS tests verifying `CUSTOMER` DB role/queries cannot select private cost columns. |
| **2. Dedicated DTOs & API Serialization** | Every Customer and Public endpoint returns explicit whitelist DTOs (`PublicShopDTO`, `CustomerComponentDTO`, `CustomerBuildDTO`, `CustomerEnquiryDTO`) parsed through strict Zod `.strip()` / explicit `SELECT` column projections. | Automated API test suite asserts response JSON contains zero forbidden keys (`price`, `cost`, `mrp`, `margin`, `quote`, `totalAmount`, `budget`). |
| **3. Public & Unauthenticated Endpoints** | `/api/shops`, `/api/components`, SSR page props (`window.__NEXT_DATA__` / RSC flight payloads), and `sitemap` metadata never serialize any pricing metadata. | Playwright / HTTP inspection of raw HTML & RSC payloads confirms zero currency symbols (`₹`, `$`) or price numbers in public responses. |
| **4. Search & Filter Engines** | Search indexes (`searchTokens`) exclude monetary values; filter & sort parameters forbid `minPrice`, `maxPrice`, `budget`, `sort=price_asc`, `sort=price_desc`. | Passing `?sort=price_asc` or `?maxPrice=50000` is rejected (`400`) or ignored safely without affecting results. |
| **5. Saved Builds & Share Links** | `saved_builds`, `#b=` share URLs, and exported build summaries store/render component IDs, quantities, compatibility status, and wattage only. | Shareable build links & saved build JSON contain zero monetary values. |
| **6. Enquiry & WhatsApp Payloads** | Enquiry snapshots (`enquiry_items`) and `wa.me` Click-to-Chat text contain zero prices or budget ranges. Shop Owner internal quotes (`internalNotes`) live in a separate table never joined on Customer routes. | Customer `GET /api/enquiries/:id` returns build specs & customer-safe status only; internal notes/costs return `undefined` / omitted. |
| **7. Customer-Accessible Logs & Errors** | Client error telemetry, validation messages, and customer activity views strip all cost/margin metadata and stack-trace DB dumps. | Error responses return sanitized `{ error: { code, message, requestId } }` only. |

---

## 2. Authentication, Authorization & Application Security (`SEC-02`..`SEC-05`)

- **Session Security (`SEC-02`, P0):**
  - Short-lived access JWT + `HttpOnly; Secure; SameSite=Lax` refresh cookie with rotation and token-family reuse revocation (explicitly eliminating NukePC's `localStorage.id_token` XSS vulnerability).
  - Password hashing via `Argon2id` or `bcrypt` (cost >= 12).
  - CSRF protection (`SameSite` cookies + Origin/Referer verification or CSRF token on state-changing mutations).
- **Strict 3-Role RBAC & Multi-Tenant Isolation (`SEC-03`, P0):**
  - Every protected endpoint enforces role (`CUSTOMER`, `SHOP_OWNER`, `SUPER_ADMIN`) **and** resource ownership (`savedBuild.userId === user.id`, `enquiry.shopId === shop.shopId`, `enquiry.customerId === user.id`).
  - Shop Owner endpoints verify `shop.approvalStatus === 'APPROVED'` on every request (suspending a shop blocks access immediately).
- **Abuse, Rate Limiting & Upload Security (`SEC-04`, P0/P1):**
  - Rate-limit login (`5` attempts / 15m), OTP requests (`3` / 10m), and enquiry submissions (`cooldown` per `UD-05`), returning `429` with `retryAfterSeconds`.
  - File uploads (shop verification docs, component images) use presigned URLs or server validation enforcing strict MIME magic-byte checks (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`) and max file size (`<= 5 MB` images / `<= 10 MB` docs).
  - HTTP security headers on all routes: `Content-Security-Policy` (`frame-ancestors 'none'`), `X-Frame-Options: DENY`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.
- **Data Privacy & Compliance (`SEC-05`, P0):**
  - Collect minimal PII; mask PII in server logs and analytics; enforce HTTPS everywhere; support account data deletion/anonymization requests without corrupting historical shop audit records (anonymize PII on deletion if required by retention policy).

---

## 3. Non-Functional Requirements Matrix (`NFR-01`..`NFR-10`)

| ID | Area | Measurable Target & Design Requirement |
| :--- | :--- | :--- |
| **NFR-01** | **Mobile-First Performance** | `360px–430px` primary viewport: `LCP <= 2.5s`, `INP <= 200ms`, `CLS <= 0.05`, `TBT <= 200ms` (lab 4× CPU), `0px` horizontal overflow, `<= 3` WOFF2 font preloads, responsive sized images (`next/image`). |
| **NFR-02** | **Accessibility (WCAG 2.1 AA)** | Contrast `>= 4.5:1` (text) / `>= 3:1` (UI graphics); all interactive targets `>= 44×44px`; skip-to-content link; semantic `<header>`, `<nav>`, `<main>`, `<footer>`; single `<h1>` per page; visible `:focus-visible` rings; `<label>` on all inputs; `prefers-reduced-motion` honored. |
| **NFR-03** | **Browser Compatibility** | Full functional parity on Chrome Android (last 2 versions), Safari iOS `16+`, Desktop Chrome, Edge, Firefox, macOS Safari; safe-area bottom dock padding `env(safe-area-inset-bottom)`. |
| **NFR-04** | **API Performance** | `p95 < 250ms` for shop list, component search/filter, and compatibility validation; `p95 < 500ms` for enquiry submission transaction; pagination capped (`<= 50` items/page). |
| **NFR-05** | **Database Integrity** | Normalized PostgreSQL schema with FKs, `CHECK` constraints (`wattage > 0`, `quantity >= 1`), unique constraints (`email`, `shop.slug`, `enquiryNo`, `(shopId, componentId)`), and ACID `$transaction` wrapping build save + enquiry + immutable snapshot + audit log. |
| **NFR-06** | **Reliability & Availability** | Target `>= 99.5%` uptime; automated health check (`/api/health`); graceful offline/retry UI states on mobile connections; zero silent failures on enquiry submit. |
| **NFR-07** | **Scalability** | Stateless web/API tier; indexed DB queries (`(shopId, availabilityStatus)`, `(categoryId, isActive)`, `(shopId, status, createdAt DESC)`); cursor/offset pagination; CDN caching for component images. |
| **NFR-08** | **Maintainability** | Strict TypeScript (`strict: true`), Zod shared client/server validation, modular domain services (`compatibility`, `psu`, `enquiry`, `rbac`), `>= 80%` unit test coverage on compatibility/PSU/privacy-DTO modules. |
| **NFR-09** | **Error Handling** | Consistent error envelope `{ error: { code, message, details?, requestId } }`; no raw SQL/stack traces in responses; friendly empty, loading, and retry states across mobile sheets. |
| **NFR-10** | **Observability & Auditability** | Structured request IDs (`x-request-id`), server error tracking (e.g., Sentry), immutable `audit_logs` for admin & security events. |
