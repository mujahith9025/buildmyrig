# 04 — Antigravity Skills Inventory

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** Phase 1 — Antigravity Development Environment Audit

---

## 1. Summary of Discovered Skills Across All Roots

Live inspection of the local Antigravity filesystem identified **104 skill directories** across **6 installation roots** (with `3` overlapping folder names across user vs. plugin/agent roots — `astryx`, `coderabbit-config`, `coderabbit-secure` — plus built-in swarm sub-skills sharing the `swarm` capability):

| Installation Root | Folder Path | Count on Disk | Scope |
| :--- | :--- | ---: | :--- |
| `user_config` | `C:\Users\Mujahith\.gemini\config\skills\` | `30` | User-global skills |
| `user_agents` | `C:\Users\Mujahith\.agents\skills\` | `9` | Cross-agent user skills (`astryx` overlaps `user_config`) |
| `builtin` | `C:\Users\Mujahith\.gemini\antigravity\builtin\skills\` | `18` | Built-in Antigravity system/orchestration skills |
| `plugin_coderabbit` | `C:\Users\Mujahith\.gemini\config\plugins\coderabbit\skills\` | `5` | CodeRabbit plugin (`coderabbit-config`, `coderabbit-secure` overlap `user_config`) |
| `plugin_supabase` | `C:\Users\Mujahith\.gemini\config\plugins\supabase\skills\` | `2` | Supabase plugin |
| `plugin_vercel` | `C:\Users\Mujahith\.gemini\config\plugins\vercel-plugin\skills\` | `40` | Vercel Next.js & platform plugin |
| **Total Directories** | **All 6 Roots** | **104** | **All directly verified on disk** |

> **Note on Missing Historical Reference:** `document_deliverables` mentioned in earlier environment templates does **not** exist in any of the 6 installed skill directories on this machine.

---

## 2. Grouped Inventory Table (Complete Operational Matrix)

| Skill Name | Category | Source / Scope | Purpose | Useful for BuildMyRig Reconstruction? | Applicable Phases |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `reverse-engineer-anything` | Reverse Engineering | `user_config` | Target RE & AgentEnv via REA | **Yes** — Read-only reference interpretation only (`nukepc-reverse-engineering/`) | Phase 1 |
| `awesome-design-md` | UI/UX & Brand Design | `user_config` | 134 brand `DESIGN.md` references | **Yes** — Grounding hardware/tech design system | Phase 2–3 |
| `taste-skill` (`design-taste-frontend`) | UI/UX & Brand Design | `user_config` | Anti-slop web engineering, layout rhythm, hero craft | **Yes (Core)** — Eliminate generic SaaS templates | Phase 2, 4, 5 |
| `hallmark` | UI/UX & Brand Design | `user_config` | Editorial design & `sloplint.mjs --render` visual checks | **Yes (Core)** — Layout/polish quality gating | Phase 3, 4, 7 |
| `impeccable` | UI/UX & Brand Design | `user_config` | Critique, `audit`, `document` tokens, `polish`, `harden`, `animate` | **Yes (Core)** — Token fidelity & micro-interaction QA | Phase 1, 2, 4, 5, 7 |
| `ui-ux-pro-max` | UI/UX & Brand Design | `user_agents` | Curated palettes, font pairings, UX rules, GSAP presets (`search.py`) | **Yes (Core)** — Palette contrast, font pairings & GSAP tuning | Phase 2, 3, 4, 5 |
| `design` | UI/UX & Brand Design | `user_agents` | Brand identity, banners, mockups, social photos, HTML slides | **Yes** — Marketing imagery / visual banner rules | Phase 2, 4 |
| `design-system` | UI/UX & Brand Design | `user_agents` | 3-layer tokens (`primitive -> semantic -> component`), scales | **Yes (Core)** — Rebuild `tokens.css` & dual polarity theme | Phase 2 |
| `brand` | UI/UX & Brand Design | `user_agents` | Brand voice, messaging frameworks, visual consistency | **Yes** — Ensure BuildMyRig original voice (zero NukePC copy) | Phase 2, 4 |
| `banner-design` | UI/UX & Brand Design | `user_agents` | Promotional banner & ad composition across 22 styles | **Selective** — Promo carousel & shop hero banners | Phase 4 |
| `astryx` | UI/UX & Design System | `user_config` & `user_agents` | Astryx CLI component/design system tooling | **Optional / Watch** — Do not override existing shadcn/Tailwind stack unless needed | Phase 3 |
| `ui-styling` | Frontend & UI Components | `user_agents` | shadcn/ui + Radix + Tailwind accessible UI composition | **Yes (Core)** — Maintain WCAG accessibility with new visuals | Phase 2, 4, 6 |
| `21st-ui-reference` | Frontend & UI Components | `user_config` | Reference-backed UI design patterns (`21st` CLI) | **Yes** — Component pattern benchmarks | Phase 2, 4 |
| `21st-ui-explore` | Frontend & UI Components | `user_config` | Multi-direction layout comparison | **Selective** — Exploration only when direction diverges | Phase 2 |
| `21st-ui-build` | Frontend & UI Components | `user_config` | Production UI implementation grounded in existing tokens | **Yes** — Section & component builds | Phase 4, 6 |
| `21st-ui-review` | Frontend & UI Components | `user_config` | UI/a11y/responsive audit | **Yes** — Pre-merge UI reviews | Phase 7 |
| `21st-cli-use` | Frontend & UI Components | `user_config` | Fetch/install components via `21st` CLI | **Selective** — Only if augmenting `components.json` patterns | Phase 4 |
| `21st-ai` | Frontend & UI Components | `user_config` | AI UI drafting & editing via CLI | **No** — Clean-room NukePC reconstruction takes precedence | N/A |
| `21st-design-sync`, `21st-registry`, `21st-video` | Frontend & Media Publishing | `user_config` | Publish themes/components/videos to 21st.dev | **No** — Unless user requests video/theme publishing | Optional post-launch |
| `motionsites-web-builder` | Frontend & Motion | `user_config` | Cinematic websites, hero framing, render screenshot loop | **Yes (Core)** — Hero/section storytelling & motion polish | Phase 4, 5 |
| `web-design-guidelines` | Frontend & Accessibility | `user_config` | Web Interface Guidelines compliance check | **Yes (Core)** — A11y, focus-visible, semantic validation | Phase 4, 7 |
| `generative_ui` | Frontend Visualization | `builtin` | Interactive HTML widgets & walkthrough artifacts | **Selective** — Architecture diagrams / design previews in reports | Phase 2, 3 |
| `slides` | Presentations | `user_agents` | Strategic HTML presentations | **No** | N/A |
| `img2threejs` | 3D Visualization | `user_config` | GLB modeling/PBR grimoire (`forge/` scripts blocked on Windows; `grimoire/` readable) | **Yes (Manual Grimoire Only)** — Three.js lighting/materials on `/` & `/visualizer` | Phase 5 |
| `react-best-practices` | Next.js Performance | `plugin_vercel` | 70 Next.js/React perf rules (waterfalls, bundle, dynamic imports) | **Yes (Core)** — Keep Three.js/GSAP chunks out of critical mobile JS | Phase 4, 5, 7 |
| `supabase` | Database & Backend | `plugin_supabase` | Supabase Auth, SSR, RLS, Storage, Edge Functions, logs | **Yes** — Guardrails when touching queries/profiles/storage | Phase 6, 7 |
| `supabase-postgres-best-practices` | Database & Backend | `plugin_supabase` | Postgres schema, indexes, RLS policy safety | **Yes** — Guardrails on any SQL/index/query checks | Phase 6, 7 |
| `playwright-cli` | QA & Browser Automation | `user_agents` | Browser automation, viewport screenshot & responsive checks (`0.1.25`) | **Yes (Core)** — Multi-viewport visual parity & E2E checks | Phase 1, 4, 5, 6, 7 |
| `verification` | QA & Full-Story Verification | `plugin_vercel` | End-to-end browser -> API -> data -> response check | **Yes (Core)** — Final cross-role verification | Phase 6, 7 |
| `code-review`, `coderabbit-review`, `autofix`, `coderabbit-autofix`, `coderabbit-config`, `coderabbit-secure`, `coderabbit-setup` | Code Review & Security | `user_config` & `plugin_coderabbit` | Automated CLI/MCP PR & local code review (**currently signed out**) | **Conditional** — Blocked until CodeRabbit CLI/MCP authenticated | Phase 7 (once signed in) |
| `ralph-code`, `gsd-new-project`, `gsd-discuss-phase`, `gsd-plan-phase`, `gsd-execute-phase`, `gsd-quick`, `gsd-progress`, `gsd-help` | Workflow Methodology | `user_config` | PRD/phase task execution & progress tracking | **Optional** — Programme already uses structured multi-phase specs | Optional |
| `run-workflow`, `automation`, `native_swarm*`, `swarm_*` (`6` skills) | Orchestration & Automation | `builtin` | Multi-agent parallel workflows, crons, `/swarm` board | **Selective** — Parallel verification only if explicitly triggered | Phase 7 |
| `ai-sdk`, `ai-gateway`, `build-agents`, `chat-sdk`, `eve`, `workflow`, `queues`, `daemons`, `create-a-backend`, `auth`, `bootstrap`, `botid`, `client-side-security`, `vercel-firewall`, `flags-sdk`, `vercel-flags`, `vercel-functions`, `vercel-schedules`, `vercel-services`, `vercel-storage`, `vercel-storage`, `vercel-connect`, `vercel-sandbox`, `offload-to-sandbox`, `cdn-caching`, `runtime-cache`, `custom-metrics`, `vercel-tracing`, `deployments-cicd`, `domains`, `env-vars`, `microfrontends`, `marketplace`, `is-agentic`, `routing-middleware`, `vercel-agent`, `vercel-cli`, `access-protected-vercel-deployment`, `knowledge-update` | Vercel Platform Suite (`39` additional skills) | `plugin_vercel` | Vercel deployment, caching, telemetry, security, CLI, and Next.js runtime ops | **Targeted** — Use `cdn-caching`, `vercel-cli`, `deployments-cicd`, `client-side-security`, `is-agentic`, `vercel-tracing`, `verification` during rollout & CSP/image hardening | Phase 6, 7 |
| `agy-customizations`, `antigravity_guide`, `conversations`, `mcp-app-development`, `migrate-agent-settings`, `migrate-workflows`, `permissioned-github`, `plugin`, `ui-plugin-navigation` | Antigravity Internals (`9` skills) | `builtin` | IDE/plugin/conversation/MCP tooling | **No** — Infrastructure maintenance only | N/A |

---

## 3. CLI Tooling Verification (Live Command Execution)

Verified active executables in PATH during Phase 1 inspection:
- `playwright-cli --version` -> **`0.1.25`** (Active)
- `21st` CLI -> Installed & accessible
- `astryx` CLI -> Installed & accessible
- `npx` -> Installed & accessible
- `coderabbit` / `cr` CLI -> Installed, **Signed Out** (`coderabbit auth status` -> unauthenticated)
- Node.js & Python -> Verified present and healthy in workspace environment (`npm`, `vitest`, `tsc`, `eslint`, `prettier`, `playwright` all ran without runtime failure)
