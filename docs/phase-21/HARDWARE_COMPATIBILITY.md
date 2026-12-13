# BuildMyRig – Phase 21 Hardware Compatibility Architecture

## 1. Objective & Design Principles

Phase 21 replaces preliminary compatibility heuristics with a centralized, deterministic, versioned validation system:
- **Engine Version:** `21.1.0` (`COMPATIBILITY_ENGINE_VERSION`)
- **Three-Outcome Honesty Model:** Every check produces strictly `COMPATIBLE`, `INCOMPATIBLE`, or `NEEDS_REVIEW`. Missing or incomplete manufacturer specifications **never** silently return `COMPATIBLE`.
- **Server & Client Shared Deterministic Core:** The pure validation modules under `src/lib/compatibility/` run identically in the customer workspace (`PcBuilderWorkspace`) for instant feedback and on the server (`saveCustomerBuild`, `updateBuilderDraftState`, and `POST /api/v1/builder/compatibility`) for trusted validation and persisted snapshots.
- **Zero Commercial Leakage:** Every DTO, snapshot, and API response excludes purchase prices, internal selling prices, margins, discounts, and build totals.

## 2. Module Architecture

- [src/lib/compatibility/types.ts](file:///d:/My%20Project/BuildMyRig/src/lib/compatibility/types.ts) — Typed `CompatibilityRuleFinding`, `PsuPowerRecommendation`, `CompatibilityEngineReport`, `RuleOutcome`, and `CompatibilityEngineConfig`.
- [src/lib/compatibility/psu-calculator.ts](file:///d:/My%20Project/BuildMyRig/src/lib/compatibility/psu-calculator.ts) — `calculatePsuRequirements()` and `parseGpuRequiredConnectors()` computing additive subsystem draw, GPU transient spike headroom, `+25%` efficiency headroom, standard 50W-tiered recommendations, and required power connectors.
- [src/lib/compatibility/rules.ts](file:///d:/My%20Project/BuildMyRig/src/lib/compatibility/rules.ts) — Independent rule evaluators across CPU/Motherboard, RAM, GPU/Cabinet/Expansion, Air/AIO Coolers, Chassis Form Factors, M.2/SATA Storage Lanes, PSU Wattage/Connectors/Form Factor, Display Output, Monitor Refresh, and UPS Backup Capacity.
- [src/lib/compatibility/engine.ts](file:///d:/My%20Project/BuildMyRig/src/lib/compatibility/engine.ts) — `evaluateHardwareCompatibility()` aggregator computing `overallOutcome`, `visualState`, `dbStatus`, partitioned findings, `missingSpecGaps`, and `psuReport`.
- [src/lib/builder/compatibility.ts](file:///d:/My%20Project/BuildMyRig/src/lib/builder/compatibility.ts) — Clean compatibility bridge exporting `evaluateBuilderConfiguration()` so Phases 19–21 builder, draft, and build-saving flows share a single source of truth.
- [src/components/customer/compatibility-report-panel.tsx](file:///d:/My%20Project/BuildMyRig/src/components/customer/compatibility-report-panel.tsx) — Mobile-first verification report & PSU calculator panel integrated into `/builder` and `/my-builds/[id]`.

## 3. Outcome Mapping (`overallOutcome` -> `visualState` -> `dbStatus`)

| Condition | `overallOutcome` | `visualState` | Database `compatibility_status` |
| --- | --- | --- | --- |
| Any finding has `status === "INCOMPATIBLE"` | `INCOMPATIBLE` | `INCOMPATIBLE` | `INCOMPATIBLE` |
| Missing required core slots (no hard errors) | `NEEDS_REVIEW` | `MISSING_COMPONENTS` | `COMPATIBLE_WITH_WARNINGS` or `COMPATIBLE` |
| Core complete + missing catalogue attributes or `MISSING_DATA` findings | `NEEDS_REVIEW` | `INCOMPLETE_SPECS` | `COMPATIBLE_WITH_WARNINGS` |
| Core complete + advisory `NEEDS_REVIEW` findings | `NEEDS_REVIEW` | `COMPATIBLE_WITH_WARNINGS` | `COMPATIBLE_WITH_WARNINGS` |
| Core complete + zero errors + zero `NEEDS_REVIEW` findings | `COMPATIBLE` | `COMPATIBLE` | `COMPATIBLE` |

## 4. Saved Build Snapshot Persistence

When `saveCustomerBuild()` writes to PostgreSQL (`public.pc_builds`), `compatibility_report` stores:
- `engineVersion` (`"21.1.0"`), `validatedAt` (ISO timestamp), `overallOutcome`
- Full rule-by-rule `findings` array and `psuReport` (`estimatedSystemLoadWatts`, `recommendedPsuWatts`, subsystem `breakdown`, `requiredConnectors`, `psuStatus`, `missingPowerData`)
- `errors`, `warnings`, `missingCategories`, and `missingSpecGaps`

Both `/my-builds/[id]` and future Shop Owner / Super Admin review views read structured Phase 21 diagnostics directly without recomputing from ambiguous text, while gracefully displaying pre-Phase 21 builds stored under earlier formats.

## 5. Unsupported Cases & Known Limitations

1. **Motherboard QVL Memory Lists:** Exact memory-module part-number QVLs vary per BIOS revision and sub-SKU; XMP/EXPO frequencies exceeding JEDEC/documented board ceilings are surfaced as `NEEDS_REVIEW` instead of assuming stability.
2. **Dynamic Physical Interference Beyond Published Maxima:** Top-mounted AIO radiator thickness conflicting with tall VRM heatsinks or tall RAM heatspreaders cannot be fully verified without 3D CAD coordinates per case/board pair; cases without published `supportedRadiatorSizesMm` fall back to `NEEDS_REVIEW`.
3. **PCIe Slot Bifurcation & Lane Sharing Matrix:** Complex board-specific M.2 / PCIe lane-sharing rules rely on admin-entered `storageSlots.sharedLaneNote` strings and trigger `NEEDS_REVIEW` when noted.
4. **Live Shop Approval Workflows:** Master catalogue readiness depends on Super Admin data population in Stage 3; missing attributes intentionally surface as actionable `NEEDS_REVIEW` gaps rather than blocking exploration or fabricating defaults.
