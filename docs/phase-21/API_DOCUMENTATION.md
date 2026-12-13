# BuildMyRig – Phase 21 Compatibility & PSU API Documentation

## 1. `POST /api/v1/builder/compatibility`

Implemented in [src/app/api/v1/builder/compatibility/route.ts](file:///d:/My%20Project/BuildMyRig/src/app/api/v1/builder/compatibility/route.ts) delegating to `runServerCompatibilityCheck()` in [src/services/builder.service.ts](file:///d:/My%20Project/BuildMyRig/src/services/builder.service.ts).

### Security & Privacy Controls
- Enforces `assertSameOrigin(request)` (CSRF protection).
- Runs `assertNoCommercialFields(rawBody)` — rejects any restricted commercial key (`purchase_price`, `internal_selling_price_paise`, `target_margin_bps`, `profit_margin`, etc.) with HTTP `400`.
- Runs `assertNoClientBuildSpoofFields(rawBody)` — rejects spoofed `customerId`, `workflowStatus`, `compatibilityStatus`, or `version` with HTTP `403`.
- Wraps responses in `assertCustomerPricePrivacy(...)` guaranteeing zero commercial fields leak to clients.

### Request Schema (`compatibilityCheckRequestSchema`)

```json
{
  "shopSlug": "alpha-pc-studio",
  "purpose": "GAMING",
  "items": [
    { "componentId": "00000000-0000-4000-8000-000000000001", "quantity": 1 }
  ]
}
```

- `shopSlug`: Optional or `null`. When provided, verifies the shop is `APPROVED` and active (`404` otherwise) and filters/reports unavailable inventory (`shopAvailabilityAlerts`). When omitted/`null`, evaluates against approved active master catalogue records (`404` if any component UUID is missing or unapproved).
- `purpose`: Optional `PC_BUILD_PURPOSES` enum value (`GAMING`, `VIDEO_EDITING`, `RENDERING_3D`, `STREAMING`, `PROGRAMMING_DEV`, `OFFICE_STUDY`, `GENERAL_USE`).
- `items`: Array of `{ componentId: uuid, quantity: int(1..24) }`, max `40` items, duplicate IDs rejected (`400 VALIDATION_ERROR`). Enforces category `allowMultiple` and `maxQuantity` limits.

### Response Envelope (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "evaluation": {
      "engineVersion": "21.1.0",
      "validatedAt": "2026-12-12T09:54:00.000Z",
      "overallOutcome": "COMPATIBLE",
      "visualState": "COMPATIBLE",
      "dbStatus": "COMPATIBLE",
      "findings": [],
      "compatibleFindings": [],
      "incompatibleFindings": [],
      "needsReviewFindings": [],
      "psuReport": {
        "estimatedSystemLoadWatts": 470,
        "recommendedPsuWatts": 650,
        "breakdown": {
          "cpuWatts": 162,
          "gpuWatts": 245,
          "motherboardMemoryWatts": 55,
          "storageWatts": 8,
          "coolingAndFansWatts": 6,
          "peripheralsExpansionWatts": 0,
          "transientSpikeHeadroomWatts": 61,
          "headroomMultiplier": 1.25
        },
        "requiredConnectors": {
          "motherboard24Pin": 1,
          "cpuEps8Pin": 2,
          "gpu16Pin": 1,
          "gpu8Pin": 0,
          "sataPower": 0
        },
        "psuStatus": "COMPATIBLE",
        "missingPowerData": [],
        "explanation": "...",
        "suggestedAction": null,
        "isEstimatedNotice": "Estimated wattage only — calculated from manufacturer TDP ratings, subsystem allowances, and transient spike headroom; never an exact wall measurement."
      },
      "errors": [],
      "warnings": [],
      "missingSpecGaps": [],
      "estimatedLoadWatts": 470,
      "recommendedPsuWatts": 650,
      "progress": {
        "totalCoreSteps": 6,
        "completedCoreSteps": 6,
        "optionalCategoriesSelected": 2,
        "missingRequiredLabels": [],
        "isCoreComplete": true
      },
      "purposeEvaluated": "GAMING"
    },
    "shop": { "id": "...", "slug": "alpha-pc-studio", "name": "Alpha PC Studio" },
    "checkedComponentCount": 8,
    "shopAvailabilityAlerts": []
  }
}
```

### Error Responses
- `400 VALIDATION_ERROR`: Commercial fields injected, invalid UUID/quantity, duplicate component IDs, or exceeded category quantity cap.
- `403 FORBIDDEN`: Client attempted to supply protected build/compatibility status fields.
- `404 NOT_FOUND`: Non-existent/unapproved `shopSlug` or non-existent/unapproved component IDs.
- `503 SUPABASE_NOT_CONFIGURED`: Environment has no configured Supabase database connection.

## 2. Draft & Saved Build Integration

- `PUT /api/v1/builder/draft` and `POST /api/v1/builder/builds` execute `evaluateBuilderConfiguration()` backed by `evaluateHardwareCompatibility()` (`v21.1.0`).
- Saved records in `public.pc_builds` now store `compatibility_report.engineVersion`, `validatedAt`, `overallOutcome`, `findings`, `psuReport`, and `missingSpecGaps` for `/my-builds/[id]` and downstream Stage 5 enquiry workflows.
