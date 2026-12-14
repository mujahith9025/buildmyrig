# 02 — Build My Rig Baseline Audit

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 1 — Read-Only Baseline Inspection  
**Baseline Commit:** `cc949a3` (`main`)

---

## 1. Purpose

This report captures the exact functional, visual, UX, motion, asset, and architectural state of **Build My Rig** as implemented through Stage 7 (`Phase 40`), before any reconstruction work begins. It contrasts the existing application directly against the NukePC benchmark to quantify the visual and experiential fidelity gap.

---

## 2. Stack & Codebase Inventory

| Layer | Implemented Technology / Inventory |
| :--- | :--- |
| **Framework & Runtime** | Next.js `16.5.0` (App Router, Turbopack), React `19.3.1`, TypeScript `^5` (`next.config.ts`, `src/proxy.ts`) |
| **Styling & Design System** | Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`), CSS variables in [tokens.css](file:///d:/My%20Project/BuildMyRig/src/styles/tokens.css) + [globals.css](file:///d:/My%20Project/BuildMyRig/src/app/globals.css), `next-themes` (`^0.4.6`) |
| **UI Component Layer** | 10 primitives under `src/components/ui/`, 28 customer modules, shop & admin portals, `lucide-react` (`^1.80.0`), `sonner` (`^2.0.7`) |
| **Routing Surface** | `56` `page.tsx` App Router pages; `101` `route.ts` API endpoints under `src/app/api/` |
| **Service & Domain Logic** | `26` server-only service modules (`src/services/*.service.ts`), `17` modular domain folders under `src/lib/`, `2` custom hooks (`src/hooks/`) |
| **3D Visualization** | Direct imperative `three` (`^0.187.0`) via dynamic import (`next/dynamic(..., { ssr: false })`) in [pc-3d-visualizer.tsx](file:///d:/My%20Project/BuildMyRig/src/components/three/pc-3d-visualizer.tsx) & [pc-3d-canvas.tsx](file:///d:/My%20Project/BuildMyRig/src/components/three/pc-3d-canvas.tsx), plus [pc-2d-fallback.tsx](file:///d:/My%20Project/BuildMyRig/src/components/three/pc-2d-fallback.tsx) |
| **Installed Unused Packages** | `react-hook-form` (`0` imports), `@hookform/resolvers` (`0` imports), `zustand` (`0` imports) |

---

## 3. Existing Visual Identity & Design Language (`BuildMyRig` vs. `NukePC`)

| Design Dimension | BuildMyRig Current Implementation | NukePC Target Reference | Fidelity Gap |
| :--- | :--- | :--- | :--- |
| **Theme Polarity** | Light-default clinical SaaS palette (`--color-bg: #f8fafc`, `--color-surface: #ffffff`); dark mode is opt-in secondary toggle (`#090d16` / `#111827`). | Intentional **Obsidian Dark (`#0b0b0b` / `#000000`) + Warm Frost (`#faf7f5`)** dual-polarity section cadence across `/` (`8,384 px` 10-band rhythm). | **High Gap** |
| **Brand Colors** | Corporate Blue `#1d4ed8` (`--color-primary`) + Teal `#0f766e` (`--color-accent`) on Slate borders (`#cbd5e1`). | **Nuke Flame Orange `#f05123` / `#ff5123`** + Ember `#d23327` glowing CTAs, rules, and dark contrast highlights. | **High Gap** |
| **Typography** | `Inter` (body) + `Space Grotesk` (display) + `JetBrains Mono` ([layout.tsx](file:///d:/My%20Project/BuildMyRig/src/app/layout.tsx)). Standard SaaS `rounded-lg` cards. | Bold hardware display typeface (`Fractul`, hero H1 `83.2px` at `-0.02em` desktop / `0.13 × vw` mobile) + Swiss neo-grotesque body (`Neue Haas`). | **High Gap** |
| **Surface & Shape Grammar** | Uniform `rounded-lg` / `rounded-xl` bordered boxes; generic 2×2 blue/teal square CSS monogram in [brand-mark.tsx](file:///d:/My%20Project/BuildMyRig/src/components/shared/brand-mark.tsx). | Signature **`clip-path` diagonal `.nk-cut` chamfers** (`0.5774` tan 30° corner bevels), `.nk-halftone` `9×9px` dot-matrix grids, `.nk-rule` orange fade lines, rounded glass pills in top bar. | **High Gap** |
| **Header Navigation** | Traditional top white/surface sticky bar (`lg:flex` 7 flat links, right search + bell + theme + Account pill). | Frosted dark glass floating center pill (`650×48px`, `backdrop-filter: blur(12px)`) over `#0b0b0b` sticky header, crisp white active pill, glowing orange primary CTA right (`Login`). | **High Gap** |
| **Mobile Navigation (`< 768px`)** | Flat 4-column docked strip (`Shops | Builder | Builds | Enquiries` in [customer-mobile-dock.tsx](file:///d:/My%20Project/BuildMyRig/src/components/customer/customer-mobile-dock.tsx)) + left hamburger `Sheet` drawer. | Curved translucent mobile bottom dock (`mnav-dock`) anchored by overhanging glowing orange **`+ BUILD NOW` (`66×66px`) circular FAB** that expands into a quick-intent sheet above the thumb zone, plus clean tablet drawer parity (fixing NukePC's tablet gap!). | **High Gap** |
| **Homepage Experience (`/` )** | Conservative card-based hero with search bar, generic `"How BuildMyRig Works"` steps, shop cards, and category pills ([page.tsx](file:///d:/My%20Project/BuildMyRig/src/app/%28customer%29/page.tsx)). | Statement dark hero (`100svh - 72px`) with radial ember glow cutout + dual CTAs, interactive **Explore PCs by What You Do** workload selector cards (with software/game app icons), process showcase, interactive **On-Page 3D Rig Showcase** (`Power on the build`), video/community showcase, interactive `How It Works` accordion, multi-stage timeline preview, and FAQ. | **Critical Gap** |
| **3D PC Experience** | Procedural Three.js box meshes isolated exclusively to [/visualizer](file:///d:/My%20Project/BuildMyRig/src/app/%28customer%29/visualizer/page.tsx) (using plain slate/sky hex boxes in [pc-3d-canvas.tsx](file:///d:/My%20Project/BuildMyRig/src/components/three/pc-3d-canvas.tsx)). | Interactive 3D desktop rig showcase (`nukepc-build-v2.glb` / Three.js) embedded directly on `/` ("Inside a Build") with dormant click-to-load `0%` frame, pulsing orange Play orb, clickable numbered `1–5` hardware hotspots, camera focus easing, and glass/lighting fidelity. | **High Gap** |
| **Motion & Choreography** | `0` animation library imports (`gsap`, `framer-motion`, `motion`, `lenis` absent). Only `transition-colors`, `animate-spin`, and `prefers-reduced-motion` reset. | GSAP `3.12.5` ScrollTrigger + hero stagger + Web Animations API + `71` CSS `@keyframes` (`pc-float`, magnetic specular button sheen `pf-sheen`, tab transitions). | **Critical Gap** |
| **Image Delivery** | `0` imports of `next/image`; **`12` raw `<img>` tags** found across `src/app/(customer)/shops/[slug]/page.tsx` and 7 customer components. | `next/image` responsive optimization (`w=48..3840`, `webp`/`avif`) + high-res transparent studio product cutouts and workload badges. *(Note: must preserve NukePC visual quality while avoiding NukePC's own CLS `0.369` mistake.)* | **Medium-High Gap** |

---

## 4. What BuildMyRig Already Executes Exceptionally Well (Must Preserve 100%)

While NukePC sets the benchmark for **customer visual engagement, dark-mode industrial polish, motion choreography, and onboarding UX**, BuildMyRig already possesses a vastly superior **multi-vendor backend architecture and business domain engine**:

1. **Full Multi-Vendor Tenant Isolation (`shops`, `shop_members`, `shop_invitations`):** Enforced via PostgreSQL RLS (`0001`–`0021`) and server-side context resolution in [guards.ts](file:///d:/My%20Project/BuildMyRig/src/lib/auth/guards.ts).
2. **Three-Role Authentication & RBAC:** Strictly separated `CUSTOMER`, `SHOP_OWNER`, and `SUPER_ADMIN` portals with server-side approval gates (`PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED`).
3. **Zero Commercial Price Leakage (`price-guard.ts`):** Runtime enforcement in [price-guard.ts](file:///d:/My%20Project/BuildMyRig/src/lib/validation/price-guard.ts) blocking `19` restricted price/margin/quote keys (`price`, `selling_price`, `purchase_price`, `mrp`, `margin`, `quotation`, etc.) from ever reaching customer payloads or UI.
4. **Real Rule-Based Hardware Compatibility & PSU Calculator (`src/lib/compatibility/`):** Validates socket, chipset, RAM generation, wattage headroom, and cabinet clearances with `COMPATIBLE` / `INCOMPATIBLE` / `NEEDS_REVIEW` outputs.
5. **Interactive Shop-Scoped PC Builder & Saved Configurations (`/builder`, `/my-builds`, `/summary`):** Full CRUD against Postgres + optimistic inventory checks + snapshot persistence.
6. **Verified Honest WhatsApp Enquiry Workflow (`/enquiry`, `/my-enquiries`):** Generates prefilled Click-to-Chat links without falsely auto-marking delivery/read receipts ([message-builder.ts](file:///d:/My%20Project/BuildMyRig/src/lib/whatsapp/message-builder.ts)).
7. **Shop Inventory, Stock Reservations, Follow-ups, Reviews & Super Admin Analytics:** Complete B2B operational tooling tested across `29` Vitest suites (`120` tests) and `31` Playwright spec files.
