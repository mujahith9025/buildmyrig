# Application Security & OWASP Audit Report

## Security Posture Checklist

| Control Domain | Implementation Verified | Findings / Risk Notes |
| --- | --- | --- |
| **CSRF Protection** | `assertSameOrigin(request)` enforced on **100%** of mutating (`POST`/`PUT`/`PATCH`/`DELETE`) routes across all 101 endpoints (`Sec-Fetch-Site`, `Origin`, `Referer` checks); auth cookies use `httpOnly`, `sameSite: "lax"`, `secure` in production | Clean. |
| **Input Validation** | `zod` schema validation in `src/lib/validation/*.ts` + `withApiHandler` catches `ZodError` cleanly into normalized 400 responses | Clean. |
| **XSS / Injection** | Single `dangerouslySetInnerHTML` in `src/app/(customer)/shops/[slug]/page.tsx:121` serializes JSON-LD escaping `<` as `\u003c`; zero `eval()`, zero `new Function()`, zero raw SQL string interpolation in TS | Clean. |
| **Security Headers** | Verified live HTTP responses via `phase7-production-qa.spec.ts`: `Content-Security-Policy` (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security`, `poweredByHeader: false`, plus `X-Robots-Tag: noindex, nofollow, noarchive` on private/portal routes | **Low/Medium Note:** CSP includes `'unsafe-inline'` for Next.js inline hydration/Tailwind runtime compatibility; stricter nonce-based CSP may be considered post-release if required by compliance. |
| **Rate Limiting** | Sliding-window throttling implemented via `src/lib/security/rate-limit.ts` across auth, builder draft mutations, enquiries, and reviews | **Medium Deployment Note:** Uses in-memory `Map` per serverless/node instance (`rate-limit.ts` comments); multi-region serverless Vercel deployments do not share in-memory buckets across cold instances unless paired with Upstash Redis / Vercel WAF rate limiting. |
| **File Upload Validation** | `src/lib/storage/image-validation.ts` enforces strict `2 MB` size limit, MIME allowlist (`jpeg`, `png`, `webp`), and raw binary magic-byte header verification (`detectImageFormat`) | Clean. |
| **Structured Log Redaction** | `src/lib/logger.ts` redacts `password`, `token`, `secret`, `apikey`, `servicerole`, `authorization`, `cookie`, `phone`, `whatsapp`, `email`, `purchaseprice`, `sellingprice`, `margin` and strips embedded DB credentials from URLs (`REL-ERR-01` unit tested) | Clean. |
| **Dependency Vulnerabilities** | `npm audit` and `npm audit --omit=dev` both returned **`found 0 vulnerabilities`** | Clean. |
| **Secret Exposure** | `.env.local` excluded from Git; `SUPABASE_SERVICE_ROLE_KEY` isolated behind `import "server-only"` and `typeof window !== "undefined"` throw guard | Clean. |
