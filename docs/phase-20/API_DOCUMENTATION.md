# Phase 20 Build Management API Documentation

All build management routes enforce server-side session authentication (`requireRole(["CUSTOMER"])`), same-origin CSRF checks (`assertSameOrigin` on mutations), commercial price rejection (`assertNoCommercialFields`), and spoof-field rejection (`assertNoClientBuildSpoofFields` rejecting `customerId`, `userId`, `ownerId`, `version`, `workflowStatus`, `compatibilityStatus`).

## Endpoints

| Method & Path | Purpose | Key Behavior & Validation |
|---|---|---|
| `GET /api/v1/builder/builds` | List customer builds | Returns active (`deleted_at IS NULL`) builds owned strictly by `context.userId`, sorted by `updated_at DESC`. |
| `POST /api/v1/builder/builds` | Save / Create build | Validates approved shop (`404`), shop stock (`409` if unstocked/OOS), category quantity limits (`400`), computes compatibility & `workflowStatus`, disambiguates duplicate build names, executes atomic save, and sets `bmr_selected_shop` cookie (`201`). |
| `GET /api/v1/builder/builds/[id]` | Read build detail | Loads build snapshots + live selected-shop stock revalidation strictly for `customer_id = context.userId` (`404` for foreign builds). |
| `PATCH /api/v1/builder/builds/[id]` | Update / Edit build | Updates existing build (`version + 1`), revalidates shop stock & compatibility, preserves audit trail (`BUILD_UPDATED`). |
| `PATCH /api/v1/builder/builds/[id]/rename` | Rename build | Validates 2–140 chars (`renameBuildRequestSchema`), disambiguates duplicate names cleanly, increments `version`, writes `BUILD_RENAMED` audit log. |
| `POST /api/v1/builder/builds/[id]/duplicate` | Duplicate build | Creates independent copy (`Copy of [Original Name]` auto-suffixed on collisions, `version = 1`), copies valid items & snapshots, writes `BUILD_DUPLICATED` audit log (`201`). |
| `DELETE /api/v1/builder/builds/[id]` | Archive build | Sets `deleted_at = NOW()` & `build_status = 'ARCHIVED'` strictly where `customer_id = context.userId`, writes `BUILD_ARCHIVED` audit log. |
