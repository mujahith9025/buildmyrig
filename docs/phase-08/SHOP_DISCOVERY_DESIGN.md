# Phase 08 – Shop Discovery & Shop Profile Design (`/shops`, `/shops/[slug]`)

**Date:** 2026-12-11  
**Scope:** Task 2 — Mobile-first shop search, filtering, shop cards, shop profile, WhatsApp/contact display, availability overview, and `"Select This Shop"` context binding.

---

## 1. Shop Listing Page (`/shops`)

### Mobile Wireframe (`390px`)
```text
+-----------------------------------------------+
| [<-] Approved Computer Shops     (24 Verified)|
+-----------------------------------------------+
| [ Search shop name or city...            (x) ]|
| [ Filters (City / Fulfillment) ] [ Sort: A-Z ]|
| Active Shop: Apex PC Systems (Chennai) [Clear]|
+-----------------------------------------------+
| +-------------------------------------------+ |
| | [Logo] Apex PC Systems      [Verified]    | |
| | Chennai, TN · Local Pickup · Pan-India    | |
| | 16/18 categories stocked · 420+ parts     | |
| | [ View Shop ]    [ Select This Shop -> ]  | |
| +-------------------------------------------+ |
| +-------------------------------------------+ |
| | [Logo] ByteCraft Computers  [Verified]    | |
| | Bengaluru, KA · Local Pickup              | |
| | 14/18 categories stocked · 310+ parts     | |
| | [ View Shop ]    [ Select This Shop -> ]  | |
| +-------------------------------------------+ |
+-----------------------------------------------+
```

### Functional Details
- **Visibility Rule:** Queries **only** `shops` where `approval_status = 'APPROVED' AND is_active = true AND deleted_at IS NULL`.
- **Search & Filters:** Search by shop name or city; Bottom Sheet Filters for `City / State`, `Fulfillment Mode` (`Local Pickup`, `Regional Delivery`, `Pan-India Shipping`), and `Minimum Stocked Categories`. Sort by `Recommended / Most Stocked`, `Name A–Z`, `Newest`.
- **Shop Card Data:** Shop Logo, Name, Verified Badge, City & State, Fulfillment Chips, Category/Part availability count (**zero prices**), `"View Shop"` (`/shops/[slug]`) + `"Select This Shop"` (`44px` primary button setting active shop context).

---

## 2. Shop Profile Page (`/shops/[slug]`)

### Sections & Components
1. **Shop Header & Banner:** Responsive shop banner (`aspect-[16/6]`, fallback clean Slate/Cobalt pattern if no banner uploaded), circular/rounded shop logo, Verified badge, Shop Name (`<h1>`), and concise shop description.
2. **Primary Sticky Action (`Select This Shop`):**
   - If not currently selected: `"Select This Shop & Start Building"` → sets `activeShopId` and routes to `/builder?shop=<slug>` (or preserves existing build and runs availability check!).
   - If already active: `"Selected Shop ✓ — Go to Builder"` + `"Switch Shop"`.
3. **Contact, Location & WhatsApp Card:**
   - Full showroom address (`address_line1`, `city`, `state`, `pincode`), service areas (`service_areas[]`), operating hours (`business_hours`).
   - Direct tap-to-call (`tel:<contact_phone>`), email (`mailto:<contact_email>`), and **Direct Shop WhatsApp** button (`wa.me/<digits>` for general shop inquiry, clearly labeled `"Chat on WhatsApp"`).
4. **Component Availability Overview (Zero Prices):**
   - Visual `18`-category grid/chips showing how many parts are `In Stock` / `On Order` at this shop (e.g., `Processors: 24 available`, `GPUs: 18 available`). Tapping any category opens `/components/category/[slug]?shop=<slug>` pre-filtered to this shop!
5. **Shop Reviews Summary (`P2`-Ready Seam):** Placeholder/empty-safe reviews card hidden cleanly or marked coming soon until `P2` `shop_reviews` launches.

---

## 3. UI States (`/shops` & `/shops/[slug]`)
- **Loading:** 4 stacked `ShopCard` skeletons (`168px` height).
- **Empty / No Search Results:** `"No approved shops match '<query>' in <city>"` + `"Show All Approved Shops"` button.
- **Unavailable / Suspended Shop (`/shops/[slug]`):** Returns clean `404` / `"This shop is currently unavailable on BuildMyRig"` with `"Browse Other Approved Shops"` CTA.
