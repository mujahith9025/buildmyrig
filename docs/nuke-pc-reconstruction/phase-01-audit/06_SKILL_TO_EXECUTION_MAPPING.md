# 06 — Skill, Tool & Agent to Reconstruction Execution Mapping

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 1 — Execution Mapping & Governance Blueprint

---

## 1. Objective

Map every verified Antigravity skill, MCP server, CLI binary, and custom agent to specific phases of the **Build My Rig Reconstruction Programme** so that downstream engineering never reverts to generic AI boilerplate UI, omits performance/image discipline, or bypasses existing Supabase/Next.js safety controls.

---

## 2. Phase-by-Phase Execution Matrix

| Reconstruction Focus | Primary Active Skills | Active MCPs / CLIs / Subagents | Mandatory Exit Gates & Verification |
| :--- | :--- | :--- | :--- |
| **Phase 1 — Project, REA & Environment Audit** *(Current Phase)* | `reverse-engineer-anything` *(reference read-only rules)* | `rea`, `supabase_mcp`, `vercel-plugin_vercel`, `playwright-cli` | All 10 deliverables authored under `docs/nuke-pc-reconstruction/phase-01-audit/`; zero source/schema mutations; full baseline test checks recorded. |
| **Phase 2 — Brand Identity & Dual-Polarity Design System (`tokens.css` & Theme Engine)** | `design-system`, `awesome-design-md`, `ui-ux-pro-max`, `brand`, `taste-skill`, `impeccable` | `ui-ux-pro-max/scripts/search.py`, `impeccable` (`document`/`audit`) | Obsidian Dark (`#0b0b0b`/`#000000`) + Warm Frost (`#faf7f5`) + Ember Orange (`#f05123`/`#ff5123`) tokens validated for WCAG AA contrast; `.nk-cut` chamfer, `.nk-halftone`, `.nk-rule` utility tokens defined; original BuildMyRig SVG wordmark created (zero NukePC assets/copy); explicit font licensing check completed. |
| **Phase 3 — Navigation Shell, Mobile Dock & Tablet Parity** | `impeccable`, `ui-styling`, `web-design-guidelines`, `taste-skill`, `21st-ui-reference` | `playwright-cli` (`0.1.25`), `browser` subagent | Sticky dark glass center pill nav on desktop (`>=1100px`), overhanging glowing `+ BUILD NOW` mobile bottom dock (`<640px`), AND **full tablet drawer/nav parity across `640px–1099px`** (eliminating NukePC `DEF-01` & `DEF-02`), preserving `>=44×44px` tap targets. |
| **Phase 4 — Homepage, Storytelling Cadence & Visual Assets** | `motionsites-web-builder`, `taste-skill`, `hallmark`, `21st-ui-build`, `banner-design`, `design`, `react-best-practices` | `image-generator` subagent, `hallmark` (`sloplint.mjs --render`), `performance-optimizer` subagent | Clean-room original transparent rig cutouts & workload icons in `public/` rendered via `next/image` (eliminating `12` legacy `<img>` tags on customer storefront); alternating Dark/Frost sections (`Hero -> Explore by What You Do -> Shop Trust Process -> Interactive 3D -> How It Works -> FAQ -> Footer`); zero pricing exposure (`price-guard.ts`). |
| **Phase 5 — Motion Design, GSAP Choreography & Interactive 3D Integration** | `motionsites-web-builder`, `impeccable` (`animate`), `ui-ux-pro-max`, `img2threejs` (`grimoire/` spec reference), `react-best-practices` | `performance-optimizer` subagent, `playwright-cli` | Install & isolate motion library (`gsap` or `motion` scoped cleanly behind dynamic client boundaries); strict `prefers-reduced-motion: reduce` parity; upgrade `pc-3d-visualizer.tsx` & embed on `/` with dormant click-to-load `Power on the build`, clickable `1–5` hardware hotspots, camera easing, and `>=1` light-mode GPU guard on mobile. |
| **Phase 6 — Customer Builder, Shops, Catalogue, Enquiries & Portal Cohesiveness** | `ui-styling`, `21st-ui-build`, `supabase`, `supabase-postgres-best-practices`, `client-side-security`, `verification` | `supabase_mcp`, `browser` subagent | Skin `/shops`, `/components`, `/builder`, `/my-builds`, `/compare`, `/psu-calculator`, `/summary`, `/enquiry`, `/my-enquiries`, `/shop/*`, `/admin/*` consistently onto the upgraded token & card grammar without altering any multi-vendor RLS policies, RBAC boundaries, compatibility rules, or WhatsApp truthfulness checks. |
| **Phase 7 — Cross-Device Visual QA, Performance, Security & Production Verification** | `playwright-cli`, `hallmark`, `21st-ui-review`, `web-design-guidelines`, `impeccable` (`polish`/`harden`), `cdn-caching`, `verification`, `code-review` *(if signed in)* | `vercel-plugin_vercel`, `browser` subagent, `deployment-expert`, `performance-optimizer`, Playwright Chromium Suite (`320×568`..`1920×1080`) | `npm run format:check`, `typecheck`, `lint`, `vitest run` (`120+`), `next build`, full Playwright E2E + Axe WCAG 2.2 AA (`0` critical/serious), `CLS <= 0.05`, unused deps pruned (`react-hook-form`, `@hookform/resolvers`, `zustand` reviewed cleanly), preview verification. |

---

## 3. Guardrails on Overlapping & Blocked Tools

1. **Duplicate Skills:** Where `user_config` and `user_agents` / plugins overlap (`astryx`, `coderabbit-config`, `coderabbit-secure`), standardize strictly on shadcn/ui + Tailwind v4 CSS variables (`design-system` + `ui-styling`) rather than introducing a conflicting Astryx component framework.
2. **CodeRabbit Auth Prerequisite:** Do not claim automated `coderabbit` CLI/MCP review completion in later phases unless `coderabbit auth status` confirms an authenticated session; until then, supplement manual review with ESLint, TypeScript, Playwright security tests, and `web-design-guidelines`.
3. **img2threejs Windows Constraint:** Use `img2threejs/grimoire/` PBR & lighting guidance manually; never rely on POSIX-dependent `forge/` Python scripts on Windows.
4. **CSP & Image Optimization Synergy:** Adding `next/image` requires maintaining `next.config.ts` strict `images.remotePatterns` (`https://*.supabase.co`) and keeping `Content-Security-Policy` aligned if external font styles (e.g., `next/font/google`) are swapped in locally self-hosted via Next.js.
