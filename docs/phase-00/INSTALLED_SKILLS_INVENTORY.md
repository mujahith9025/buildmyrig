# Phase 00 – Installed Skills Inventory

**Audit Date:** 2026-12-11  
**Project:** BuildMyRig

---

## 1. Skill Discovery Summary

Antigravity discovers skills across multiple global and plugin directories (no workspace-local `.agents/skills/` directory exists in `d:\My Project`):

| Source Root | Path | Directory Count | Surfaced in Active Session |
| :--- | :--- | :---: | :---: |
| **Global Config Skills** | `C:\Users\Mujahith\.gemini\config\skills\` | 30 | 30 (All active) |
| **Global Agents Skills** | `C:\Users\Mujahith\.agents\skills\` | 9 | 9 (All active; `astryx` exists in both `.gemini/config/skills` and `.agents/skills`, with `.gemini/config/skills` taking precedence per Antigravity loading priority) |
| **CodeRabbit Plugin Skills** | `C:\Users\Mujahith\.gemini\config\plugins\coderabbit\skills\` | 5 | 5 (All active) |
| **Antigravity Built-in Skills** | `C:\Users\Mujahith\.gemini\antigravity\builtin\skills\` | 17 | 15 surfaced in prompt (`native_swarm`, `native_swarm_coordination`, `swarm_narrator` are internal/background swarm specs) |
| **Secondary GSD Skill Store** | `C:\Users\Mujahith\.gemini\antigravity\skills\` | 68 (`67` `gsd-*` + `ralph-code`) | Only `7` `gsd-*` + `ralph-code` (from `.gemini/config/skills/`) are currently surfaced; `60` additional `gsd-*` skills reside on disk in `.gemini/antigravity/skills/` |

---

## 2. Skills Grouped by Requested Development Category

> Note: Antigravity's installed skills are heavily concentrated in **UI/UX design, frontend engineering, reverse engineering, code review, and workflow/project automation**. Dedicated backend, database, and deployment skills are **not** installed locally and are noted clearly in their respective sections.

### Category 1: Reverse Engineering

| Skill Name | Scope / Path | Purpose & Main Capabilities | Relevant Dev Tasks | Useful for BuildMyRig? |
| :--- | :--- | :--- | :--- | :--- |
| `reverse-engineer-anything` | Global (`C:\Users\Mujahith\.gemini\config\skills\reverse-engineer-anything\SKILL.md`) | Drives REA MCP (`274` tools) to capture live web apps, export scripts, trace imports, inspect listeners, verify reconstruction coverage (`build_reconstruction_obligation_ledger`, `verify_reconstruction`). | Reference verification against `nukepc-reverse-engineering/` bundles; comparing BuildMyRig behavior against NukePC captures. | **Yes (High)** — Directly verifies reconstruction fidelity against `nukepc-reverse-engineering/` evidence. |

### Category 2: UI/UX Design

| Skill Name | Scope / Path | Purpose & Main Capabilities | Relevant Dev Tasks | Useful for BuildMyRig? |
| :--- | :--- | :--- | :--- | :--- |
| `ui-ux-pro-max` | Global (`C:\Users\Mujahith\.agents\skills\ui-ux-pro-max\SKILL.md`) | Searchable local UX intelligence (`search.py` CLI): 79 styles, 192 palettes, 74 font pairings, 119 UX guidelines, 105 icons, 17 GSAP presets, 25 chart types, 22 stacks. | Mobile-first layout hierarchy, PC builder UX patterns, accessible dashboards, color/typography pairing. | **Yes (High)** — Verified working with Python 3.11.9. |
| `impeccable` | Global (`C:\Users\Mujahith\.gemini\config\skills\impeccable\SKILL.md`) | Comprehensive UI design/audit/polish suite (`impeccable.cmd` v4.13.2 + active hooks) for hierarchy, typography, color, motion, UX copy, accessibility, responsive polish, and `DESIGN.md` tokens. | Fixing NukePC WCAG contrast/tablet-nav defects, polishing mobile-first PC configurator, vendor & admin dashboards. | **Yes (High)** — Active hooks also assist during UI writes. |
| `awesome-design-md` | Global (`C:\Users\Mujahith\.gemini\config\skills\awesome-design-md\SKILL.md`) | Library of 134 real-world brand `DESIGN.md` specifications and design tokens. | Establishing clean, non-generic `DESIGN.md` tokens for BuildMyRig customer app and vendor/admin portals. | **Yes (Medium)** — Good token reference alongside NukePC's extracted design system. |
| `design-system` | Global (`C:\Users\Mujahith\.agents\skills\design-system\SKILL.md`) | Three-layer token architecture (primitive → semantic → component), CSS variables, spacing/typography scales, component specs. | Standardizing design tokens shared across Customer App, Shop Owner Portal, and Admin Console. | **Yes (High)** |
| `design` | Global (`C:\Users\Mujahith\.agents\skills\design\SKILL.md`) | Full brand identity, logo/icon/banner generation specs, design tokens, mockups. | Creating original BuildMyRig brand assets (replacing copyrighted NukePC logos/icons). | **Yes (Medium)** |
| `brand` | Global (`C:\Users\Mujahith\.agents\skills\brand\SKILL.md`) | Brand voice, visual identity, messaging frameworks, and brand compliance. | Defining BuildMyRig multi-vendor marketplace brand voice and vendor onboarding assets. | **Yes (Low–Medium)** |
| `banner-design` | Global (`C:\Users\Mujahith\.agents\skills\banner-design\SKILL.md`) | Hero/promo/social banner direction across 22 styles. | Generating BuildMyRig promotional hero banners and campaign visuals. | **Yes (Low–Medium)** |
| `21st-ui-reference` | Global (`C:\Users\Mujahith\.gemini\config\skills\21st-ui-reference\SKILL.md`) | Evidence-first UI pattern research on 21st.dev before designing screens/sections. | Researching multi-step configurators, vendor tables, checkout drawers, and mobile docks. | **Yes (Medium)** — Uses `21st` CLI (search works best logged in / check CLI). |
| `21st-ui-explore` | Global (`C:\Users\Mujahith\.gemini\config\skills\21st-ui-explore\SKILL.md`) | Compares multiple UI directions before committing to a layout. | Exploring alternative mobile-first PC configurator layouts. | **Yes (Medium)** |
| `21st-ui-review` | Global (`C:\Users\Mujahith\.gemini\config\skills\21st-ui-review\SKILL.md`) | Audits existing UI against design context, accessibility, and responsive rules. | Reviewing BuildMyRig UI components pre-release. | **Yes (High)** |
| `21st-design-sync` | Global (`C:\Users\Mujahith\.gemini\config\skills\21st-design-sync\SKILL.md`) | Publishes local Tailwind/CSS variables to 21st.dev as a shareable theme. | Publishing themes externally (not needed for core BuildMyRig delivery). | **No** (Optional/external sharing) |
| `gsd-ui-phase` / `gsd-ui-review` / `gsd-sketch` | Global (`C:\Users\Mujahith\.gemini\antigravity\skills\gsd-*`, unsurfaced) | GSD UI contract generation (`UI-SPEC.md`), 6-pillar UI audit, and throwaway HTML sketching. | Structured UI spec and post-build UI audit if surfaced/enabled. | **Optional** (Resides in secondary `.gemini/antigravity/skills/` store) |

### Category 3: Frontend Development

| Skill Name | Scope / Path | Purpose & Main Capabilities | Relevant Dev Tasks | Useful for BuildMyRig? |
| :--- | :--- | :--- | :--- | :--- |
| `ui-styling` | Global (`C:\Users\Mujahith\.agents\skills\ui-styling\SKILL.md`) | Accessible UI implementation with `shadcn/ui` (Radix UI + Tailwind CSS), responsive layouts, dark/light themes, dialogs/drawers/tables. | Implementing mobile-first storefront, bottom sheets, compatibility drawers, vendor & admin data tables. | **Yes (High)** |
| `design-taste-frontend` (`taste-skill`) | Global (`C:\Users\Mujahith\.gemini\config\skills\taste-skill\SKILL.md`) | Anti-slop frontend builder enforcing typography, spacing, real product UI, hero entrance, micro-interactions, and browser check gate. | Building the BuildMyRig customer landing page, PC configurator, and prebuilt catalog pages. | **Yes (High)** |
| `hallmark` | Global (`C:\Users\Mujahith\.gemini\config\skills\hallmark\SKILL.md`) | Quality-gated page builder with `sloplint.mjs --render` visual verification. | Building new BuildMyRig storefronts/pages with automated render linting. | **Yes (High)** |
| `21st-ui-build` | Global (`C:\Users\Mujahith\.gemini\config\skills\21st-ui-build\SKILL.md`) | Builds production UI grounded in project design tokens and 21st references. | Implementing storefront pages, product cards, and dashboard panels. | **Yes (High)** |
| `21st-cli-use` | Global (`C:\Users\Mujahith\.gemini\config\skills\21st-cli-use\SKILL.md`) | Searches and installs components/themes from 21st.dev via `21st` CLI (`@21st-dev/cli`). | Fetching starter UI primitives/components when `components.json` is present. | **Yes (Medium)** — CLI installed (`1.18.1`), currently logged out. |
| `21st-ai` | Global (`C:\Users\Mujahith\.gemini\config\skills\21st-ai\SKILL.md`) | Generates and iterates UI sketches via `21st generate` / `21st iterate`. | Rapidly prototyping new sections/dashboards (requires `21st login` + credits). | **Optional** (Requires `21st` login) |
| `21st-registry` | Global (`C:\Users\Mujahith\.gemini\config\skills\21st-registry\SKILL.md`) | Publishes/manages React components and themes on 21st.dev. | Team component registry publishing (not required for BuildMyRig app build). | **No** |
| `astryx` | Global (`.gemini/config/skills/astryx/` & `.agents/skills/astryx/`) | Design system CLI (`@astryxdesign/cli` v`0.7.21`) for `@astryxdesign` components, hooks, themes, and templates. | Alternative component library if `@astryxdesign` packages are adopted. | **Optional** (Likely stick to Tailwind + shadcn/ui per NukePC stack) |
| `motionsites-web-builder` | Global (`C:\Users\Mujahith\.gemini\config\skills\motionsites-web-builder\SKILL.md`) | Builds cinematic landing pages and hero sections with MotionSites patterns and screenshot verification. | Crafting high-impact hero/showcase sections for BuildMyRig. | **Yes (Medium)** |
| `web-design-guidelines` | Global (`C:\Users\Mujahith\.gemini\config\skills\web-design-guidelines\SKILL.md`) | Audits UI code against Web Interface Guidelines (accessibility, focus, semantic HTML, motion, UX). | Pre-release accessibility & responsive compliance checks. | **Yes (High)** |
| `mcp-app-development` | Built-in (`C:\Users\Mujahith\.gemini\antigravity\builtin\skills\mcp-app-development\SKILL.md`) | Builds interactive UI extensions for Antigravity MCP servers. | Not applicable to BuildMyRig product UI. | **No** |

### Category 4: Backend Development

*No dedicated backend framework skill (e.g., Next.js Route Handlers, Fastify, NestJS, Express, or WhatsApp Cloud API) is installed globally or locally.*

| Skill Name | Scope / Path | Purpose & Main Capabilities | Relevant Dev Tasks | Useful for BuildMyRig? |
| :--- | :--- | :--- | :--- | :--- |
| `gsd-ai-integration-phase` | Global (`.gemini/antigravity/skills/`, unsurfaced) | Creates `AI-SPEC.md` design contracts for AI features. | Optional if BuildMyRig adds AI build recommendation endpoints. | **Optional** |
| `gsd-execute-phase` / `ralph-code` | Global (`.gemini/config/skills/`) | General structured task/PRD execution loops applicable to backend APIs, compatibility engine, and webhooks. | Implementing REST/webhook endpoints in structured phases. | **Yes (Workflow support only)** |

### Category 5: Database Development

*No dedicated database skill (PostgreSQL, Prisma, Drizzle, or Supabase) is currently installed.*

| Status | Gap Note |
| :--- | :--- |
| **Missing Category** | Neither a Supabase skill/plugin nor a PostgreSQL/Prisma schema skill is installed. Marketplace search or manual TypeScript/Prisma/Supabase best-practice implementation will be required in Phase 01+. |

### Category 6: Automation (Workflow, Planning & Task Orchestration)

| Skill Name | Scope / Path | Purpose & Main Capabilities | Relevant Dev Tasks | Useful for BuildMyRig? |
| :--- | :--- | :--- | :--- | :--- |
| `gsd-new-project` | Global (`C:\Users\Mujahith\.gemini\config\skills\gsd-new-project\SKILL.md`) | Initializes structured project context (`PROJECT.md`, requirements, roadmap). | Phase 01 BuildMyRig project specification & architecture kickoff. | **Yes (High)** |
| `gsd-discuss-phase` | Global (`C:\Users\Mujahith\.gemini\config\skills\gsd-discuss-phase\SKILL.md`) | Adaptive questioning to resolve phase design decisions before planning. | Clarifying multi-vendor commissions, WhatsApp flows, and payment rules. | **Yes (High)** |
| `gsd-plan-phase` | Global (`C:\Users\Mujahith\.gemini\config\skills\gsd-plan-phase\SKILL.md`) | Creates verified `PLAN.md` phase execution plans. | Planning each BuildMyRig build phase (DB, API, Builder, Vendor/Admin UI). | **Yes (High)** |
| `gsd-execute-phase` | Global (`C:\Users\Mujahith\.gemini\config\skills\gsd-execute-phase\SKILL.md`) | Wave-based parallel phase execution. | Executing multi-module BuildMyRig milestones cleanly. | **Yes (High)** |
| `gsd-progress` | Global (`C:\Users\Mujahith\.gemini\config\skills\gsd-progress\SKILL.md`) | Situational progress tracker and next-step dispatcher. | Tracking progress across the 15+ BuildMyRig stages. | **Yes (High)** |
| `gsd-quick` | Global (`C:\Users\Mujahith\.gemini\config\skills\gsd-quick\SKILL.md`) | Fast-track single-task execution with atomic commits. | Small isolated fixes/tasks during BuildMyRig buildout. | **Yes (Medium)** |
| `gsd-help` | Global (`C:\Users\Mujahith\.gemini\config\skills\gsd-help\SKILL.md`) | Reference guide for GSD commands and workflows. | Onboarding/command reference. | **Yes (Low)** |
| `ralph-code` | Global (`C:\Users\Mujahith\.gemini\config\skills\ralph-code\SKILL.md`) | PRD-driven bounded autonomous iteration (`prd.json` + `progress.txt`). | Converting BuildMyRig feature specs into tracked user stories. | **Yes (Medium)** |
| `run-workflow` | Built-in (`C:\Users\Mujahith\.gemini\antigravity\builtin\skills\run-workflow\SKILL.md`) | Dynamic Python workflow scripts (`agent`, `parallel`, `pipeline`, `phase`) for multi-file fan-out. | Parallelizing audits, test generation, or multi-page scaffolding. | **Yes (Medium)** |
| `automation` | Built-in (`C:\Users\Mujahith\.gemini\antigravity\builtin\skills\automation\SKILL.md`) | Designs recurring scheduled background tasks (`/automation`). | Not needed for BuildMyRig product code (IDE automation only). | **No** |
| `permissioned-github` | Built-in (`C:\Users\Mujahith\.gemini\antigravity\builtin\skills\permissioned-github\SKILL.md`) | Guidelines for GitHub CLI (`gh`) operations and permission escalation. | Creating BuildMyRig repo, PRs, and CI workflows via `gh`. | **Yes (Medium)** |
| `conversations` / `plugin` / `agy-customizations` / `antigravity_guide` / `migrate-agent-settings` / `migrate-workflows` / `ui-plugin-navigation` | Built-in (`C:\Users\Mujahith\.gemini\antigravity\builtin\skills\`) | Antigravity platform management, conversation HTTP API, plugin authoring, migration, and sidecar navigation. | Environment management only; not BuildMyRig domain dev. | **No** |
| `native_swarm` / `native_swarm_coordination` / `swarm_monitor` / `swarm_narrator` / `swarm_pane` | Built-in (`C:\Users\Mujahith\.gemini\antigravity\builtin\skills\`) | Multi-agent `/swarm` board coordination protocols. | Only used if user explicitly invokes `/swarm`. | **Optional** |
| Unsurfaced `gsd-*` suite (60 additional dirs) | Global (`C:\Users\Mujahith\.gemini\antigravity\skills\`) | Includes `gsd-autonomous`, `gsd-debug`, `gsd-map-codebase`, `gsd-ship`, `gsd-workstreams`, `gsd-workspace`, etc. | Additional GSD lifecycle helpers (currently unsurfaced from `.gemini/config/skills/`). | **Optional** |

### Category 7: Testing

| Skill Name | Scope / Path | Purpose & Main Capabilities | Relevant Dev Tasks | Useful for BuildMyRig? |
| :--- | :--- | :--- | :--- | :--- |
| `playwright-cli` | Global (`C:\Users\Mujahith\.agents\skills\playwright-cli\SKILL.md`) | Drives `@playwright/cli` (`0.1.25`) for headless/headed browser automation, screenshots, DOM probing, responsive checks, and Playwright test authoring. | Mobile-first viewport testing (`375×812`, `390×844`, `768×1024`, `1440×900`), PC configurator E2E flows, cart/checkout/WhatsApp CTA verification. | **Yes (High)** — Verified working in workspace (`.playwright-cli/`). |
| `gsd-add-tests` / `gsd-verify-work` / `gsd-audit-uat` / `gsd-validate-phase` | Global (`.gemini/antigravity/skills/`, unsurfaced) | Generates UAT-driven tests and verifies phase acceptance criteria. | Structured UAT & Nyquist validation if surfaced. | **Optional** |

### Category 8: Security

| Skill Name | Scope / Path | Purpose & Main Capabilities | Relevant Dev Tasks | Useful for BuildMyRig? |
| :--- | :--- | :--- | :--- | :--- |
| `coderabbit-secure` | Global (`.gemini/config/skills/coderabbit-secure/`) & Plugin (`plugins/coderabbit/skills/coderabbit-secure/`) | Triages CodeRabbit Deep Scan vulnerability & secret findings, prioritizes fixes, drafts tickets, manages Security Learnings via hosted MCP. | Auditing BuildMyRig auth/JWT/RBAC, multi-vendor tenant isolation, payment webhook HMAC checks, and secret hygiene. | **Yes (High)** *(Requires CodeRabbit MCP sign-in + paid/eligible plan for Deep Scan)* |
| `gsd-secure-phase` | Global (`.gemini/antigravity/skills/`, unsurfaced) | Retroactive threat-mitigation verification for completed phases. | Optional phase-end security checklist. | **Optional** |

### Category 9: Code Review

| Skill Name | Scope / Path | Purpose & Main Capabilities | Relevant Dev Tasks | Useful for BuildMyRig? |
| :--- | :--- | :--- | :--- | :--- |
| `code-review` | Plugin (`C:\Users\Mujahith\.gemini\config\plugins\coderabbit\skills\code-review\SKILL.md`) | Runs local `coderabbit` / `cr` CLI (`0.9.9`) reviews on committed/uncommitted diffs and retrieves PR fix prompts. | Pre-commit and pre-PR code quality, bug, and security reviews. | **Yes (High)** *(Requires `coderabbit auth login`)* |
| `coderabbit-review` | Global (`C:\Users\Mujahith\.gemini\config\skills\coderabbit-review\SKILL.md`) | CodeRabbit local & PR review workflow with independently validated fix application. | Iterative review-and-fix cycles per BuildMyRig milestone. | **Yes (High)** |
| `autofix` | Plugin (`C:\Users\Mujahith\.gemini\config\plugins\coderabbit\skills\autofix\SKILL.md`) | Safely reviews and applies CodeRabbit GitHub PR thread feedback with per-change approval. | Resolving PR review comments on BuildMyRig GitHub PRs. | **Yes (Medium)** |
| `coderabbit-autofix` | Global (`C:\Users\Mujahith\.gemini\config\skills\coderabbit-autofix\SKILL.md`) | Applies fixes from saved CodeRabbit findings or PR feedback. | Addressing saved CLI/PR review findings. | **Yes (Medium)** |
| `coderabbit-config` | Global (`.gemini/config/skills/coderabbit-config/`) & Plugin (`plugins/coderabbit/skills/coderabbit-config/`) | Configures `.coderabbit.yaml` path instructions, review style, and repository settings. | Setting BuildMyRig monorepo/Next.js/Prisma review rules in `.coderabbit.yaml`. | **Yes (Medium)** |
| `coderabbit-setup` | Plugin (`C:\Users\Mujahith\.gemini\config\plugins\coderabbit\skills\coderabbit-setup\SKILL.md`) | Onboards and diagnoses CodeRabbit CLI + MCP authentication. | Enabling CodeRabbit CLI and MCP when user approves sign-in. | **Yes (Setup prerequisite)** |
| `gsd-code-review` | Global (`.gemini/antigravity/skills/`, unsurfaced) | GSD phase source-file review skill. | Optional alternative when CodeRabbit is offline. | **Optional** |

### Category 10: Deployment

*No dedicated deployment skill (Vercel, Cloudflare, AWS ECS, Docker, or GitHub Actions CI/CD) is installed.*

| Status | Gap Note |
| :--- | :--- |
| **Missing Category** | No deployment skill or plugin (e.g., Vercel, Cloudflare, Supabase Edge) is installed. Deployment will rely on standard platform configs + Marketplace plugins or CLIs installed in later phases. |

### Category 11: Documentation

| Skill Name | Scope / Path | Purpose & Main Capabilities | Relevant Dev Tasks | Useful for BuildMyRig? |
| :--- | :--- | :--- | :--- | :--- |
| `slides` | Global (`C:\Users\Mujahith\.agents\skills\slides\SKILL.md`) | Creates strategic HTML presentations with Chart.js, design tokens, and responsive slide layouts. | Stakeholder/vendor pitch decks or architecture walkthrough slides. | **Yes (Low)** |
| `generative_ui` | Built-in (`C:\Users\Mujahith\.gemini\antigravity\builtin\skills\generative_ui\SKILL.md`) | Renders interactive HTML widgets/diagrams inline in chat or artifacts. | Visualizing BuildMyRig DB schemas, compatibility graphs, or flowcharts during planning. | **Yes (Medium)** |
| `gsd-docs-update` / `gsd-milestone-summary` / `gsd-ingest-docs` | Global (`.gemini/antigravity/skills/`, unsurfaced) | Generates/syncs repo docs against codebase and ingests existing PRDs/specs. | Ingesting `nukepc-reverse-engineering/` specs into `.planning/` if GSD is used. | **Optional** |

### Category 12: Advanced Visualization (3D / WebGL / Video)

| Skill Name | Scope / Path | Purpose & Main Capabilities | Relevant Dev Tasks | Useful for BuildMyRig? |
| :--- | :--- | :--- | :--- | :--- |
| `img2threejs` | Global (`C:\Users\Mujahith\.gemini\config\skills\img2threejs\SKILL.md`) | Reference-to-GLB workflow (`forge/`) plus procedural animation-ready Three.js modeling specs (`grimoire/`). | `grimoire/` PBR/Three.js material & procedural component guidelines for interactive 3D PC builder view. **Note:** `forge/` Python scripts fail on native Windows (`fcntl` missing, `blender` missing). | **Partial** (`grimoire/` usable; `forge/` blocked on Windows) |
| `21st-video` | Global (`C:\Users\Mujahith\.gemini\config\skills\21st-video\SKILL.md`) | Creates/edits Remotion product/launch videos via 21st video MCP tools. | Product launch/demo videos (**blocked until 21st MCP server is installed**). | **No / Blocked** (Requires 21st MCP server) |
