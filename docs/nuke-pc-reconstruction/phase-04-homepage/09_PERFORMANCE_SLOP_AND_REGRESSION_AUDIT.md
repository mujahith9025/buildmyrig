# 09 — Performance, Sloplint & Regression Audit

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 04

---

## 1. Automated Gate Results (Measured Post-Final Edit)

| Check / Tool | Scope | Result | Measured Details |
| --- | --- | --- | --- |
| `npm run format:check` | `src/**/*.{ts,tsx,css}`, `tests/**/*.{ts,tsx}` | **PASS** | Exit code `0`; all files match Prettier config. |
| `npm run typecheck` | `next typegen && tsc --noEmit` | **PASS** | Zero TypeScript errors across codebase. |
| `npm run lint` | ESLint | **PASS** | Zero errors, zero warnings. |
| `npm run test` | Vitest suite (`tests/unit/*`) | **PASS** | **29/29 test files passed, 120/120 tests passed**. |
| `hallmark/scripts/sloplint.mjs` | `home/*`, `customer-footer.tsx`, `page.tsx` (`--genre modern-minimal --tier floor`) | **PASS** | **0 FAIL, 0 WARN across 8 files**. |
| `npm run build` | Next.js production build | **PASS** | Full production build succeeded cleanly. |
| `npx playwright test --workers=2 --reporter=list` | Full E2E (`tests/e2e/**/*.spec.ts`) | **PASS** | **83 passed, 3 skipped (staging Supabase-dependent role specs), 0 failed (`3.4m`)**. |

---

## 2. Production Web Vitals Measurement (`PERF-CWV-01`, `390×844` Mobile)

Measured on local Next.js production server (`npx next start`) during the unified `--workers=2` E2E run:

| Route | `ttfbMs` | `domInteractiveMs` | `fcpMs` | `lcpMs` | `cls` |
| --- | --- | --- | --- | --- | --- |
| `/` | `20` | `171` | `840` | `840` | `0` |
| `/shops` | `29` | `279` | `176` | `176` | `0` |
| `/components` | `72` | `248` | `308` | `308` | `0` |
| `/builder` | `66` | `355` | `376` | `376` | `0` |
| `/visualizer` | `83` | `255` | `376` | `376` | `0` |
| `/search` | `120` | `305` | `376` | `376` | `0` |

* `visualizerToggleInteractionMs`: `615ms` (threshold `< 1000ms`; note that running unconstrained high parallel Chromium contention triggered one `1166ms` contention spike on the unrelated `/visualizer` route before passing cleanly at `537ms` single-worker and `615ms` dual-worker).

---

## 3. Accessibility & Privacy Compliance

- **Axe WCAG 2.2 AA (`foundation.spec.ts`, `phase38-mobile-a11y.spec.ts`, `phase4-homepage.spec.ts`):** `0` critical or serious violations across both default light/dual-polarity and toggled dark modes.
- **Commercial Privacy Guard:** Body copy and DOM inspection verified zero prices, currency symbols, markups, or hidden price fields.
- **Preserved Contract Compatibility:** `CUS-E2E-01` (`Build Your Custom PC with Verified Local Shops` H1, `#home-component-search` >= 16px mobile input font-size, and `"Search Platform"` submission) passed cleanly with zero regressions.
