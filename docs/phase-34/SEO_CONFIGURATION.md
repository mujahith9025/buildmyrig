# BuildMyRig – SEO Configuration

## Public Indexability vs. Private Exclusion

1. **`src/app/robots.ts` (`/robots.txt`):**
   - **Allowed Public Paths:** `/`, `/shops`, `/components`, `/builder`, `/compare`, `/visualizer`, `/search`.
   - **Disallowed Private / Operational Paths:** `/admin`, `/shop`, `/my-builds`, `/my-enquiries`, `/account`, `/notifications`, `/api/`, `/auth/`, `/login`, `/register`, `/forgot-password`, `/reset-password`.
   - Links to `${origin}/sitemap.xml`.

2. **`src/app/sitemap.ts` (`/sitemap.xml`):**
   - Emits canonical entries for eligible public pages and dynamically populates approved active `/shops/[slug]`, active `/components/category/[slug]`, and approved active `/components/[slug]` when Supabase is configured (`revalidate = 3600`).

3. **HTTP `X-Robots-Tag` & Layout Metadata Rules:**
   - `next.config.ts` returns `X-Robots-Tag: noindex, nofollow, noarchive` on `/(admin|shop|my-builds|my-enquiries|account|notifications)/:path*`.
   - Both `src/app/(shop)/layout.tsx` and `src/app/(admin)/layout.tsx` export `robots: { index: false, follow: false }`.

4. **Public Page Metadata & Structured Data:**
   - `src/app/layout.tsx` defines `metadataBase`, Open Graph tags, and Twitter Card metadata (`src/lib/seo/site-url.ts`).
   - `src/app/(customer)/shops/[slug]/page.tsx` exports `generateMetadata` (canonical URL, description, Open Graph) and embeds privacy-safe `ComputerStore` JSON-LD with `AggregateRating` ONLY when `publishedReviewCount > 0`. Never exposes private shop owner email/PII or pricing.
   - `src/app/(customer)/components/[slug]/page.tsx` exports `generateMetadata` with canonical URL and spec summary without commercial pricing.
