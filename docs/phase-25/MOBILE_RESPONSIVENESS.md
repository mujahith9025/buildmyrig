# BuildMyRig – Phase 25 Mobile-First Shop Dashboard & Inbox UX

Designed for shop owners and technicians reviewing customer builds from phones or shop counters across `320px–1440px` viewports:

- **Mobile Navigation (`SHOP_NAV_ITEMS`):** Preserves direct bottom dock tabs (`Home`, `Enquiries`, `Stock`, `Customers`) and mobile drawer navigation ([shop-nav.ts](file:///d:/My%20Project/BuildMyRig/src/components/shop/shop-nav.ts)).
- **Compact Dashboard Overview:** 10 enquiry counters render in a 2-column grid on mobile (`grid-cols-2`), 3 columns on tablets (`sm:grid-cols-3`), and 5 columns on desktop (`lg:grid-cols-5`), tapping straight into filtered inbox views.
- **Top Search & Filter Bottom Sheet (`/shop/enquiries`):** Top full-width search bar, quick horizontal wrap status pills (`min-h-9`), and an accessible `<Sheet side="bottom">` drawer holding status, PC purpose, created date, follow-up due, and sort dropdowns (`min-h-11` inputs preventing mobile zoom).
- **Readable Hardware Cards (`/shop/enquiries/[id]`):** Replaces wide desktop tables with stacked component cards and collapsible `<details>` specification groups (`buildComponentSpecSections`), alongside touch-friendly ≥44px communication, status, follow-up, and private-note controls with zero horizontal overflow.
