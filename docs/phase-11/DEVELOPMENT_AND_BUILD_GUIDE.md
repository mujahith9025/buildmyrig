# Phase 11 – Development and Build Guide

## 1. Package Manager & Local Prerequisites

- **Working Directory:** `d:\My Project\BuildMyRig`
- **Package Manager:** `npm` (`11.21.3`) on `Node.js` (`v26.14.0`)
- **Browsers:** Local Google Chrome used automatically by `playwright.config.ts` outside CI (`process.env.CI` falls back to Playwright's bundled headless Chromium).

---

## 2. Verified `package.json` Scripts

| Command | Action | Purpose |
| --- | --- | --- |
| `npm run dev` | `next dev --turbopack` | Starts local Turbopack development server |
| `npm run build` | `next build` | Generates optimized Next.js production build and route manifest |
| `npm run start` | `next start` | Runs the production server |
| `npm run typecheck` | `next typegen && tsc --noEmit` | Validates route types and strict TypeScript compilation |
| `npm run lint` | `eslint` | Checks Next.js Core Web Vitals and TypeScript rules |
| `npm run format` | `prettier --write "src/**/*.{ts,tsx,css}" "tests/**/*.{ts,tsx}"` | Formats source and test files |
| `npm run format:check` | `prettier --check "src/**/*.{ts,tsx,css}" "tests/**/*.{ts,tsx}"` | Verifies formatting compliance |
| `npm run test` | `vitest run` | Executes Vitest unit suite (`tests/unit/*.test.ts`) |
| `npm run test:e2e` | `playwright test` | Builds/starts production server on port `3200` and runs Playwright + Axe E2E tests |

---

## 3. Recommended Local Verification Sequence

```powershell
Set-Location "d:\My Project\BuildMyRig"
npm run format:check
npm run typecheck
npm run lint
npm run test
npm run build
npm run test:e2e
```
