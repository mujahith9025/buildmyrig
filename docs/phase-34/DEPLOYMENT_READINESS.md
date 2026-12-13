# BuildMyRig – Production Deployment Readiness

## Pre-Deployment Checklist

1. **Environment Variables (Required in Staging/Production; never commit to Git):**
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only secret)
   - `NEXT_PUBLIC_SITE_URL` (canonical production origin for SEO metadata, `robots.txt`, and `sitemap.xml`)
   - Optional notification provider variables (`RESEND_API_KEY` or SMTP configuration if email alerts are enabled)

2. **Database Migrations (`supabase/migrations/0001`–`0020`):**
   - Apply all migrations sequentially up through `0020_phase34_search_and_performance_indexes.sql`.
   - Verify RLS enabled on all public tables (`shops`, `shop_reviews`, `pc_builds`, `enquiries`, `profiles`, etc.) and test `EXPLAIN (ANALYZE, BUFFERS)` against staging dataset.

3. **Build & Health Validation:**
   - Verified `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` (`91` compiled Next.js routes), and `npm run test:e2e` pass cleanly.
   - Health check endpoint: `GET /api/v1/health` (`src/app/api/v1/health/route.ts`).

4. **Backup & Rollback Strategy:**
   - Enable automated daily PostgreSQL Point-in-Time Recovery (PITR) / snapshots on Supabase before cutover.
   - Index migration (`0020`) uses `CREATE INDEX IF NOT EXISTS` safely without destructive table drops; rollback of application releases restores the prior immutable build artifact while keeping additive indexes intact.

5. **Status Note:**
   - No live deployment, DNS modification, or external account mutation was performed during Phase 34.
