# Stage 05 — Core Web Vitals & Performance Audit

## Laboratory Measurements (`390x844` Mobile Chromium, Local Production `next start`)
Distinction Guarantee: Measurements below are **laboratory measurements** against the compiled local production build (`.next`); no production RUM field telemetry is configured yet.

### A. Core Web Vitals & Navigation Timing (`PHASE39_PERF_JSON`, `2026-12-13T14:23:10Z`)
| Route | TTFB | DOM Interactive | Load Event | FCP | LCP (Target `<= 2500ms`) | CLS (Target `<= 0.1`) | Resources / Decoded Payload |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | `5ms` | `81ms` | `257ms` | `216ms` | **`216ms`** | **`0`** | `45` / `1,562,758` bytes |
| `/shops` | `6ms` | `55ms` | `99ms` | `92ms` | **`92ms`** | **`0`** | `46` / `1,563,898` bytes |
| `/components` | `7ms` | `47ms` | `82ms` | `80ms` | **`80ms`** | **`0`** | `45` / `1,572,078` bytes |
| `/builder` | `8ms` | `47ms` | `94ms` | `96ms` | **`96ms`** | **`0`** | `45` / `1,606,073` bytes |
| `/visualizer` | `13ms` | `61ms` | `73ms` | `104ms` | **`104ms`** | **`0`** | `48` / `2,136,144` bytes |
| `/search` | `6ms` | `39ms` | `59ms` | `80ms` | **`80ms`** | **`0`** | `46` / `1,546,207` bytes |

### B. Interaction Responsiveness (`PHASE7_INP_PROXY` & Visualizer Latency, Target `<= 200ms`)
- Header Theme Toggle two-frame paint turnaround: **`24.9ms`**
- Builder Purpose Pill toggle turnaround (`Programming & Dev`): **`26.9ms`**
- 3D Visualizer view/panel toggle interaction latency: **`136ms`**
- Local API endpoint response timings: `/api/v1/health` (`36ms`), `/api/v1/shops?page=1&pageSize=12` (`9ms`), `/api/v1/search?q=ryzen&scope=ALL` (`5ms`).

## Bundle & Asset Audit
- **Three.js Lazy Isolation Verified:** Largest WebGL chunk `0vmblf4bpxo-y.js` (`568.1 KB`, contains `WebGLRenderer`) loads dynamically on `/visualizer` or clicking Power On in Section 4 — zero WebGL bytes execute on `/` initial mount.
- **Top Client Chunks (`.next/static/chunks`):** `568.1 KB` (Three.js lazy), `260.0 KB`, `229.0 KB`, `158.0 KB`, `141.3 KB`, `110.0 KB`, `108.6 KB`; main compiled CSS `99.2 KB`.
- **Image Assets (`public/images/home/`):** `8` curated hardware JPEGs (`416.3 KB` – `714.6 KB` raw disk sizes) served via Next.js `<Image>` optimization pipeline configured for AVIF & WebP (`next.config.ts`). Zero layout shift (`CLS = 0`).
