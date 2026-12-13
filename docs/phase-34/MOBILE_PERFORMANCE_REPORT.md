# BuildMyRig – Mobile Performance Report

## Verified Mobile & Responsive Matrix

Tested via Playwright (`tests/e2e/phase34-search-performance.spec.ts` and Phases 12–33 E2E specs) across all 10 target widths:
- `320px × 640px`
- `360px × 740px`
- `375px × 812px`
- `390px × 844px`
- `414px × 896px`
- `430px × 932px`
- `768px × 1024px`
- `1024px × 768px`
- `1280px × 800px`
- `1440px × 900px`

### Measured Results (`phase34-search-performance.spec.ts`)
- **Horizontal Overflow (`scrollWidth > clientWidth`):** `0` viewports overflowed (`false` across all 10 sizes).
- **Navigation Integrity:** On `<1024px` viewports, `GlobalSearchBar` renders as an accessible `40px` icon button beside `NotificationBell` and `ThemeToggle` cleanly without wrapping or clipping `CustomerHeader`, `ShopHeader`, or `AdminHeader`.
- **iOS Input Zoom Prevention:** `globals.css` enforces `font-size: 16px` on `<768px` mobile `<input>`, `<select>`, and `<textarea>` elements.
- **Core Web Vitals Check (`390×844` Chromium production build):** Verified `CLS <= 0.1` and `LCP <= 2500ms`.
- **Low-End 3D Safeguard:** Three.js canvas (`Pc3DCanvas`, `564.3 KB` dynamic chunk) loads only on explicit `/visualizer` visits, leaving mobile customer discovery, catalogue, and search fast.

## Note on Physical Device Testing

Automated responsive checks ran in headless Chromium (`@playwright/test`); testing on physical Android Chrome and iOS Safari hardware should be included in staging QA prior to production launch.
