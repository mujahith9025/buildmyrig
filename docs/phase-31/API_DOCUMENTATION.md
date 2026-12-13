# Phase 31 – Comparison & Recommendation API Documentation

All endpoints enforce `assertCustomerPricePrivacy`, input sanitization (`sanitizeAndAssertComparisonInput`), and Zod schema validation.

| Endpoint | Auth | Purpose |
|---|---|---|
| `GET /api/v1/compare/components?ids=...&shop=...&buildId=...` | Public / Optional Customer | Side-by-side spec comparison for 2–4 same-category master components; rejects `?minPrice=` / unrelated categories |
| `POST /api/v1/compare/builds` | Customer Required | Compares 2–4 customer-owned saved PC builds (`buildIds[]`) cleanly |
| `GET /api/v1/compare/saved` | Customer Required | Lists saved component/build comparisons |
| `POST /api/v1/compare/saved` | Customer Required | Persists a comparison configuration (`COMPONENTS` / `BUILDS`, `2–4` IDs) |
| `DELETE /api/v1/compare/saved/[id]` | Customer Required | Removes an owned saved comparison |
| `POST /api/v1/recommendations` | Public / Optional Customer | Evaluates rule-based build recommendations for draft `items[]` or `buildId`, `purpose`, and `shopSlug` |
| `POST /api/v1/recommendations/alternatives` | Public | Finds compatibility-checked & stock-ranked alternatives for a target `componentId` |
| `POST /api/v1/recommendations/decision` | Customer Required | Persists `ACCEPTED` or `REJECTED` feedback without modifying saved `pc_builds` |
