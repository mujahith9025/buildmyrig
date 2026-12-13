# Phase 19 Builder API Documentation

## 1. Hydrate Builder Workspace (`GET /api/v1/builder/state`)
- **Handler**: `src/app/api/v1/builder/state/route.ts`
- **Query Params**: `?shop=<slug>` (optional), `?buildId=<uuid>` (optional, authenticated customer owner only).
- **Response**: `{ configured, buildId, buildName, buildStatus, purpose, purposeNotes, updatedAt, selectedShop, categories, items, unavailableRemoved, evaluation }` — strictly stripped by `assertCustomerPricePrivacy()`.

## 2. Update Builder Draft State (`PUT /api/v1/builder/draft`)
- **Handler**: `src/app/api/v1/builder/draft/route.ts` (`assertSameOrigin` + `assertNoCommercialFields` protected)
- **Body (`builderDraftUpdateSchema`)**: `{ shopSlug, buildId?, name, purpose?, purposeNotes?, items: [{ componentId, quantity }] }`
- **Behavior**: Rejects commercial pricing keys (`400`), rejects duplicate component IDs or invalid quantities (`400`), revalidates selected shop (`404`) and stock (`unavailableRemoved`), recalculates `evaluation`, and updates `bmr_selected_shop` `httpOnly` cookie.

## 3. List & Save Customer Builds (`GET` / `POST /api/v1/builder/builds`)
- **Handler**: `src/app/api/v1/builder/builds/route.ts`
- **Authorization**: Requires authenticated active `CUSTOMER` (`401` / `403` otherwise). `POST` enforces `assertSameOrigin` & `assertNoCommercialFields`.
- **`POST` Behavior**: Validates approved active shop (`404`), validates every item is `AVAILABLE` or `LIMITED` at that shop (`409 CONFLICT` otherwise), enforces category quantity limits (`400`), stores `pc_builds` + `pc_build_items` snapshots (with zero prices), updates draft cookie `buildId`, and returns `201 Created`.

## 4. Load & Delete Specific Build (`GET` / `DELETE /api/v1/builder/builds/[id]`)
- **Handler**: `src/app/api/v1/builder/builds/[id]/route.ts`
- **Authorization**: Strictly owner-scoped (`customer_id = context.userId`), returning `404 NOT_FOUND` for missing or foreign builds. `DELETE` marks `deleted_at` and sets `build_status = 'ARCHIVED'`.
