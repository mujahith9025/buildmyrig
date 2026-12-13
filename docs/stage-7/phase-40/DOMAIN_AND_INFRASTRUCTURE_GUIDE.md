# Phase 40 – Domain, DNS, SSL & Infrastructure Guide

**Hosting Targets:** Next.js Application on Vercel · Backend/DB/Storage on Supabase  
**Current DNS / Domain Status:** Production DNS records have **not** been modified in this phase (`NEXT_PUBLIC_SITE_URL` defaults safely to `https://buildmyrig.in` in `src/lib/seo/site-url.ts` fallback or `http://localhost:3000` in `.env.example`).

---

## 1. Domain, DNS & TLS Requirements

| Layer | Requirement | Verification Target |
| :--- | :--- | :--- |
| **Apex & WWW Domains** | Point apex domain (e.g., `buildmyrig.in`) via Vercel A/ALIAS record (`76.76.21.21` or current Vercel Anycast IP shown in Vercel Dashboard) and `www` via `CNAME` -> `cname.vercel-dns.com`. | Redirect `www` -> apex (301/308) or vice versa consistently matching `NEXT_PUBLIC_SITE_URL`. |
| **Staging Subdomain** | Point `staging.buildmyrig.in` via `CNAME` -> `cname.vercel-dns.com` attached to Vercel `staging` branch; enforce password/Vercel protection or non-index headers. | Confirm `X-Robots-Tag: noindex` on staging so search engines never index test shops. |
| **HTTPS & SSL/TLS** | Automatic Let's Encrypt TLS certificate provisioning on Vercel + Supabase managed TLS endpoints (`*.supabase.co`). | Enforce HTTPS redirect; `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` (`next.config.ts`). |

---

## 2. Security Headers, CDN Caching & Robots Governance (`next.config.ts`)

Verified directly in [next.config.ts](file:///d:/My%20Project/BuildMyRig/next.config.ts):
- `poweredByHeader: false` removes `X-Powered-By`.
- Global security headers across `/(.*)`:
  - `Content-Security-Policy` allowing `'self'` + `https://*.supabase.co` + `wss://*.supabase.co` (`frame-ancestors 'none'`, `object-src 'none'`)
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- Portal privacy indexing guard: `/(admin|shop|my-builds|my-enquiries|account|notifications)/:path*` enforces `X-Robots-Tag: noindex, nofollow, noarchive`.
- Image optimization (`formats: ["image/avif", "image/webp"]`) restricted to `*.supabase.co` remote hosts.

---

## 3. Supabase Connectivity, Storage & Email Requirements

- **Database Connectivity:** Use Vercel serverless functions backed by Supabase PgBouncer pooler for runtime reads/writes; reserve direct `DATABASE_URL` (`5432`) strictly for CI/manual migration execution.
- **File Storage:** Create and verify `shop-media` (shop logos/banners) and `component-media` (master product photos) buckets in both Staging and Production Supabase projects with exact size/MIME type restrictions enforced alongside [image-validation.ts](file:///d:/My%20Project/BuildMyRig/src/lib/storage/image-validation.ts).
- **Email & Auth Templates:** Configure custom SMTP (e.g., Resend / Postmark via `RESEND_API_KEY` or `SMTP_HOST` + `EMAIL_FROM`) inside **both** Supabase Auth Settings (verification/reset-password links pointing to production origin `/auth/callback`) and application environment variables so authentication emails avoid default Supabase rate limits.
