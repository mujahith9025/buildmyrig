# 02 — Original Visual Assets & Media Pipeline Report

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 04

---

## 1. Generated Studio Hardware Assets (`public/images/home/`)

Eight bespoke hardware photographs/renders were generated using the built-in `image-generator` subagent, visually inspected directly via image reads for zero text/watermarks/humans, and integrated via `next/image`:

| Asset Path | Natural Dimensions | File Size | Used In | Role & `loading` Strategy |
| --- | --- | --- | --- | --- |
| `public/images/home/hero-pc-tower.jpg` | `1024 × 1024` | `544,993 B` | `HomeHero` | Above-the-fold custom white-and-obsidian showcase rig; `priority`, `sizes="(min-width: 1024px) 45vw, 92vw"`. |
| `public/images/home/workload-gaming.jpg` | `864 × 1152` | `621,231 B` | `HomeWorkloadExplorer` | Gaming workload panel (`3:4` studio close-up). |
| `public/images/home/workload-streaming.jpg` | `864 × 1152` | `426,244 B` | `HomeWorkloadExplorer` | Streaming workload panel (`3:4` dark broadcast mic + chassis). |
| `public/images/home/workload-video-editing.jpg` | `864 × 1152` | `677,341 B` | `HomeWorkloadExplorer` | Video Editing workload panel (`3:4` workstation GPU + M.2 heatsink). |
| `public/images/home/workload-rendering.jpg` | `864 × 1152` | `731,800 B` | `HomeWorkloadExplorer` | 3D Rendering workload panel (`3:4` dual-tower cooler + 4 DIMMs). |
| `public/images/home/workload-dev.jpg` | `864 × 1152` | `481,922 B` | `HomeWorkloadExplorer` | Programming & Dev panel (`3:4` anodized mini-ITX chassis + keycaps). |
| `public/images/home/workload-office.jpg` | `864 × 1152` | `433,031 B` | `HomeWorkloadExplorer` | Office & Productivity panel (`3:4` brushed compact desktop edge). |
| `public/images/home/how-it-works-rig.jpg` | `1024 × 1024` | `488,709 B` | `HomeHowItWorksSection` | Isometric exploded modular hardware frame (`nk-cut-lg` chamfer container). |

---

## 2. Image Optimization & Zero-CLS Engineering

- Next.js `images.formats: ["image/avif", "image/webp"]` in `next.config.ts` negotiates modern AVIF/WebP delivery over `public/images/home/*.jpg` automatically without requiring external native converters.
- Explicit `width` & `height` attributes matching natural pixel dimensions sit inside aspect-locked containers (`aspect-square`, fixed `min-h` responsive card frames) yielding **measured `CLS = 0`** across `/`.
- Only `hero-pc-tower.jpg` declares `priority`; all below-the-fold workload and tutorial artwork lazy-load cleanly as the visitor scrolls.
- Brand SVG assets (`buildmyrig-wordmark-dark.svg`, `buildmyrig-mark-dark.svg`) remain managed through `BrandMark`.
