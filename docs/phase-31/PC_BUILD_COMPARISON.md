# Phase 31 – Complete PC Build Comparison (`PC_BUILD_COMPARISON.md`)

## 1. Ownership & Hydration
[`compareCustomerSavedBuilds`](file:///d:/My%20Project/BuildMyRig/src/services/comparison.service.ts) requires an authenticated customer session and verifies `pc_builds.customer_id === context.userId` across 2–4 builds. Cross-customer build IDs are rejected with `404 NOT_FOUND`.

## 2. Comparison Matrix (`compareCompleteBuilds`)
- **Build Overview Cards**: Build name, intended PC purpose (`PC_BUILD_PURPOSE_LABELS`), selected shop, workflow status, compatibility outcome (`COMPATIBLE`, `INCOMPATIBLE`, `NEEDS_REVIEW`), estimated load watts, recommended PSU tier, missing core categories, and shop availability warnings.
- **Slot-by-Slot Comparison**: Classifies every represented hardware category slot across selected builds as:
  - `SHARED` (identical component & quantity across all builds)
  - `DIFFERENT` (different models/quantities across builds)
  - `PARTIAL_MISSING` (selected in some builds, omitted in others)
- **Zero Commercial Data**: No prices, discounts, subtotals, or shop internal quotes appear anywhere in customer build comparisons.
