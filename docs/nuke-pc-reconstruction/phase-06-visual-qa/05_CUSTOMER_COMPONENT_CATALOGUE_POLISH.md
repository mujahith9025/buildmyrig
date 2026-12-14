# Customer Component Catalogue (`/components`) & Product Detail (`/components/[slug]`) Reconstruction

## Verified Desktop, Tablet & Mobile Layout (`public-catalogue-client.tsx`)
- **Desktop Sticky Hardware Filter Sidebar (`lg:grid-cols-[260px_minmax(0,1fr)]`):** Sticky `260px` `<aside aria-label="Catalogue category and technical specification filters">` provides dynamic category selection plus structured technical specification inputs (`Manufacturer`, `Socket`, `DDR Gen`, `Form Factor`, `Chipset`, `Min Wattage`).
- **Mobile Horizontal Quick-Category Pill Rail & Filter `<Sheet>`:** Added an `overflow-x-auto` quick-category strip (`lg:hidden`) plus accessible bottom `<Sheet>` (`Filter & Sort Components`) with inner `p-1` spacing so keyboard/auto-focused controls keep unclipped focus rings.
- **Studio Hardware Cards:** Upgraded cards (`rounded-2xl border-border hover:border-primary/45`) with a `h-36` studio visual tray header, category & shop stock badges, lazy-loaded component thumbnail (`Cpu` icon fallback), clean `brand · skuCode` metadata, structured spec badges, `Inspect`, `Compare`, and `Select Component` actions, plus floating Compare Tray bar.
- **Zero Pricing Guard:** No price attributes, currency symbols, or totals render anywhere in catalogue cards, filters, or `/components/[slug]`.
