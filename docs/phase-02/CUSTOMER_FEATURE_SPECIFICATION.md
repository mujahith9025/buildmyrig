# Phase 02 – Customer Feature Specification

**Audit Date:** 2026-12-11  
**Target Role:** `CUSTOMER` (and anonymous visitor where noted; ~95% mobile usage)  
**Commercial Privacy Constraint:** Zero prices, MRP, margins, costs, budgets, or totals may appear in any customer interface or API payload.

---

## 1. Authentication & Profile Management

### `CUST-01`: Customer Registration
- **Description:** Allows new customers to create a BuildMyRig account.
- **User Role:** Anonymous Visitor → `CUSTOMER`.
- **Expected Behavior:** Mobile-first sign-up form supporting Email + Password (with real-time password strength checks) or Google OAuth, plus terms/privacy acceptance (`required`). Assigns role `CUSTOMER` automatically; prevents privilege escalation via request body. Prompts verification (Email/OTP per unresolved decision `UD-06`).
- **Data Requirements:** `firstName`, `lastName`, `email` (unique, normalized lowercase), `passwordHash` (or `googleSub`), `phone` (optional at signup or collected in profile), `role = 'CUSTOMER'`, `acceptedTermsAt`.
- **Dependencies:** Auth service, Email/OTP provider, Legal pages.
- **Acceptance Criteria:**
  - Duplicate email returns generic safe conflict error without leaking sensitive account data.
  - Password rules enforced both client-side and server-side (`>= 8` chars, mixed case, digit/symbol).
  - Successful registration creates `HttpOnly` session cookie and redirects to intended route (`prevRoute` / Builder).
- **Priority:** **P0**

### `CUST-02`: Customer Login & Session Continuity
- **Description:** Authenticates existing customers across mobile and desktop devices.
- **User Role:** `CUSTOMER`.
- **Expected Behavior:** Supports Email + Password login, Google OAuth, and Forgot Password reset flow. Preserves in-progress anonymous draft build state (`localStorage` draft ID/parts) across login and restores user to `prevRoute`.
- **Data Requirements:** `email`, `password` / OAuth token, `sessions` (`tokenHash`, `familyId`, `expiresAt`, `revokedAt`).
- **Dependencies:** `CUST-01`, session rotation middleware.
- **Acceptance Criteria:**
  - Login sets `HttpOnly; Secure; SameSite=Lax` cookies (never `localStorage` JWTs).
  - Brute-force attempts rate-limited (`429` with `retryAfterSeconds`).
  - Suspended/disabled customer accounts cannot sign in and receive clear status message.
- **Priority:** **P0**

### `CUST-03`: Customer Profile Management & Autofill Store
- **Description:** Stores customer identity and delivery/contact info for one-tap autofill across enquiries.
- **User Role:** `CUSTOMER`.
- **Expected Behavior:** Mobile-friendly profile page (`/profile`) allowing customers to add/edit `fullName`, `phone` (10-digit Indian mobile / E.164), `email` (read-only or re-verified), `city`, `state`, `pincode`, and saved `addressLine`. Automatically populates enquiry forms and WhatsApp message fields (`CUST-14`, `CUST-15`).
- **Data Requirements:** `users` (`firstName`, `lastName`, `phone`, `phoneVerifiedAt`, `city`, `state`, `pincode`, `address`), `customer_profiles`.
- **Dependencies:** `CUST-02`.
- **Acceptance Criteria:**
  - Opening any Enquiry form pre-fills saved profile fields automatically; user can edit before submission without mutating profile unless opted-in.
  - All inputs have explicit `<label>`, `autocomplete` attributes (`name`, `tel`, `postal-code`), and `>= 44px` height.
- **Priority:** **P0**

---

## 2. Shop Discovery & Selection

### `CUST-04`: Shop Discovery & Filtering
- **Description:** Allows customers to browse admin-approved computer shops on mobile.
- **User Role:** Anonymous / `CUSTOMER`.
- **Expected Behavior:** Displays cards of `APPROVED` & `ACTIVE` shops only (never `PENDING`, `REJECTED`, or `SUSPENDED`). Supports search by shop name, filter by city/state/service area, and badges (e.g., `Verified Shop`, `Pan-India Shipping` / `Local Pickup`, component count available).
- **Data Requirements:** Public safe `ShopPublicDTO`: `id`, `slug`, `name`, `logoUrl`, `city`, `state`, `serviceAreas`, `fulfillmentModes`, `isVerified`, `availableComponentCount` (no private owner tax IDs or internal metrics).
- **Dependencies:** `SHOP-01`, `ADM-03`.
- **Acceptance Criteria:**
  - Suspended/pending/rejected shops never appear in search, listings, or direct `/shops/[slug]` URLs (return `404`/`Unavailable`).
  - Mobile cards display cleanly in 1-column with `>= 44×44px` "Select Shop" CTA.
- **Priority:** **P0**

### `CUST-05`: Shop Selection & Active Shop Context
- **Description:** Locks the PC Builder and component catalogue to the customer's chosen shop.
- **User Role:** Anonymous / `CUSTOMER`.
- **Expected Behavior:** Selecting a shop sets `activeShopId` in URL/context (`?shop=<slug>` or build state). Switching shops mid-build triggers an availability re-check: parts available in the new shop stay selected; unavailable parts are flagged with a one-tap `"Swap for available part"` prompt before enquiry submission.
- **Data Requirements:** `shopId`, `shop_component_inventory` availability flags (`IN_STOCK`, `ON_ORDER`, `UNAVAILABLE`).
- **Dependencies:** `CUST-04`, `SHOP-04`.
- **Acceptance Criteria:**
  - Switching shops preserves compatible/available parts and clearly highlights parts unavailable at the new shop.
  - Customers cannot submit an enquiry if no approved active shop is selected or if any selected part is `UNAVAILABLE` at that shop.
- **Priority:** **P0**

---

## 3. Component Browsing, Search, Filtering & Inspection

### `CUST-06`: Shop-Scoped Component Browsing (18 Categories)
- **Description:** Lets customers browse all 18 hardware and accessory categories scoped to the selected shop.
- **User Role:** Anonymous / `CUSTOMER`.
- **Expected Behavior:** Mobile-first category tabs/pills and slot cards showing component image, brand, model name, key technical specs (e.g., `AM5 · 8 Cores · 120W`), availability badge (`Available` / `On Order` / `Out of Stock`), and compatibility badge (`Compatible` / `Incompatible: <Reason>`). **Zero prices or currency symbols shown.**
- **Data Requirements:** `CustomerComponentDTO` (canonical spec fields + shop availability status; zero monetary fields).
- **Dependencies:** `CUST-05`, `ADM-06`, `SHOP-04`.
- **Acceptance Criteria:**
  - Only admin-approved active components mapped as available (or visible with clear `Unavailable` state if filtered) for `activeShopId` are selectable.
  - Payload contains zero price/cost/margin keys.
- **Priority:** **P0**

### `CUST-07`: Component Search & Attribute Filtering
- **Description:** Fast mobile search and technical spec filtering inside the catalogue and builder drawer.
- **User Role:** Anonymous / `CUSTOMER`.
- **Expected Behavior:** Tokenized search (`ListingSearch` pattern with `<mark>` match highlights) + bottom-sheet technical filters (Brand, Socket, DDR Gen, Form Factor, Capacity, Wattage Tier, Refresh Rate, `Compatible Only` toggle, `In Stock Only` toggle). **No budget or price sliders.**
- **Data Requirements:** Query params (`q`, `brand`, `compatibleOnly`, `inStockOnly`, category-specific attributes, `sort=recommended|wattage|newest|name`).
- **Dependencies:** `CUST-06`.
- **Acceptance Criteria:**
  - Filter drawer opens smoothly on mobile (`>= 44px` controls), supports `Clear All`, and shows live match count.
  - Multi-word queries (e.g., `"Ryzen 7800X3D"`) return accurate ranked matches in `< 250ms` p95.
- **Priority:** **P0**

### `CUST-08`: Component Detail View
- **Description:** Displays full technical specifications of any component without pricing.
- **User Role:** Anonymous / `CUSTOMER`.
- **Expected Behavior:** Bottom sheet or detail modal/page showing multi-angle images (with lightbox zoom), brand, SKU/model, full attribute table (sockets, dimensions, clearances, wattage, warranty period), shop availability status, compatibility status against current build, and `"Add to Build"` / `"Replace Current"` CTA.
- **Data Requirements:** Canonical `components` + subtype table + `shop_component_inventory.availabilityStatus`.
- **Dependencies:** `CUST-06`.
- **Acceptance Criteria:**
  - Displays all technical specs required for informed building and zero pricing/MRP/discount fields.
- **Priority:** **P1**

---

## 4. Custom PC Configuration & Compatibility

### `CUST-09`: Component Selection, Replacement & Removal
- **Description:** Core slot-by-slot custom PC builder workflow optimized for single-hand mobile operation.
- **User Role:** Anonymous / `CUSTOMER`.
- **Expected Behavior:**
  - Builder displays core required slots (`CPU`, `Motherboard`, `RAM`, `GPU` [optional if CPU has iGPU], `Primary SSD`, `Power Supply`, `Cabinet`, `CPU Cooler`) and optional expansion/peripheral slots (`Secondary SSD/HDD`, `Case Fans`, `Monitor`, `Keyboard`, `Mouse`, `Headset`, `Wi-Fi/BT Adapter`, `UPS`, `OS`, `Accessories`), plus multi-quantity support where valid (RAM kits/sticks, storage drives, case fans).
  - Tapping **Select** opens a mobile bottom sheet pre-filtered to `Compatible Only` + selected shop availability.
  - Tapping **Replace** swaps the slot item and re-runs compatibility & PSU math immediately.
  - Tapping **Remove** clears the slot (or decrements quantity) without losing other parts.
  - Optional workload starter presets (`Gaming`, `Creator`, `AI`, `Office`) can pre-populate or guide slot choices.
- **Data Requirements:** `BuildDraft` (`shopId`, `name`, `purpose`, `items[]`: `{ categorySlug, componentId, quantity }`).
- **Dependencies:** `CUST-05`, `CUST-06`, `CUST-10`.
- **Acceptance Criteria:**
  - Selecting, replacing, or removing any part updates progress (`X / 8 core slots`), wattage, and compatibility in `< 100ms` client-side and validates server-side on save/submit.
- **Priority:** **P0**

### `CUST-10`: Real-Time Compatibility & PSU Wattage Feedback
- **Description:** Evaluates hardware compatibility and PSU power requirements continuously during building.
- **User Role:** Anonymous / `CUSTOMER`.
- **Expected Behavior:**
  - Displays sticky mobile status banner (`Compatible`, `Warning`, or `N Errors`) plus expandable issue list explaining exact mismatch and one-tap `"Show Compatible Options"` fix button.
  - Enforces/warns on: CPU↔Motherboard socket, CPU/Motherboard↔RAM DDR gen & slot/max-GB limits, Case↔Motherboard form factor, Case↔GPU length & Cooler/Radiator height, M.2/SATA port capacity, missing iGPU without dedicated GPU, and PSU wattage (`Load W`, `+25%`/`+40%` headroom, `Recommended PSU W`, `12V A`, EPS & `16-pin` connectors).
- **Data Requirements:** Deterministic compatibility rules + PSU `Kf()` telemetry (`loadWatts`, `recommendedPsuWatts`, `errors[]`, `warnings[]`).
- **Dependencies:** `CUST-09`, Component attribute schema.
- **Acceptance Criteria:**
  - Zero incompatible builds can be marked `"Fully Compatible"`.
  - Blocking errors (e.g., `AM5` CPU + `LGA1700` Motherboard) prevent enquiry submission unless resolved; non-blocking advisories (e.g., PSU headroom warning or missing iGPU advisory) display clear acknowledgment.
- **Priority:** **P0**

---

## 5. Build Saving, History & Enquiries

### `CUST-11`: Save, Name & Edit Builds
- **Description:** Persists customer PC configurations for iterative editing and future enquiries.
- **User Role:** `CUSTOMER` (guests prompted to login/register with automatic draft preservation).
- **Expected Behavior:** Customer names and saves a build (`"My 1440p Gaming Rig"`), views it in `/my-builds`, reopens it in the Builder to add/replace/remove components, duplicates (`Clone`) a build to test variations or compare availability at another shop, or deletes unused builds.
- **Data Requirements:** `saved_builds` (`id`, `userId`, `shopId`, `name`, `purpose`, `compatibilityStatus`, `estimatedWatts`, `recommendedPsuWatts`, `updatedAt`), `saved_build_items`.
- **Dependencies:** `CUST-02`, `CUST-09`, `CUST-10`.
- **Acceptance Criteria:**
  - Editing a saved build updates the build without corrupting historical snapshots already submitted in past enquiries (`CUST-13`).
- **Priority:** **P0**

### `CUST-12`: Build History View
- **Description:** Lists all saved and previously configured builds with quick actions.
- **User Role:** `CUSTOMER`.
- **Expected Behavior:** Mobile card list showing build name, selected shop, slot completion badge, wattage badge, last updated date, compatibility badge, and actions (`Edit Build`, `Submit Enquiry`, `Duplicate`, `Delete`).
- **Data Requirements:** `saved_builds` joined with `shops.name` and component counts (no prices).
- **Dependencies:** `CUST-11`.
- **Acceptance Criteria:**
  - Empty state offers clear `"Start a Custom Build"` CTA.
  - Only the owning customer can view/edit/delete their saved builds (`403` otherwise).
- **Priority:** **P0**

### `CUST-13`: Enquiry Submission (with Profile Autofill)
- **Description:** Submits a validated custom build to the selected shop as an actionable enquiry.
- **User Role:** `CUSTOMER`.
- **Expected Behavior:**
  - Pre-fills customer name, phone, email, city, and address from profile (`CUST-03`), allowing inline review/edits and optional customer remarks (e.g., preferred delivery/pickup timing, usage notes — no price/budget negotiation fields unless optional free-text remarks).
  - Server executes the full 10-step enquiry pipeline (`ENQ-01`), saves an immutable hardware snapshot (`enquiry_items`), and generates a unique `ENQ-YYYYMMDD-XXXX` ID.
- **Data Requirements:** `enquiries`, `enquiry_items` (immutable component snapshot), `customerContactSnapshot`.
- **Dependencies:** `CUST-03`, `CUST-05`, `CUST-10`, `CUST-11`.
- **Acceptance Criteria:**
  - Subsequent edits to the customer's saved build or master catalogue do **not** alter the historical component list stored inside a submitted enquiry.
  - Confirmation screen shows Enquiry ID, shop details, part summary, and prominent WhatsApp Click-to-Chat button (`CUST-14`).
- **Priority:** **P0**

### `CUST-14`: WhatsApp Communication (Click-to-Chat)
- **Description:** Enables one-tap WhatsApp initiation to the selected shop with pre-filled build context.
- **User Role:** `CUSTOMER`.
- **Expected Behavior:** Generates a sanitized `https://wa.me/<shop_whatsapp>?text=...` URL containing Enquiry ID, shop name, customer name/phone/city, full component list, and recommended PSU wattage (**zero prices**). Opens WhatsApp app/web for the customer to **manually send** the message. System logs `whatsappOpenedAt` timestamp as a user-click event—**never claiming message delivery**.
- **Data Requirements:** `shops.whatsappNumber`, `enquiries.enquiryNo`, formatted message string (`<= 4,000` URL-safe chars), `whatsappOpenedAt`.
- **Dependencies:** `CUST-13`.
- **Acceptance Criteria:**
  - Opening WhatsApp does not mark the enquiry as `"WhatsApp Delivered"`; UI clearly states `"Opens WhatsApp — tap Send to message <Shop Name>"`.
  - Message payload contains zero price/cost/margin data.
- **Priority:** **P0**

### `CUST-15`: Enquiry History & Status Tracking
- **Description:** Lets customers track all submitted enquiries and their current status across shops.
- **User Role:** `CUSTOMER`.
- **Expected Behavior:** Chronological mobile list (`/enquiries`) showing `ENQ-...` ID, shop name, date, build name, current customer-safe status (`Submitted`, `Viewed by Shop`, `In Progress`, `Closed`), expandable immutable component list, and `"Re-open WhatsApp"` button. **Internal shop notes and internal private quotes are strictly excluded.**
- **Data Requirements:** `CustomerEnquiryDTO` (`id`, `enquiryNo`, `shopName`, `shopWhatsapp`, `status`, `itemsSnapshot[]`, `createdAt`; omits `internalNotes`, `internalCost`, `internalQuote`).
- **Dependencies:** `CUST-13`, `SHOP-07`.
- **Acceptance Criteria:**
  - Customer cannot read another customer's enquiries (`IDOR` protection) or any shop-private internal notes/quotations.
- **Priority:** **P0**
