# Phase 40 – Production Release Checklist

**Evaluation Date:** 2026-12-13  
**Status Legend:** `Passed` | `Failed` | `Pending` | `Not applicable` | `Requires manual approval`

| # | Category | Checklist Item | Status | Evidence / Notes |
| :---: | :--- | :--- | :---: | :--- |
| 1 | **Environment Variables** | `.env.example` documents all public, server, email, VAPID, Sentry, and QA variables without secrets | **Passed** | Verified [.env.example](file:///d:/My%20Project/BuildMyRig/.env.example) & `process.env` audit |
| 2 | **Environment Variables** | Staging & Production secrets configured in Vercel / GitHub protected environments | **Pending** | Not yet populated in cloud hosts |
| 3 | **Database Readiness** | Migrations `0001`–`0020` cleanly ordered (`CONTIGUOUS_0001_TO_0020`), transactional RPCs & ledger triggers verified | **Passed** | PowerShell order check + `DATABASE_RELIABILITY_REPORT.md` |
| 4 | **Database Readiness** | Migrations applied to live Staging/Production Supabase & `role-workflows-backend.spec.ts` (`3` tests) executed | **Pending** | Skipped locally (`0` live DB creds) |
| 5 | **Authentication** | Customer, Shop Owner & Super Admin login, registration, recovery & fail-closed proxy routing | **Passed** | Verified in `phase12-auth` & `phase37-security` |
| 6 | **Three-Role Authorization** | Strict separation of `CUSTOMER`, `SHOP_OWNER`, `SUPER_ADMIN` APIs and SSR pages | **Passed** | Verified in Vitest (`29/29`) & Playwright negative RBAC specs |
| 7 | **Shop Isolation** | Multi-vendor tenant scoping across inventory, enquiries, customers, follow-ups & reviews | **Passed** | Verified in code/RLS SQL & unit suites; live Supabase replay **Pending** |
| 8 | **Commercial Price Protection** | Zero prices, costs, margins, or totals exposed on customer/public UI, APIs, JS chunks, or HTML | **Passed** | Verified in `price-guard.test.ts` & `SEC-E2E-03` |
| 9 | **Product Catalogue** | Master categories, specs, compatibility fields & image error fallbacks verified | **Passed** | `phase15-catalogue`, `phase18-catalogue`, `REL-STAB-01` |
| 10 | **PC Builder** | Category selection, 14-point enquiry preparation, save/duplicate/edit, rule-based compatibility & PSU sizing | **Passed** | `phase19`–`phase23` unit & E2E suites |
| 11 | **Inventory** | Shop stock levels, CAS optimistic locking (`CONFLICT` `409`), immutable movement ledger & reservations | **Passed** | `phase30` & `REL-CONC-02` passed cleanly |
| 12 | **Search** | Role-aware global search, scoped facets, cache tag invalidation & concurrency burst safety | **Passed** | `phase34`, `phase35`, `REL-CONC-01` |
| 13 | **Recommendations** | Deterministic spec/compatibility-driven build & part comparison recommendations | **Passed** | `phase31-comparison-recommendations` |
| 14 | **3D Experience** | `next/dynamic` `ssr: false` Three.js workspace + automatic WebGL failure `Pc2DFallback` + `role="region"` accessibility | **Passed** | `phase32`, `phase38`, `PERF-CWV-01` |
| 15 | **Reviews** | Enquiry-verified review eligibility, moderation & rating summary aggregation | **Passed** | `phase33-reviews` & `phase35` cache invalidation |
| 16 | **Mobile Experience** | Zero horizontal overflow & unclipped headers across all `14` viewports (`320px`–`1920px`), `>= 44px` primary targets | **Passed** | `RESP-14-01` (`36.8s` Chromium pass) |
| 17 | **Accessibility** | WCAG 2.2 AA (`0` critical/serious Axe violations across audited public, builder, 3D, search & portal auth routes) | **Passed** | `A11Y-WCAG22-01` (`20.6s` Chromium pass) |
| 18 | **Performance** | Local compiled server Core Web Vitals (`CLS = 0`, `LCP <= 624ms`, `/api/v1/* <= 154ms`) | **Passed** | `PERF-CWV-01` measured locally; cloud CDN RUM **Pending** |
| 19 | **SEO** | `sitemap.xml`, `robots.txt`, dynamic OpenGraph metadata & `noindex` on `/admin`, `/shop`, `/my-*` portals | **Passed** | `next build` & `next.config.ts` verified |
| 20 | **Error Monitoring** | App error boundaries + URI-scrubbed logger active; `@sentry/nextjs` SDK + uptime webhooks wired | **Pending** | Error boundaries **Passed**; `@sentry/nextjs` & uptime pings **Pending** |
| 21 | **Backup Strategy** | Operational runbook prepared; Supabase PITR & storage cross-region sync active on host | **Pending** | Runbook documented; PITR activation **Pending** |
| 22 | **Security Verification** | CSP, HSTS, `X-Frame-Options: DENY`, CSRF (`Sec-Fetch-Site` + `Referer`), input validation & rate limits | **Passed** | `phase37-security` unit & E2E suites passed; Redis rate-limit upgrade recommended for multi-node scale |
| 23 | **Git & CI/CD** | `.github/workflows/ci-cd.yml` prepared locally; remote push + protected environments active | **Pending** | Local workflow ready; Git remote push **Pending** |
| 24 | **Live Production Cutover** | DNS records (`buildmyrig.in`), SSL verification, and live `vercel deploy --prod` execution | **Requires manual approval** | Prohibited until founder explicitly authorizes launch |
