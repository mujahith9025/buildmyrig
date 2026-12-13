# Phase 31 – Recommendation Explanations & Customer Controls

## 1. Explanation Structure (`SmartBuildRecommendation`)
Every generated suggestion discloses:
- **`suggestedComponent`**: Exact brand, model, SKU, and specifications (`PublicComponentDto`).
- **`reason`**: Deterministic explanation tied to the triggered rule and selected workload.
- **`relatedComponents`**: Existing build parts evaluated alongside the suggestion.
- **`compatibilityOutcome`**: `COMPATIBLE` or `NEEDS_REVIEW`.
- **`availabilityStatus`**: Exact selected-shop status (`AVAILABLE`, `LIMITED`, `OUT_OF_STOCK`, `TEMPORARILY_UNAVAILABLE`, `NOT_STOCKED`).
- **`specImprovement`**: Measurable technical difference (e.g., `Upgrades memory capacity from 16 GB to 32 GB`).
- **`limitations`**: Explicit caveats when compatibility specs or shop stock are unverified.

## 2. Customer Agency (`recommendation_decisions`)
- Customers choose **Accept & Apply** (updates local builder draft state without overwriting their saved build until they explicitly save), **Inspect**, or **Dismiss** (`REJECTED`).
- Authenticated feedback decisions persist in `public.recommendation_decisions` without automatically mutating `pc_builds` or `pc_build_items`.
