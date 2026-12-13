# Phase 03 – External Integration, WhatsApp & Media Storage Architecture

**Date:** 2026-12-11  
**Scope:** WhatsApp Click-to-Chat architecture (`Task 6`), Image & File Storage architecture (`Task 7`), and Auth/Monitoring integrations.

---

## 1. WhatsApp Click-to-Chat Architecture (`Task 6`)

```mermaid
sequenceDiagram
    actor C as Customer (Mobile Browser)
    participant API as BuildMyRig API (/api/v1/enquiries)
    participant DB as PostgreSQL (Supabase)
    participant WA as WhatsApp App / Web (wa.me)
    participant SD as Shop Owner Dashboard

    C->>API: Submit Enquiry (shopId, buildItems, profile)
    API->>DB: rpc.submit_enquiry() -> ENQ ID + Immutable Snapshot
    DB-->>API: Enquiry Created + Shop E.164 WhatsApp Number
    API-->>C: Return enquiryNo + sanitized wa.me URL (Zero Prices)
    Note over SD: Enquiry immediately visible in Shop Inbox (status=NEW)
    C->>API: Tap "Open WhatsApp" -> POST /enquiries/:id/whatsapp-open
    API->>DB: Record whatsapp_opened_at (Click Event Only)
    C->>WA: Open https://wa.me/91XXXXXXXXXX?text=...
    Note over C,WA: Customer manually reviews & taps Send in WhatsApp
```

### Key Architectural Rules for WhatsApp
1. **Shop-Verified Number Formatting:** Every `shops.whatsapp_number` is validated server-side as E.164 (`^\+[1-9]\d{7,14}$`). The `wa.me` generator strips `+` and non-digits (`https://wa.me/<digits>?text=<encoded>`), failing gracefully if a shop somehow lacks a valid number.
2. **Deterministic Price-Free Payload Builder (`src/lib/domain/whatsapp.ts`):**
   - Inputs: `enquiryNo`, `shopName`, `customerName`, `customerPhone`, `customerCity`, `itemsSnapshot[]` (`category`, `brand`, `model`, `qty`), `compatibilityStatus`, `fullLoadWatts`, `recommendedPsuWatts`, `remarks`.
   - **Zero prices, purchase costs, budgets, or totals.**
   - Strips control characters/CRLF injection and enforces URL length (`<= 4,000` chars; automatically condenses secondary formatting if large peripheral lists exceed `3,500` chars).
3. **Strict Delivery Honesty:**
   - Opening `wa.me` logs `whatsapp_opened_at` and increments `whatsapp_open_count`.
   - BuildMyRig **never** reports `"Delivered"`, `"Sent"`, or `"Read"` for Click-to-Chat links, because `wa.me` hands off to the user's client app with no delivery webhook.
4. **P3 Extensibility (Meta WhatsApp Cloud API):**
   - Domain events (`enquiry.created`) are decoupled so future opt-in Meta Cloud API template alerts (with real `wamid` webhook `sent`/`delivered`/`read` status callbacks) can be added without modifying the core `submit_enquiry` pipeline.

---

## 2. Image & File Storage Architecture (`Task 7` — Supabase Storage)

### Bucket Taxonomy & Access Control Matrix

| Bucket Name | Visibility | Uploader Role | Allowed MIME Types & Max Size | Contents & Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **`component-media`** | **Public Read (CDN)** | `SUPER_ADMIN` only | `image/webp`, `image/png`, `image/jpeg` (`<= 2 MB`) | Master component thumbnails and multi-angle product photos across the 18 categories. |
| **`shop-branding`** | **Public Read (CDN)** | Approved `SHOP_OWNER` (own `shop_id/` prefix) & `SUPER_ADMIN` | `image/webp`, `image/png`, `image/jpeg`, `image/svg+xml` *(sanitized or raster-only preferred)* (`<= 2 MB`) | Shop logos and shop header banners. Path-scoped RLS: `storage.foldername(name)[1] = ownShopId`. |
| **`user-avatars`** | **Public or Authenticated Read** | Owner (`auth.uid()/` prefix) | `image/webp`, `image/png`, `image/jpeg` (`<= 1 MB`) | Optional customer/shop user profile avatars. |
| **`shop-verification-docs`** | **Private (Signed URLs only, 5-min TTL)** | Prospective `SHOP_OWNER` (own prefix) → Read by Owner + `SUPER_ADMIN` | `application/pdf`, `image/jpeg`, `image/png` (`<= 10 MB`) | Business registration, GST/trade license, or KYC verification documents. Never publicly accessible. |
| **`enquiry-attachments`** *(Optional P1/P2)* | **Private (Signed URLs only, 5-min TTL)** | Customer (`customer_id/`) → Read by Customer + target `SHOP_OWNER` + `SUPER_ADMIN` | `image/webp`, `image/png`, `image/jpeg`, `application/pdf` (`<= 5 MB`) | Optional customer room/desk setup photo or reference spec sheet attached to a build enquiry. |

### Upload Security & Image Optimization Rules
- **Server-Authorized Signed Uploads:** Clients request a signed upload URL from `/api/v1/uploads/sign` (after RBAC + quota check), or upload via Supabase Storage RLS policies verifying folder prefix = `auth.uid()` / `ownShopId`.
- **Magic-Byte & Filename Hygiene:** Reject executable MIME types, strip EXIF GPS metadata where processed, and store deterministic UUID filenames (`<prefix>/<uuid>.webp`) to prevent path traversal or overwrite attacks.
- **Mobile Image Optimization (`95%` Mobile):**
  - Store/serve `WebP` assets sized appropriately (`320px`, `640px`, `1024px`) via **Next.js `<Image>`** (`next.config.ts` `images.remotePatterns` locked strictly to BuildMyRig's Supabase Storage host) with explicit `aspect-square` / `aspect-video` containers to keep `CLS <= 0.05` (fixing NukePC's `3154px` direct WebP `CLS: 0.369` failure).

---

## 3. Auth & Observability Integrations

- **Google OAuth 2.0:** Configured inside Supabase Auth (`accounts.google.com` callback to Supabase `/auth/v1/callback`, redirected back to `/auth/callback` route handler setting `HttpOnly` cookies).
- **Error Tracking & Web Vitals:** `@sentry/nextjs` + Vercel Speed Insights configured with `beforeSend` scrubbing hooks that strip `email`, `phone`, `address`, `cookie`, and any sensitive keys before telemetry leaves the runtime.
