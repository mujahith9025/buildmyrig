# BuildMyRig – PWA Readiness

## Implemented Artifacts

1. **Web App Manifest (`src/app/manifest.ts` -> `/manifest.webmanifest`):**
   - `name`: `"BuildMyRig — Custom PC Builder"`, `short_name`: `"BuildMyRig"`
   - `start_url`: `"/"`, `display`: `"standalone"`, `orientation`: `"portrait-primary"`
   - `background_color`: `"#F8FAFC"`, `theme_color`: `"#0F172A"`
   - Icons: [icon-192.svg](file:///d:/My%20Project/BuildMyRig/public/icon-192.svg) and [icon-512.svg](file:///d:/My%20Project/BuildMyRig/public/icon-512.svg).

2. **Offline Recovery & Network Feedback (`src/app/offline/page.tsx`, `src/components/shared/pwa-network-status.tsx`):**
   - `PwaNetworkStatus` uses `useSyncExternalStore` on `online` / `offline` events to render a polite status bar (`role="status" aria-live="polite"`) whenever connectivity drops.
   - `/offline` provides a clean recovery page clarifying that live component stock, saved builds, and WhatsApp enquiry creation require network access.

3. **Privacy-Safe Service Worker (`public/sw.js`):**
   - Caches static icons and `/offline` ONLY (`buildmyrig-static-v1`).
   - **Strict Privacy Bypass:** All `/api/*`, `/admin/*`, `/shop/*`, `/my-builds/*`, `/my-enquiries/*`, `/account/*`, `/notifications/*`, `/auth/*`, and external `supabase.co` requests bypass SW caching completely so private customer/shop records are never retained in shared cache storage.
   - Note: BuildMyRig is a Progressive Web App deliverable, not a native Android APK/AAB or iOS binary.
