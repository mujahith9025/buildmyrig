# Phase 14 – Public Customer-Facing Shop Profiles (`/shops`, `/shops/[slug]`)

## 1. Visibility & Privacy Filtering (`src/services/public-shop.service.ts`)

- Both `listPublicApprovedShops()` and `getPublicShopBySlug()` enforce `.eq("approval_status", "APPROVED").eq("is_active", true).is("deleted_at", null)`.
- Unapproved, rejected, suspended, paused (`is_active = false`), or unknown shop slugs return `null` -> HTTP `404` on `/api/v1/shops/[slug]` and `/shops/[slug]`.
- DTOs run through `assertCustomerPricePrivacy()`, ensuring **zero** commercial/private leakage (`owner_user_id`, `gst_or_reg_no`, `verification_doc_paths`, `rejection_reason`, `suspension_reason`, `shop_members`, internal notes, or prices).

---

## 2. Public Storefront Capabilities

- **Shop Discovery (`/shops`, `src/components/customer/public-shops-client.tsx`):**
  - Search by name/keyword, filter by city and fulfillment mode (`LOCAL_PICKUP`, `CITY_DELIVERY`, `PAN_INDIA`).
  - Displays Verified badge, Logo/initials fallback, City/State, Description excerpt, Fulfillment chips, `"View Shop"` (`/shops/[slug]`), and `"Select Shop"` (`/builder?shop=[slug]`).
- **Shop Detail (`/shops/[slug]`, `src/app/(customer)/shops/[slug]/page.tsx`):**
  - Displays Banner (if uploaded), Logo, Verified Shop badge, Business Description, Showroom Address, Service Areas, Weekly Operating Hours (`Mon–Sun`), tap-to-call (`tel:`), `mailto:`, direct `"Chat on WhatsApp"` (`https://wa.me/...`), and `"Select This Shop"` CTA.
