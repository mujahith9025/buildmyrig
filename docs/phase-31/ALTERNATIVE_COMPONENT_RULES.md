# Phase 31 – Alternative Component Rules (`ALTERNATIVE_COMPONENT_RULES.md`)

## 1. Trigger & Filtering Pipeline (`findCompatibleAlternatives`)
When a customer inspects an unavailable (`OUT_OF_STOCK`, `TEMPORARILY_UNAVAILABLE`, `DISCONTINUED`, `NOT_STOCKED`) or conflicting build component, [`getAlternativeComponentsForSlot`](file:///d:/My%20Project/BuildMyRig/src/services/comparison.service.ts) retrieves active approved master components from the same `category_id` enriched with the selected shop's availability.

## 2. Compatibility & Availability Filtering
- `DISCONTINUED` SKUs at the selected shop are strictly excluded.
- Each candidate is simulated inside a copy of the customer's active build using `evaluateHardwareCompatibility`. Candidates producing `INCOMPATIBLE` hard conflicts (socket mismatch, DDR incompatibility, GPU length clearance violation, insufficient PSU connectors/wattage) are excluded cleanly.
- Missing specs or unverified BIOS rules classify the candidate explicitly as `NEEDS_REVIEW` rather than `COMPATIBLE`, attaching concrete limitation messages.
- Ranking prioritizes: `COMPATIBLE` over `NEEDS_REVIEW`, then `AVAILABLE` > `LIMITED` > `OUT_OF_STOCK` > `TEMPORARILY_UNAVAILABLE` > `NOT_STOCKED`.
