# Phase 39 – Performance Validation Report

**Project:** BuildMyRig  
**Test Environment:** Local Next.js `16.5.0` Production Server (`next start`) · Chromium headless (`390×844` mobile viewport) via Playwright (`tests/e2e/phase39-reliability-perf.spec.ts` -> `PERF-CWV-01`)  
**Measurement Timestamp:** `2026-12-13T04:24:02.916Z`  
**Important Note:** Values below are **actually measured** on the compiled local production build where Supabase is unconfigured (`isSupabaseConfigured() === false`). External cloud network RTT, CDN cache hit ratios, and managed Postgres execution plans under live traffic are noted separately as staging/production estimates requiring cloud telemetry once deployed.

---

## 1. Measured Browser Core Web Vitals & Navigation Timing (Mobile `390×844`)

| Route | TTFB (ms) | DOM Interactive (ms) | Load Event (ms) | FCP (ms) | LCP (ms) | CLS | Resources | Decoded Payload (bytes) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `/` | 26 | 163 | 741 | 568 | 568 | `0` | 20 | 1,188,107 |
| `/shops` | 33 | 322 | 360 | 244 | 244 | `0` | 28 | 1,223,569 |
| `/components` | 65 | 228 | 337 | 264 | 264 | `0` | 32 | 1,236,556 |
| `/builder` | 79 | 390 | 393 | 408 | 408 | `0` | 26 | 1,305,873 |
| `/visualizer` | 83 | 327 | 362 | 368 | 368 | `0` | 27 | 1,851,441 |
| `/search` | 142 | 315 | 317 | 312 | 312 | `0` | 26 | 1,207,864 |

### Analysis of Measured Local Metrics
- **Visual Stability (`CLS`):** `0` across all 6 measured core routes (well under `< 0.1` Web Vitals "Good" threshold).
- **Paint & Interactivity:** Local FCP (`244ms–568ms`) and LCP (`244ms–568ms`) stay under `600ms` across primary customer routes on local `next start`.
- **3D Asset Isolation:** `/visualizer` transfers ~`1.85 MB` decoded JS/assets (`27` resources vs `1.19 MB` on `/`), confirming Three.js (`three` + `OrbitControls` via `next/dynamic` with `ssr: false`) does not bloat homepage, shop directory, catalogue, or search initial bundles.
- **Interactive View Toggle Latency (`INP` Proxy):** Toggling `/visualizer` between 3D canvas and 2D schematic view completed in **`619ms`** measured end-to-end (cold first-click render + RAF settlement). Repeated toggles remain instantaneous state swaps once JS chunks are cached.

---

## 2. Measured Public API Response Latencies (Local Loopback)

| Endpoint | HTTP Status | Measured Duration (ms) | Notes |
| :--- | :---: | :---: | :--- |
| `/api/v1/health` | `200` | `117` | Fast non-configured status probe |
| `/api/v1/shops?page=1&pageSize=12` | `200` | `63` | Zod validation + public shop DTO shaping |
| `/api/v1/search?q=ryzen&scope=ALL` | `200` | `53` | Role-aware scope resolution + public response envelope |

---

## 3. Staging / Live-Database Expectations (Requires Deployment Telemetry)

Because `.env.local` Supabase credentials are absent locally, the following metrics **could not be measured live** and must be verified against staging Postgres before launch:
1. **Real Postgres Search & Catalogue Latency:** `idx_*` and `pg_trgm` GIN indexes defined in `supabase/migrations/0020_phase34_search_and_performance_indexes.sql` are designed to keep indexed search queries `< 100ms` DB time, subject to staging `EXPLAIN ANALYZE` verification.
2. **Real Product Image Delivery (`supabase.co`):** `next.config.ts` enables `avif` and `webp` output formats; live LCP under mobile 4G networks will depend on uploaded product image sizes and Supabase Storage CDN caching.
3. **Production Server Action / Cold Start Latency:** Serverless cold starts on Vercel (or containerized Node startup) will add `200ms–800ms` on first hit depending on deployment tier.
