# Phase 14 – Shop Storage & Media Upload Implementation

## 1. Bucket Policy & Isolation (`supabase/migrations/0004_phase14_shops_storage_membership.sql`)

| Bucket | Public Read | Size Limit | Allowed MIME Types | Write Isolation Rule |
| --- | --- | --- | --- | --- |
| `shop-assets` | Yes (`shop` logos/banners/photos) | `2 MB` (`2097152` bytes) | `image/jpeg`, `image/png`, `image/webp` | Object path prefix `(storage.foldername(name))[1] = shop_id::text` enforced via `has_shop_member_role(..., ARRAY['OWNER','MANAGER'])` |
| `shop-verification-docs` | **No (`public = false`)** | `10 MB` | `application/pdf`, `image/jpeg`, `image/png` | Private Admin/Owner verification access only |

---

## 2. Upload Validation & Replacement (`src/lib/storage/shop-media.ts`, `src/services/shop-storage.service.ts`)

- **Upload Endpoint:** `POST /api/v1/shop/profile/assets` (`multipart/form-data`) requires `SHOP_STORAGE_UPLOAD` (`OWNER` or `MANAGER` only).
- **Magic-Byte Signature Inspection (`detectImageFormat()`):** Validates raw binary signatures for JPEG (`FF D8 FF`), PNG (`89 50 4E 47 0D 0A 1A 0A`), and WebP (`RIFF....WEBP`). Spoofed SVG/HTML payloads or mismatched MIME files fail with `400 VALIDATION_ERROR`.
- **Cross-Shop Replacement Guard (`isOwnedShopStoragePath()`):** When replacing `logo_path` or `banner_path`, old assets are deleted ONLY if `previousPath` strictly starts with `${scoped.shopId}/` without `..` traversal.
- **Audit Logging:** Records `SHOP_MEDIA_UPLOADED` in `audit_logs`.
