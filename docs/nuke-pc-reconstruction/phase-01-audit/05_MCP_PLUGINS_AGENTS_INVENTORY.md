# 05 — MCP Servers, Plugins & Custom Agents Inventory

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 1 — Antigravity Environment Audit

---

## 1. Configured Plugins (`C:\Users\Mujahith\.gemini\config\plugins\`)

Three plugins are installed and inspected on disk:

| Plugin Folder | Skills Count | Agents Count | Role in Environment |
| :--- | ---: | ---: | :--- |
| `coderabbit` | `5` | `2` (`autofix.md`, `code-reviewer.md`) | Automated code quality, security scan & PR feedback resolution |
| `supabase` | `2` | `0` | PostgreSQL schema, Auth, SSR, Storage, and RLS safety |
| `vercel-plugin` | `40` | `3` (`ai-architect.md`, `deployment-expert.md`, `performance-optimizer.md`) | Next.js performance, Vercel deployment, CDN caching, security & testing |

---

## 2. MCP Servers Inventory & Connectivity Audit

All configured MCP server definitions (`C:\Users\Mujahith\.gemini\antigravity\mcp\`) and live auth states were inspected directly:

| MCP Server | Tool Schemas on Disk | Runtime Connection Status | Auth Status | Capabilities & Potential Use in BuildMyRig |
| :--- | ---: | :--- | :--- | :--- |
| **`supabase_mcp`** | `36` lazy tools (`search_docs`, `list_tables`, `execute_sql`, `apply_migration`, `list_migrations`, `get_advisors`, `query_logs`, etc.) | **Live & Responsive** | **Authenticated / Connected** (`lcaavwhxeggboivzkhni` project previously linked & migrated) | Schema verification (`0001`–`0021`), security/performance advisor audits, type generation, log triage during backend/UI integration phases. |
| **`vercel-plugin_vercel`** | `302` JSON tool schemas on disk | **Live / Available** | **Connected** | Deployment verification, log & build inspection, environment checks, domain/preview debugging once staging visual changes deploy. |
| **`rea`** (Reverse Engineer Anything) | `274` JSON tool schemas on disk | **Live (`rea-agents` v`7.0.0` responded)** | **None Required (Local)** | Bundles static/dynamic analysis capabilities; `search_guidance` returned live guidance index (`"nukepc"` absent as built-in doc, confirming NukePC research belongs to user's `nukepc-reverse-engineering/` corpus). Note: Windows Smart App Control blocks `rea-windows-x64.node` native static analyzers cleanly bypassed by Playwright/Node tools. |
| **`coderabbit_coderabbit`** | `179` JSON tool schemas on disk | **Installed, Auth Blocked** | **Unauthenticated (`list_plugin_accounts` pending sign-in; `coderabbit auth status` -> signed out)** | Cannot run hosted or automated CLI CodeRabbit reviews until user signs in via Plugins Manager / `coderabbit auth login`. Documented as active pre-review blocker/risk for Phase 7. |

---

## 3. Custom & Built-In Subagents Inventory

| Agent Name | Source Type | System Capabilities | Recommended Role in Reconstruction |
| :--- | :--- | :--- | :--- |
| **`performance-optimizer`** | Plugin (`vercel-plugin/agents/performance-optimizer.md`) | CWV tuning, Next.js SSR/ISR caching, `next/image` optimization, bundle reduction, edge tuning | **High** — Essential for Phase 4–7 to guarantee Three.js (`three`), GSAP, `next/image` upgrades, and dark/light hero assets maintain `CLS = 0` and fast mobile LCP. |
| **`deployment-expert`** | Plugin (`vercel-plugin/agents/deployment-expert.md`) | Vercel CI/CD pipelines, preview URLs, rollback safety, env & build optimization | **Medium** — Used during final staging preview verification & rollout checks. |
| **`ai-architect`** | Plugin (`vercel-plugin/agents/ai-architect.md`) | Vercel AI SDK / agent workflows | **Low** — Not required unless conversational build recommendations are explicitly expanded to LLM features. |
| **`code-reviewer`** | Plugin (`coderabbit/agents/code-reviewer.md`) | CodeRabbit CLI local reviews & severity triage | **Blocked until auth** — Re-enable once user signs into CodeRabbit CLI/plugin. |
| **`autofix`** | Plugin (`coderabbit/agents/autofix.md`) | PR thread inspection & fix diff planning | **Blocked until auth** — Same auth prerequisite as `code-reviewer`. |
| **`browser`** | Built-in | Visual browser inspection, clicking, screenshots, viewport QA (`flash` model) | **High** — Visual verification of reconstructed homepage, builder, mobile dock (`390×844` / `320×568`), and 3D showcase. |
| **`research`** | Built-in | Read-only codebase & file exploration | **Medium** — Cross-checking NukePC REA evidence & codebase references cleanly. |
| **`image-generator`** | Built-in | Custom clean-room hardware artwork/mockups (Nano Banana) | **High** — Generate **100% original BuildMyRig hardware renders, category icons & transparent rig cutouts** without copying proprietary NukePC photos. |
| **`self`** | Built-in | Full-capability isolated execution | **Low / Selective** — Isolated parallel QA tasks if requested. |

---

## 4. Utilization Gaps Identified from Previous Stage 1–7 Build

Inspecting BuildMyRig's prior implementation against installed capabilities confirms the user's observation:
1. **`taste-skill`, `motionsites-web-builder`, `hallmark`, `ui-ux-pro-max`, `impeccable`, `design-system`** were never translated into BuildMyRig's UI styling (`tokens.css` uses default Tailwind Slate/Blue SaaS colors with `0` animation libraries and `0` custom geometry).
2. **`performance-optimizer` & `next/image`** rules were skipped in UI code (`12` raw `<img>` tags, `0` `next/image` usages).
3. **`image-generator`** was unused — `public/` contains only 4 SVGs (`favicon.svg`, `icon-192.svg`, `icon-512.svg`, `sw.js`) with zero studio rig cutouts or category visuals.
4. **`coderabbit` CLI/MCP** requires user authentication before it can participate in Phase 7 quality gates.
