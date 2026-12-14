# 07 — Protected Architecture & Business Rules Baseline

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 1 — Architectural & Domain Governance Contract

---

## 1. Core Doctrine: Visual Transformation Must Never Mutate Business Domain Integrity

NukePC (`https://nukepc.in/`) is a **single-vendor direct e-commerce PC retailer** showing public ₹ prices, partial advance payments, and 24-hour OTP sales lead queues.  
**Build My Rig** is a **multi-vendor custom PC configuration & enquiry marketplace** connecting customers with **approved local computer shops** with strict **commercial price privacy**.

Therefore, every NukePC visual, typographic, motion, and 3D UX upgrade MUST treat Build My Rig's backend business rules as **immutable invariants**.

---

## 2. Immutable Multi-Vendor Domain Rules

| Domain Invariant | Verified Implementation in BuildMyRig | Absolute Reconstruction Rule |
| :--- | :--- | :--- |
| **Three-Role Architecture** | `AppRole` in [roles.ts](file:///d:/My%20Project/BuildMyRig/src/lib/auth/roles.ts): `"CUSTOMER" \| "SHOP_OWNER" \| "SUPER_ADMIN"`, enforced server-side in [guards.ts](file:///d:/My%20Project/BuildMyRig/src/lib/auth/guards.ts) via `profiles`, `shops`, `shop_members` | Never simplify auth into single-vendor guest carts or collapse `/shop/*` & `/admin/*` route guards. |
| **Strict Tenant Isolation (`Shop A` != `Shop B`)** | Multi-shop membership lookup (`eq("owner_user_id", user.id)` / `shop_members`) + PostgreSQL RLS (`0001`–`0021`) across shop inventory, enquiries, customers, internal notes, commercials, and reports | Never query shop-private tables without authenticated shop membership context; preserve 100% RLS coverage across `28/28` tables. |
| **Zero Customer-Facing Prices or Commercial Leakage** | `FORBIDDEN_COMMERCIAL_KEYS` (`19` blocked keys: `price`, `unit_price`, `cost_price`, `purchase_price`, `selling_price`, `mrp`, `profit_margin`, `margin`, `quotation`, `quote_amount`, `total_price`, `build_total`, `subtotal`, `tax_amount`, etc.) enforced by `assertCustomerPricePrivacy()` in [price-guard.ts](file:///d:/My%20Project/BuildMyRig/src/lib/validation/price-guard.ts) | **CRITICAL:** Unlike NukePC (`Save ₹52,269`, `Priority - Rs.299`, `₹58,990` badges), BuildMyRig customer UI must **NEVER** display prices, MRP comparisons, discounts, consultation fees, EMI/kWh rupee bills, or total amounts. Replace visual price badges with **Compatibility Status**, **Shop Availability**, **Power Headroom (`W`)**, and **Spec Highlights**. |
| **Shop-First Configuration Context** | Customer selects an `APPROVED` public shop (`shop_id` / `/shops/[slug]`) -> configures PC from master catalogue + that shop's real stock/availability | Maintain shop selection pills, active shop banners, and availability badges inside `/builder`, `/components`, `/summary`, and `/visualizer`. |
| **Rule-Based Compatibility Engine & PSU Calculator** | `evaluateBuilderConfiguration()` in [compatibility.ts](file:///d:/My%20Project/BuildMyRig/src/lib/builder/compatibility.ts) & `src/lib/compatibility/*` (`COMPATIBLE`, `INCOMPATIBLE`, `NEEDS_REVIEW`) | Keep real database-backed slot/socket/wattage checks; do not replace real compatibility feedback with decorative "All Compatible" banners. |
| **Honest WhatsApp Click-to-Chat Workflow** | `validateAndNormalizeShopWhatsApp()` in [message-builder.ts](file:///d:/My%20Project/BuildMyRig/src/lib/whatsapp/message-builder.ts) + `/api/v1/enquiries/*` | Generate Click-to-Chat links only when shop WhatsApp is valid; **never** fabricate missing phone numbers or falsely auto-mark enquiries `CONTACTED`/`READ` upon link click. |
| **Admin Approval Gate & No Public Admin Signup** | `SUPER_ADMIN` provisioned strictly server-side (`faisulmujahith2005@gmail.com`); shop owners blocked from operational `/shop` dashboard until `approval_status === 'APPROVED'` | Preserve all `/admin/*` approval states, rejection reasons, suspension toggles, and audit logs. |

---

## 3. Security, Privacy & Routing Boundaries (Verified in Code)

- **HTTP Security Headers ([next.config.ts](file:///d:/My%20Project/BuildMyRig/next.config.ts)):**
  - `Content-Security-Policy` (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `img-src 'self' data: blob: https://*.supabase.co`)
  - `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`
  - `X-Robots-Tag: noindex, nofollow, noarchive` on private customer/portal routes (`/admin`, `/shop`, `/my-builds`, `/my-enquiries`, `/account`, `/notifications`)
- **CSRF & Rate Limiting:** Origin/`Sec-Fetch-Site`/Referer enforcement ([csrf.ts](file:///d:/My%20Project/BuildMyRig/src/lib/security/csrf.ts)) and request throttling ([rate-limit.ts](file:///d:/My%20Project/BuildMyRig/src/lib/security/rate-limit.ts)) on mutating endpoints.
- **Session Refresh Proxy:** [proxy.ts](file:///d:/My%20Project/BuildMyRig/src/proxy.ts) runs Next.js 16 SSR cookie refresh (`updateSession`) cleanly while skipping static assets.

---

## 4. Clean-Room Intellectual Property & NukePC Divergence Matrix

| Feature Area | NukePC Original | BuildMyRig Adaptation Strategy |
| :--- | :--- | :--- |
| **Brand Name & Mark** | `NUKEPC`, A2D Nanda founder story | Original **BuildMyRig** precision hardware monogram, studio PC renders (Nano Banana / `image-generator` or original procedural 3D), original copy tailored to multi-shop local building. |
| **Custom Fonts** | Proprietary `Fractul` / Adobe Typekit (`use.typekit.net`) + `Neue Haas` `.ttf` | Use clean open-source / Google Fonts via `next/font/google` (e.g., `Syne` / `Chakra Petch` / `Space Grotesk` + `Plus Jakarta Sans` / `Inter` + `JetBrains Mono`) so zero third-party font hosts violate CSP or licensing. |
| **Hero Primary CTAs** | `Build Now` + `Priority - Rs.299 ⚡` | **`Start Your Build ↗`** + **`Find Approved Shops`** (zero consultation fees / zero ₹ text). |
| **Use-Case Cards** | Links to `/enquiry?purpose=...` budget quiz | Deep-links into **Shop-Scoped Builder / Guide** (`/builder?purpose=...` or `/shops?purpose=...`), launching BuildMyRig's real hardware picker immediately. |
| **3D Showcase (`/` Section)** | Interactive dark obsidian viewport + click-to-load GLB + `1–5` clickable hardware callouts | Integrate BuildMyRig's real `Pc3DVisualizer` (upgraded shaders/lighting/materials + click-to-load performant viewport trigger + hardware hotspot callouts) seamlessly onto `/` AND `/visualizer`. |
| **PSU / Compatibility** | Estimates load + Indian ₹ electric bill + prebuilt promo | Uses BuildMyRig's real Open-Spec compatibility engine + headroom (`W` recommended vs estimated load) + safe shop recommendation upgrades (zero ₹ prices). |
