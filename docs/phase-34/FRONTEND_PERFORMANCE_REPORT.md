# BuildMyRig – Frontend Performance Report

## Measured Before-and-After Comparison

| Metric / Asset | Before Phase 34 | After Phase 34 | Notes |
|---|---|---|---|
| Production Build Static/Dynamic Routes | `86` routes | `91` routes | Added `/search`, `/shop/search`, `/admin/search`, `/api/v1/search`, `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`, `/offline`. |
| Build Compile + TypeScript Time | `3.7s` compile + `15.2s` TS | `4.2s` compile + `15.4s` TS | Consistent fast Turbopack build with 5 new routes. |
| Largest Client JS Chunk (Three.js) | `564.3 KB` | `564.3 KB` | Strictly lazy-loaded via `next/dynamic(..., { ssr: false })` only on `/visualizer`; excluded from `/` & `/shops` & `/search`. |
| Largest CSS Bundle | `59.0 KB` | `59.7 KB` | Single shared Tailwind v4 CSS bundle. |
| Offscreen Thumbnail Loading | Immediate `<img />` without dimensions on builder, summary, & shop cards | `loading="lazy"`, `decoding="async"`, explicit `width` & `height` | Eliminates layout shift (`CLS <= 0.1`) and defers below-the-fold image decoding. |
| Mobile Browser Core Web Vitals (`390x844`, Chromium E2E) | Unprofiled via E2E | `CLS <= 0.1`, `LCP <= 2500ms` verified in `phase34-search-performance.spec.ts` | Measured on live Next.js production server. |

## Frontend Optimization Techniques Applied

1. **Dynamic Code Splitting:** 3D cabinet rendering (`Pc3DCanvas`) remains isolated behind `next/dynamic(..., { ssr: false })` with a layout-preserving `<Skeleton />` fallback (`src/components/three/pc-3d-visualizer.tsx`), ensuring low-end mobile devices and standard routes do not parse WebGL shaders.
2. **Debounced Network Search & Request Cancellation:** Both `GlobalSearchBar` (`280ms`) and `GlobalSearchResultsClient` (`320ms`) debounce typing and cancel obsolete requests using `AbortController`.
3. **Explicit Image Geometry & Async Decoding:** Added explicit `width`, `height`, `loading="lazy"`, and `decoding="async"` to list/summary `<img>` thumbnails across `public-shops-client.tsx`, `shop-available-catalogue.tsx`, `final-build-summary-client.tsx`, and `pc-builder-workspace.tsx`.
4. **Font Loading Optimization:** Google fonts (`Inter`, `Space_Grotesk`, `JetBrains_Mono`) use `next/font/google` with `display: "swap"`.
