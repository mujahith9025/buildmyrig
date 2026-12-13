# BuildMyRig – Phase 22 Build Snapshot Specification

Implemented via `PreparedEnquirySnapshot` in [src/lib/validation/build-summary.ts](file:///d:/My%20Project/BuildMyRig/src/lib/validation/build-summary.ts) and stored inside `public.pc_builds.prepared_snapshot` (`prepared_at TIMESTAMPTZ`).

## 1. Purpose of the Prepared Snapshot

The snapshot freezes an authoritative, customer-approved record of what was configured, validated, and requested at preparation time—ensuring downstream Stage 5 enquiry submission and shop owner review accurately reflect the customer's intent even if master component specs or shop stock change afterward.

## 2. Canonical Snapshot Schema (`snapshotVersion: "22.1.0"`)

```json
{
  "snapshotVersion": "22.1.0",
  "preparedAt": "2026-12-12T10:05:00.000Z",
  "buildId": "<uuid>",
  "buildVersion": 1,
  "customerId": "<uuid>",
  "buildName": "Dev Workstation Rig",
  "purpose": "PROGRAMMING_DEV",
  "shop": {
    "id": "<uuid>",
    "slug": "alpha-pc-bengaluru",
    "name": "Alpha PC Builders",
    "city": "Bengaluru",
    "state": "Karnataka",
    "addressLine1": "SP Road 42",
    "contactPhone": "+919800011122",
    "whatsappNumber": "+919800011122"
  },
  "customerContact": {
    "fullName": "Aarav Verma",
    "phone": "+919876543210",
    "email": "aarav@buildmyrig.in",
    "city": "Bengaluru",
    "pincode": "560002"
  },
  "items": [
    {
      "categoryId": "<uuid>",
      "categorySlug": "processor",
      "categoryName": "Processor",
      "componentId": "<uuid>",
      "skuCode": "CPU-7800X3D",
      "brand": "AMD",
      "modelName": "Ryzen 7 7800X3D",
      "quantity": 1,
      "specs": {},
      "availabilityAtPreparation": "AVAILABLE",
      "primaryImageUrl": null
    }
  ],
  "compatibility": {
    "overallOutcome": "COMPATIBLE",
    "engineVersion": "21.1.0",
    "findingsCount": 9,
    "needsReviewCount": 0,
    "incompatibleCount": 0,
    "missingSpecGaps": []
  },
  "psuRecommendation": {
    "estimatedSystemLoadWatts": 225,
    "recommendedPsuWatts": 350,
    "psuStatus": "COMPATIBLE"
  },
  "requirements": {},
  "readinessStatus": "READY_FOR_ENQUIRY"
}
```

## 3. Commercial Privacy & Audit Logging

- Both `assertNoCommercialFields(snapshot)` and `assertCustomerPricePrivacy(...)` run before writing or returning the snapshot—guaranteeing zero purchase prices, selling prices, profit margins, discounts, or build totals ever enter `prepared_snapshot`.
- Every successful preparation appends a `BUILD_PREPARED_FOR_ENQUIRY` audit entry to `public.audit_logs` with `shopId`, `readinessStatus`, and `preparedAt`.
