# Phase 15 – Component & Category Image Management

## 1. Storage Bucket & Security (`component-images`)

- **Bucket:** `component-images` (`public = true`, `2 MB` size limit, `image/jpeg`, `image/png`, `image/webp`).
- **Write Access:** Restricted strictly to `public.is_super_admin()` in RLS (`0005_phase15_component_catalogue.sql`) and `requireSuperAdmin()` in API route handlers (`POST`/`PATCH`/`DELETE /api/v1/admin/components/[id]/images` and `POST /api/v1/admin/categories/[id]/image`).
- **Shared Binary Validation (`src/lib/storage/image-validation.ts`):**
  - Enforces `<= 2 MB` size cap and binary header magic-byte checks (`JPEG`, `PNG`, `WebP`) so spoofed SVG/HTML payloads fail with `400 VALIDATION_ERROR`.
  - No NukePC assets are copied or scraped.

---

## 2. Gallery Ordering & Replacement

- `component_images` supports `is_primary`, `display_order`, and `alt_text`.
- Uploading the first image or setting `isPrimary: true` clears previous `is_primary` flags cleanly.
- `setPrimaryComponentImage()` promotes an existing gallery item; `removeComponentImage()` removes the DB row and deletes the storage object when scoped inside `components/${componentId}/`.
