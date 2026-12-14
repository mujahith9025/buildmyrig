# Interactive PC Builder (`/builder`), Summary, Compare & Search Cohesiveness

## Interactive Builder Reconstruction (`pc-builder-workspace.tsx` & `builder-shop-context.tsx`)
- **Active Shop Banner:** Upgraded selected shop banner to `rounded-2xl` with `border-primary/25 bg-primary/10` monogram badge and keyboard focusable catalogue deep-link (`Browse stocked parts at {shop.name}`).
- **Command Header & Purpose Pills:** Unified build draft status badges, build name input, `Save Build` / `Build Summary` CTAs, and interactive Ember `rounded-full` purpose pills (`border-primary bg-primary font-semibold text-on-primary`).
- **Component Slots & Sticky Summary Dock:** Distinct `rounded-2xl border-primary/40` selected slots vs `border-dashed` empty slots, live percentage core hardware progress bar (`Core Hardware Progress: X of 6 (Y%)`), compatibility status report, PSU headroom calculation, and desktop sticky `lg:sticky lg:top-22` summary dock.
- **Mobile Dock Clearance Fix:** Positioned sticky mobile save/action bars across `pc-builder-workspace.tsx`, `final-build-summary-client.tsx`, and `enquiry-submission-client.tsx` at `bottom-[98px] sm:bottom-4 rounded-2xl shadow-lg backdrop-blur-md` to eliminate overlap with `CustomerMobileDock` (`+ BUILD NOW`).

## Compare, Timeline, Notifications & Global Search
- Replaced remaining `bg-info-bg` active highlights in `compare-workspace-client.tsx`, `customer-status-timeline.tsx`, `notifications-center-client.tsx`, and `pc-2d-fallback.tsx` with Ember `bg-primary/10` / `border-primary`.
- Upgraded `global-search-results-client.tsx` with bordered header rules, `rounded-2xl` search filter cards, `rounded-full` scope pills, `focus-visible` outlines, and `motion-reduce:` arrow transition safety.
