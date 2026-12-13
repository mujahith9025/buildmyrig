# Phase 00 – Plugin & Integration Audit

**Audit Date:** 2026-12-11  
**Project:** BuildMyRig

---

## 1. Installed Antigravity Plugins

| Plugin Name | Marketplace ID | Version | Install Path | Status | Components Bundled |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CodeRabbit** (`coderabbit`) | `antigravity-plugins-partners/plugin/coderabbit` | `1.3.4-agy.ee8575e8` | `C:\Users\Mujahith\.gemini\config\plugins\coderabbit\` | **Installed — Requires Sign-In** | `5` skills (`autofix`, `code-review`, `coderabbit-config`, `coderabbit-secure`, `coderabbit-setup`), `2` subagents (`autofix`, `code-reviewer`), `1` MCP server (`https://mcp.coderabbit.ai/`), slash commands (`/coderabbit:review`, `/setup`) |

No other Antigravity plugins are currently installed in `C:\Users\Mujahith\.gemini\config\plugins\`.

---

## 2. Authentication & Readiness Audit of Integrations

| Integration / Service | Mechanism | Current Auth / State | Usable Directly? | User Action Required (Not Executed in Phase 00) |
| :--- | :--- | :--- | :---: | :--- |
| **REA (`rea-agents` v`7.0.0`)** | Local stdio MCP server | Connected; no login required | **Yes (Direct)** | None for browser/web/reconstruction tools (static JS `.node` tools blocked by Windows policy). |
| **GitHub CLI (`gh` v`2.103.0`)** | System CLI | **Authenticated** as `mujahith9025` (`https`, scopes: `gist`, `read:org`, `repo`, `workflow`) | **Yes (Direct)** | None for existing scopes; remote repo creation/push requires user approval at project setup. |
| **Playwright CLI (`0.1.25`)** | Global npm CLI + Chrome `158` | No auth required | **Yes (Direct)** | None. |
| **UI UX Pro Max CLI (`2.15.0`)** | Global npm + Python `3.11.9` | Local searchable DB; no auth required | **Yes (Direct)** | None. |
| **Impeccable (`4.13.2`) & Hallmark (`2.0.0`)** | Skill scripts + `hooks.json` | Local Node scripts; no auth required | **Yes (Direct)** | None. |
| **Astryx CLI (`0.7.21`)** | Global npm CLI | Local/public registry; no auth required | **Yes (Direct)** | None (only needed if adopting `@astryxdesign`). |
| **CodeRabbit MCP (`coderabbit_coderabbit`)** | Plugin hosted MCP | **Signed out / Waiting on sign-in** | **No** | User sign-in via CodeRabbit plugin card + GitHub org/repo authorization. |
| **CodeRabbit CLI (`coderabbit` / `cr` `0.9.9`)** | Local executable | **Signed out** (`Status: signed out`) | **No** | User runs `coderabbit auth login` when ready for local AI code reviews. |
| **21st.dev CLI (`@21st-dev/cli` `1.18.1`)** | Global npm CLI | **Not logged in** (`21st whoami` -> not logged in; `21st logo` works without login) | **Partial** (`logo` only) | User runs `21st login` or sets `TWENTYFIRST_TOKEN` for `21st generate`/`search`/`get`. |

---

## 3. Useful Marketplace Plugins Available (Not Installed — Do Not Install Without Approval)

Based on Antigravity's Marketplace catalog (`<featured_plugins>`), the following official/partner plugins directly address gaps in BuildMyRig's current environment:

| Marketplace Plugin ID | Purpose for BuildMyRig |
| :--- | :--- |
| `antigravity-plugins-partners/plugin/supabase` | Managed PostgreSQL, Auth, Row-Level Security (multi-vendor isolation), Storage, and Postgres best practices via MCP + skills. |
| `antigravity-plugins-partners/plugin/vercel-plugin` | Next.js App Router, AI SDK, and Vercel deployment skills + official Vercel MCP server. |
| `antigravity-plugins-partners/plugin/cloudflare` | Cloudflare Workers/CDN/WAF/R2 configuration via MCP + platform skills. |
| `antigravity-plugins-partners/plugin/context7` | Up-to-date framework/library documentation lookup (Next.js 15/16, React 19, Prisma, Three.js/R3F, Tailwind v4, Zod). |
| `antigravity-plugins-partners/plugin/stripe` | Payment workflows (relevant if international Stripe billing is added alongside Indian gateways like Razorpay/Zoho). |
| `antigravity-plugins-official/plugin/chrome-devtools-plugin` | Chrome DevTools + Puppeteer automation/performance debugging (complements `rea` and `playwright-cli`). |
| `antigravity-plugins-partners/plugin/figma` | Useful only if Figma design files are introduced for BuildMyRig UI handoff. |

---

## 4. Third-Party Services Required by BuildMyRig Product Scope (External Credentials Needed Later)

Per BuildMyRig requirements and `nukepc-reverse-engineering/06_technical_analysis/THIRD_PARTY_INTEGRATIONS.md`:
- **WhatsApp Integration:** WhatsApp Business Cloud API (Meta) or BSP (Twilio / Gupshup / Interakt) + `wa.me` deep-link fallback — no MCP/plugin installed; requires business account, phone number ID, and webhook verification token.
- **Payment Gateway:** Razorpay and/or Zoho Payments (with HMAC webhook verification) + manual bank/UTR verification workflow — requires merchant API keys in `.env.local` (never committed).
- **Object Storage & CDN:** Supabase Storage or AWS S3 + CloudFront for product photos, vendor KYC documents, UTR proofs, and `.glb` 3D models.
- **Auth & OTP:** Google Identity Services (OAuth 2.0 Client ID/Secret) + Email/SMS OTP provider (e.g., Resend / Supabase Auth / MSG91 / Twilio).
- **Observability:** Sentry (`@sentry/nextjs` already used in sibling project `Safe Steps/`) + PostHog or OpenReplay.
