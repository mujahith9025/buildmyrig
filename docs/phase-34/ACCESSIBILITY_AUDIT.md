# BuildMyRig – Accessibility Audit (Phase 34)

## Standards Verified (WCAG 2.1 / 2.2 AA)

1. **Keyboard Navigation & Focus Management:**
   - `src/app/globals.css` enforces visible `2px solid var(--color-ring)` outlines with `2px` offset across all interactive elements (`a, button, input, select, textarea, summary, [tabindex]:focus-visible`).
   - `GlobalSearchBar` supports `Ctrl+K` / `⌘K` keyboard shortcut, `autoFocus` on the search dialog input, Radix accessible modal labeling (`DialogTitle`, `DialogDescription`), and `aria-label` on trigger and clear buttons.
   - `<SkipLink targetId="main-content" />` remains mounted first in `RootLayout`.

2. **Reduced Motion Support:**
   - `src/app/globals.css` enforces `@media (prefers-reduced-motion: reduce)` minimizing CSS animation/transition durations (`0.01ms`) and disabling smooth scroll for motion-sensitive users.

3. **Touch Targets & Semantic Controls:**
   - Search inputs, filter chips, pagination controls (`Previous` / `Next`), and mobile drawer links meet `min-h-10` / `min-h-11` (`40px`–`44px+`) sizing.
   - Scope filter buttons expose `aria-pressed={scope === sc}` inside `role="group" aria-label="Search entity scope"`, and `PwaNetworkStatus` uses `role="status" aria-live="polite"`.

4. **Automated Axe Verification:**
   - Executed `@axe-core/playwright` across all Phase 12–34 E2E specs (including `/` + opened `GlobalSearchBar` dialog in `phase34-search-performance.spec.ts`): **`0` critical or serious WCAG violations**.
