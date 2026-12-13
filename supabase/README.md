# Supabase Directory (BuildMyRig)

This directory holds reference PostgreSQL migrations and RLS guidance derived from `docs/phase-04/`.

## Important Phase 11 Status

- No live Supabase project credentials are configured yet.
- Migrations in `supabase/migrations/` are **not automatically applied** during Phase 11 setup.
- Once you provision a Supabase project and configure `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`), review and apply migrations in Phase 12 via the Supabase CLI (`npx supabase db push`) or Supabase SQL Editor.

## Storage Buckets (Phase 03 / Phase 04)

- `component-images` (public read, `SUPER_ADMIN` write)
- `shop-assets` (public read, approved `SHOP_OWNER` + `SUPER_ADMIN` write)
- `user-avatars` (private / signed URL)
- `build-attachments` (private / signed URL)
- `shop-verification-docs` (private / signed URL, owner + `SUPER_ADMIN` only)
