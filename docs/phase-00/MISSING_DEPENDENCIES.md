# Phase 00 – Missing Dependencies & Technical Risks

**Audit Date:** 2026-12-11  
**Project:** BuildMyRig  
**Note:** Per Phase 00 rules, **nothing has been installed, authenticated, or modified**.

---

## 1. Missing Development Dependencies & CLI Tools

### A. Critical for Phase 01+ Setup (Must Decide & Install Later)

| Dependency / Tool | Current State | Impact on BuildMyRig | Recommended Action (Post-Approval) |
| :--- | :--- | :--- | :--- |
| **BuildMyRig Project Scaffolding & `package.json`** | Missing (`d:\My Project\BuildMyRig\` currently contains `docs/phase-00/` only) | Cannot write, typecheck, lint, or test application code | Initialize Next.js, TypeScript, Tailwind CSS, Zod, Vitest, Playwright, and an isolated Git repo inside `d:\My Project\BuildMyRig\`. |
| **PostgreSQL + ORM CLI (`prisma` / `supabase`)** | `psql`, `supabase`, `prisma`, `docker` all missing | Cannot run local PostgreSQL, migrations, seed scripts, or RLS testing | Either install `supabase` CLI + `docker` (Docker Desktop) OR provision hosted Supabase/PostgreSQL + project-local `prisma`. |
| **Project-Local Test Runners (`vitest`, `@playwright/test`, `@axe-core/playwright`)** | Missing globally (`playwright-cli` `0.1.25` only) | Needed for unit tests (compatibility/PSU/commissions), E2E mobile flows, and WCAG AA accessibility gates | Install as `devDependencies` inside BuildMyRig `package.json`. |
| **Deployment CLI (`vercel` / `wrangler` / `docker`)** | All missing | Needed for preview/production deployment and edge config | Install `vercel` CLI (or configure GitHub Actions CI/CD via `gh`). |

### B. Optional / Quality-of-Life Dependencies

| Dependency / Tool | Current State | Benefit |
| :--- | :--- | :--- |
| **`pnpm`** | Missing | Faster monorepo workspace management if Customer App, Vendor Portal, Admin Console, and API share `@buildmyrig/shared` packages. |
| **Global `tsc` (`typescript`)** | Missing globally | Nice-to-have; project-local `npx tsc` inside `node_modules` is preferred anyway. |
| **`blender`** | Missing | Only needed if BuildMyRig authors/optimizes custom `.glb` PC case/component models locally (note `img2threejs` `forge/` also requires POSIX `fcntl` / WSL). |
| **WSL 2** | Not installed | Only needed if running Linux-only tools (`img2threejs/forge/`, `rea` Wakaru recovery, or Linux Docker containers without Hyper-V). |

---

## 2. Missing Plugins, MCP Servers & Pending Authentications

### A. Existing Tools Requiring User Authentication (Action Deferred)

| Tool | Current State | Unblocks |
| :--- | :--- | :--- |
| **CodeRabbit Plugin MCP (`coderabbit_coderabbit`)** | Waiting on user sign-in | Remote PR reviews, Deep Scan security/secrets triage, Verify E2E journeys. |
| **CodeRabbit CLI (`coderabbit` / `cr` `0.9.9`)** | Signed out (`coderabbit auth login` needed) | Local pre-commit AI code & security reviews. |
| **21st.dev CLI (`21st` `1.18.1`)** | Not logged in (`21st login` / `TWENTYFIRST_TOKEN`) | `21st search`, `21st get`, `21st generate`, `21st iterate` (`21st logo` works unauthenticated). |

### B. Recommended Marketplace Plugins / MCPs Not Yet Installed

| Plugin / MCP | Gap Addressed |
| :--- | :--- |
| **Supabase Plugin** (`antigravity-plugins-partners/plugin/supabase`) | Multi-vendor Postgres schema, RLS policies, Auth, and Storage management via MCP + skills. |
| **Context7 Plugin** (`antigravity-plugins-partners/plugin/context7`) | Live version-accurate docs for Next.js 15/16, React 19, Prisma, Three.js/R3F, Tailwind v4, Zod. |
| **Vercel Plugin** (`antigravity-plugins-partners/plugin/vercel-plugin`) | Deployment, environment variables, preview logs, and Next.js optimization. |
| **Cloudflare Plugin** (`antigravity-plugins-partners/plugin/cloudflare`) | CDN/WAF/R2 storage management if using Cloudflare + R2/S3. |
| **Unregistered Local MCPs (`@playwright/mcp`, `chrome-devtools-mcp`)** | Already installed in global `npm`, only needing `mcp_config.json` registration if desired alongside `rea` + `playwright-cli`. |

---

## 3. External Service & Domain Gaps for BuildMyRig

1. **WhatsApp Business Cloud API / BSP:** No WhatsApp plugin, MCP, or SDK exists in the environment. Requires Meta Business verification or BSP (Twilio / Interakt / Gupshup), webhook endpoint, and template approval.
2. **Multi-Vendor Payment & Split-Settlement:** NukePC used Zoho Payments + manual UTR bank transfer. Multi-vendor BuildMyRig must choose Razorpay Route / Cashfree / Stripe Connect (or marketplace escrow) + HMAC webhook verification + GST/commission ledger rules.
3. **Licensed Replacement Visual & 3D Assets:** Per `nukepc-reverse-engineering/11_assets/ASSET_USAGE_AND_RIGHTS.md`, NukePC's fonts (`Fractul`, `Neue Haas`), logos, celebrity/founder photos, software icons, and `nukepc-build-v2.glb` cannot be copied into BuildMyRig; original/open-licensed replacements are required.

---

## 4. Technical Risks Summary

| Risk | Severity | Details & Mitigation |
| :--- | :---: | :--- |
| **Root Git Repo Pollution (`d:\My Project`)** | **High** | `d:\My Project\.git` tracks deleted `RepairFirst AI/` files and sits above 4 independent nested `.git` repos + `nukepc-reverse-engineering/`. **Mitigation:** Create BuildMyRig in a clean isolated folder/repo (or resolve root `.git` explicitly with user approval first). |
| **Windows App Control Blocking `rea-windows-x64.node`** | **Medium** | Blocks `rea`'s static JS AST/bundle/HAR tools (`analyze_javascript_application`, `analyze_web_bundle`, `trace_web_source_location`, `inspect_web_network_capture`) and native Ghidra/Android inspectors. **Mitigation:** Use `rea` live browser/CDP tools (`capture_browser_scenario`, `observe_web_execution`, `compare_web_screenshots`, `verify_reconstruction`) + `playwright-cli` + Node/Python scripts. |
| **Multi-Vendor Data Isolation & Compatibility Race Conditions** | **High** | Multi-vendor inventory/price updates, coupon redemption, and concurrent stock locking need ACID DB transactions (`SELECT ... FOR UPDATE`) and strict tenant authorization (RLS + API RBAC), not client-side trust. |
| **Mobile-First 3D Performance & WebGL2 Compatibility** | **Medium** | NukePC's `GTAOPass` emitted ANGLE D3D11 warnings and heavy bundle sizes hurt mobile CWV. **Mitigation:** Use `EXT_meshopt_compression`, baked AO, lazy-loaded R3F canvas, and a lightweight 2D/spec fallback on constrained mobile connections. |
| **Node.js `v26.14.0` Compatibility Edge Cases** | **Low–Medium** | `Node v26.14.0` is very recent; verify compatibility with Prisma binary engines, Next.js build tooling, and Sharp/canvas packages during Phase 01 setup (or pin `.nvmrc` / compatible LTS if any native addon fails). |
| **`impeccable` & `gsd-*` Active Global Hooks** | **Low** | `hooks.json` and `.gemini/antigravity/settings.json` invoke `impeccable.cmd hook` and `gsd-*.js/*.sh` on file edits and shell commands. Useful for guardrails, but verify they don't slow down large multi-file scaffolding or flag `nukepc-reverse-engineering` references falsely. |
