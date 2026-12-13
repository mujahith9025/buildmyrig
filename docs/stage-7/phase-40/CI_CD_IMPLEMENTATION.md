# Phase 40 – CI/CD Implementation Guide

**Workflow File Created:** [.github/workflows/ci-cd.yml](file:///d:/My%20Project/BuildMyRig/.github/workflows/ci-cd.yml)  
**Actual Operational Status:** **Authored and versioned locally**; **not yet active in cloud CI** because this repository currently has zero commits on `main` and no configured Git remote (`git remote -v` empty).

---

## 1. Pipeline Architecture (`ci-cd.yml`)

### Job 1: `quality_and_build` (Runs automatically on Pull Requests & pushes to `main` / `staging`)
1. Checks out source and configures Node.js `22` with `npm` cache.
2. Runs `npm ci` for deterministic dependency installation.
3. Enforces style parity (`npm run format:check`).
4. Runs full strict typechecking (`npm run typecheck`).
5. Enforces lint hygiene (`npm run lint`).
6. Executes all unit, compatibility, security, and concurrency tests (`npm run test` — currently `29` files / `120` tests).
7. Runs `npm run build` (`next build`) using public build-time environment variables.
8. Installs Chromium (`npx playwright install --with-deps chromium`) and runs `npm run test:e2e`.
9. Uploads Playwright traces/screenshots (`test-results/`) automatically for 7 days on any E2E failure.

### Job 2: `deploy_staging` (Gated by `quality_and_build` + `staging` environment)
- Triggers on pushes to `staging` or manual `workflow_dispatch` with `target_environment: staging`.
- Validates `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` presence in GitHub `staging` secrets before invoking `vercel pull/build/deploy` (non-prod preview target).

### Job 3: `deploy_production` (Manual Approval Gate)
- **Strict Protection:** Never runs automatically on pull requests or unapproved pushes.
- Triggers ONLY on explicit `workflow_dispatch` with `target_environment: production` **and** requires GitHub **Environment Protection Rule ("Required reviewers")** approval on the `production` environment.

---

## 2. Activation Steps Required Before First Cloud CI Run

1. Create remote Git repository (e.g., GitHub) and make the initial verified commit on `main` + `staging` branches.
2. Create GitHub Actions Environments: `staging` and `production` (enable **Required reviewers** on `production`).
3. Populate repository/environment variables & secrets:
   - Variables: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   - Secrets (`staging`): `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, and non-production `QA_*` credentials.
   - Secrets (`production`): `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, and database release credentials scoped separately.
