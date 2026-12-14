# 06 — Typography & Font Licensing Report

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 02 — Typography Verification & Licensing Compliance

---

## 1. Installed Fonts & Self-Hosting Strategy

Inspected [layout.tsx](file:///d:/My%20Project/BuildMyRig/src/app/layout.tsx), [globals.css](file:///d:/My%20Project/BuildMyRig/src/app/globals.css), and [next.config.ts](file:///d:/My%20Project/BuildMyRig/next.config.ts):

| Font Role | Font Family | Weights Loaded | License & Source | Delivery & CSP Status |
| :--- | :--- | :---: | :--- | :--- |
| **Display (`--font-display`)** | **Space Grotesk** (`next/font/google`) | `300`, `400`, `500`, `600`, `700` *(weights expanded in Phase 2)* | **SIL Open Font License 1.1** (Google Fonts) | Automatically downloaded at build time & self-hosted under `/_next/static/media/*.woff2` (`font-src 'self' data:` — **zero external runtime calls**) |
| **UI & Body (`--font-sans`)** | **Inter** (`next/font/google`) | Variable (`100`–`900`) | **SIL Open Font License 1.1** (Google Fonts) | Self-hosted WOFF2 via `next/font/google`; zero runtime CDN latency or CSP relaxations |
| **Technical Specs (`--font-mono`)** | **JetBrains Mono** (`next/font/google`) | Variable (`100`–`800`) | **SIL Open Font License 1.1** (Google Fonts) | Self-hosted WOFF2; dedicated strictly to model SKUs, hex codes, compatibility IDs & telemetry |

---

## 2. Why NukePC's Original Fonts Were Replaced cleanly

- NukePC uses proprietary `Fractul` / Adobe Typekit (`use.typekit.net`) and un-subsetted `Neue Haas Grotesk` `.ttf` bundles (`02_visual_analysis/TYPOGRAPHY.md`, L11–13).
- Directly hotlinking Typekit or redistributing proprietary `.woff2`/`.ttf` binaries without commercial license grants violates clean-room IP policy and would weaken `next.config.ts` strict `Content-Security-Policy` (`font-src 'self' data:`, `style-src 'self' 'unsafe-inline'`).
- **Character Parity Check:** `Space Grotesk` (`500`/`600` at `-0.02em`..`-0.025em` tracking + `clamp(2.875rem, 11vw, 5.2rem)`) delivers wide-stanced geometric hardware poise closely mirroring `Fractul`, while `Inter` replicates Swiss neo-grotesque clarity and supports full Latin character sets and `.tabular-nums` (`font-variant-numeric: tabular-nums`).
- **Recommendation Alignment:** Matches NukePC REA's own recommendation in `12_reconstruction/DESIGN_SYSTEM_IMPLEMENTATION.md` L46 (`Space Grotesk` + `Inter` SIL OFL replacement).

---

## 3. Hierarchy & Typography Rules Preserved

- **Fluid Scaling:** Hero display `clamp(2.875rem, 11vw, 5.2rem)` scales smoothly from `46px` mobile up to `83.2px` desktop (`1.0` line-height), matching `TYPOGRAPHY.md` proportions while keeping `320px` viewports overflow-free.
- **Line Balance:** `:is(h1, h2, h3) { text-wrap: balance; }` prevents single-word headline orphans across card and hero headlines.
- **iOS Input Zoom Protection:** Mobile inputs `< 768px` enforce `16px` base size cleanly in `globals.css`.
