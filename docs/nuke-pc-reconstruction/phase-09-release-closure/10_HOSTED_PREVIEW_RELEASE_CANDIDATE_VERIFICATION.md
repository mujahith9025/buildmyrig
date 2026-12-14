# 10 — Hosted Preview Release Candidate Verification & Commit Proposal

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 09 (Stage 10)  
**Date:** 2026-12-14  

## 1. Objective

Assess the hosted Vercel Preview / deployment candidate state, verify why local release-candidate commits are not yet deployed remotely, check protection/environment readiness for automated Preview testing, and prepare a clean, non-destructive Git commit & staging preview push plan requiring explicit user approval.

## 2. Files & Cloud State Inspected

- `vercel-plugin_vercel`: `list_deployments`, `list_deployment_aliases`, `filter_project_envs`
- `.github/workflows/ci-cd.yml`
- Git repository status (`git status --short`, current HEAD `cc949a3fa9c2722169bfca8440bfb7794329ef7e`)

## 3. Work Performed

1. Verified the latest remote deployment in Vercel (`dpl_J6Vpc8MzH64rAgKLffwd16X15hD1`, target `production`, commit `cc949a3fa9c2722169bfca8440bfb7794329ef7e`, state `READY`).
2. Confirmed that the local **NukePC Fidelity Reconstruction Programme** work (Phases 01–09, including `src/`, `public/`, `tests/`, `.github/workflows/ci-cd.yml`, `playwright.cross-browser.config.ts`, and `docs/nuke-pc-reconstruction/`) exists in the local workspace and has **not been committed or pushed**.
3. Verified what happens if a Preview branch (`staging` or PR) is pushed without updates to Vercel Preview secrets and automation bypass:
   - `ssoProtection: "all_except_custom_domains"` blocks unauthenticated automated HTTP/Playwright hits to `.vercel.app` preview URLs unless `VERCEL_AUTOMATION_BYPASS_SECRET` is configured.
   - `SUPABASE_SERVICE_ROLE_KEY` and `NEXT_PUBLIC_SITE_URL` are not set on Vercel `preview` target (`filter_project_envs` inspection), meaning Preview admin-privileged routes return `503` unless Preview secrets are intentionally configured.

## 4. Verification Procedure

- Read-only `list_deployments` and `filter_project_envs` via Vercel MCP.
- Local `git status --short`.

## 5. Actual Results

| Target | Status | Finding |
|---|---|---|
| Remote hosted Vercel (`cc949a3`) | Deployed (`READY`) | Reflects baseline *before* Phases 01–09 reconstruction changes |
| Local Phase 09 Release Candidate | Local verified build/tests | Uncommitted & unpushed per strict no-push / no-deploy boundary |
| Hosted Preview verification of Phase 09 changes | **BLOCKED** | Cannot run live hosted smoke against Phase 09 changes until user approves commit + staging/PR push |

## 6. Issues Discovered

- None in git repository integrity; remote hosted validation is explicitly gated on user approval to commit/push and provision Preview secrets/bypass.

## 7. Proposed Non-Destructive Commit & Staging Preview Plan (Awaiting Explicit User Approval)

**Do NOT execute automatically.** After user approval:

1. **Pre-commit secret scan:** Verify `.env.local` and any credentials remain untracked (`.gitignore`).
2. **Stage verified changes & commit:**
   ```bash
   git add -A
   git commit -m "feat(phase01-09): reconstruct NukePC visual experience, harden rate limiting, add Ubuntu CI cross-browser suite, and finalize Phase 09 release closure"
   ```
3. **Push to a dedicated non-production preview branch (e.g. `staging` or feature branch / PR — NOT directly to production unless intended):**
   ```bash
   git push -u origin HEAD:staging
   ```
4. **Verify GitHub Actions (`quality_and_build` + `cross_browser_smoke` on Ubuntu Chromium/Firefox/WebKit) + Vercel Preview deployment:**
   - Configure Vercel Preview `SUPABASE_SERVICE_ROLE_KEY` (pointed to staging Supabase if created) and `VERCEL_AUTOMATION_BYPASS_SECRET` if running remote Playwright smoke tests.
   - Run manual or bypass-authenticated Preview smoke verification on the generated Preview URL.

## 8. Remaining Blockers

- User approval required to:
  1. Commit and push to `staging` / PR branch.
  2. Configure Vercel Preview `SUPABASE_SERVICE_ROLE_KEY` and automation protection bypass.

## 9. Completion Status

**BLOCKED** — Release-candidate commit/push plan prepared cleanly; live hosted preview validation awaits user authorization.
