# Customer Discovery (`/shops`) & Public Shop Profile (`/shops/[slug]`) Reconstruction

## Verified Desktop & Mobile Structure (`public-shops-client.tsx`)
- **Desktop Two-Column Grid (`lg:grid-cols-[260px_minmax(0,1fr)]`):** Sticky left `260px` filter sidebar (`aside aria-label="Shop discovery filters"`) exposes city/service location input and fulfillment mode pills (`All Fulfillment`, `Local Pickup`, `City Delivery`, `Pan-India Shipping`) with an explicit `Clear` toggle.
- **Mobile Filter Sheet (`< lg`):** Preserves full touch-friendly `<Sheet>` filtering (`Filter & Sort Approved Shops`, `min-h-11` targets, clean ARIA labels separated cleanly from desktop sidebar inputs so no duplicate DOM labels conflict).
- **Storefront Cards:** Upgraded to `rounded-2xl` surface containers with studio tray headers, `48x48` logo or `border-primary/25 bg-primary/10` monogram avatar, Verified status badge, Ember city/state metadata, fulfillment capability badges, `Select This Shop`, and profile links.

## Shop Profile Detail (`src/app/(customer)/shops/[slug]/page.tsx` & `select-shop-action.tsx`)
- Updated public shop profile monogram fallback to Ember primary tint tokens (`border-primary/25 bg-primary/10 text-primary`).
- Lifted `SelectShopAction`'s mobile sticky bottom CTA bar from `bottom-16` to `bottom-[98px] sm:bottom-4` inside a `rounded-2xl shadow-lg backdrop-blur-md` bar so it clears `CustomerMobileDock`'s `+ BUILD NOW` button cleanly on smartphones.
- Enforced strict commercial privacy: zero component pricing fields appear on `/shops` or `/shops/[slug]`.
