# Component Catalogue Customer Guide (Phase 18)

## 1. Customer Catalogue Experience (`/components` & `/components/category/[slug]`)

Customers browse the centralized master catalogue (`public.components` + `public.component_categories` where `approval_status = 'APPROVED'` and `is_active = true`) paired dynamically with availability status at their selected shop (`public.shop_components`).

### Navigation & Entry Points
- **Main Catalogue**: `/components` (`src/app/(customer)/components/page.tsx`) displays dynamic category navigation pills loaded from `listCategories({ includeInactive: false })`, search controls, shop availability filter toggles, and paginated hardware cards.
- **Category-Locked Listings**: `/components/category/[slug]` (`src/app/(customer)/components/category/[slug]/page.tsx`) provides a dedicated category URL for each active catalogue category (`processor`, `motherboard`, `ram`, `gpu`, `ssd`, `hdd`, `psu`, `cabinet`, `cpu-cooler`, `case-fans`, `monitor`, `keyboard`, `mouse`, `headset`, `wifi-adapter`, `bluetooth-adapter`, `ups`, `os`, `accessories`).
- **Component Detail Page**: `/components/[slug]` (`src/app/(customer)/components/[slug]/page.tsx`) displays the multi-image gallery (`ComponentImageGallery`), structured category specification cards, compatibility readiness alerts, selected-shop availability badge, and validated build addition button (`SelectComponentButton`).

## 2. Shop Availability Integration Rules

When a shop is active in Phase 17 (`bmr_selected_shop` cookie or `?shop=<slug>`), every component resolves `shopAvailability`:
- `AVAILABLE`: Green **Available at Shop** badge (`selectable = true`).
- `LIMITED`: Amber **Limited Stock** badge (`selectable = true`).
- `OUT_OF_STOCK`: Error **Out of Stock** badge (`selectable = false`).
- `DISCONTINUED` / `TEMPORARILY_UNAVAILABLE`: Neutral disabled badge (`selectable = false`).
- `NOT_STOCKED`: Explicitly labeled **Not Stocked at Shop** when a master catalogue component is not listed in the selected shop's `shop_components` (`selectable = false`).

A component is **never** presented as available or addable merely because it exists in the master catalogue.
