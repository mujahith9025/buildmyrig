# Phase 31 – Smart Recommendation Engine (`SMART_RECOMMENDATION_ENGINE.md`)

## 1. Deterministic Rule-Based Engine
Because no approved external/paid AI provider is configured in `src/lib/env.ts`, BuildMyRig uses a pure deterministic recommendation engine ([`evaluateSmartRecommendations`](file:///d:/My%20Project/BuildMyRig/src/lib/recommendations/engine.ts)) grounded strictly in structured catalogue specs, Phase 21 compatibility checks, PSU headroom calculation, intended PC purpose, and live shop stock.

## 2. Recommendation Rules Implemented
1. **`RESOLVE_CPU_MOBO_SOCKET`**: Suggests socket-matching motherboards when a CPU/motherboard socket conflict is detected.
2. **`RESOLVE_GPU_CLEARANCE`**: Suggests cabinets supporting the GPU's `lengthMm` when a cabinet clearance failure is detected.
3. **`ADD_REQUIRED_PSU` / `UPGRADE_PSU_HEADROOM`**: Suggests PSUs meeting `evaluation.recommendedPsuWatts` and native power connectors.
4. **`WORKLOAD_DEDICATED_GPU`**: Suggests discrete GPUs when a CPU lacks integrated graphics (`hasIgpu === false`) or when intended usage is `GAMING`, `VIDEO_EDITING`, `RENDERING_3D`, or `STREAMING`.
5. **`WORKLOAD_RAM_CAPACITY`**: Targets `>= 32 GB` for `VIDEO_EDITING` / `RENDERING_3D` and `>= 16 GB` for `GAMING` / `PROGRAMMING_DEV` / `STREAMING` when current selected memory is lower.
6. **`ADD_PRIMARY_SSD` / `WORKLOAD_SSD_CAPACITY`**: Suggests SSD storage (`>= 500 GB` baseline or `>= 1000 GB` for heavy workloads).
7. **`ADD_REQUIRED_CPU_COOLER`**: Suggests compatible aftermarket cooling when `cpu.specs.includesStockCooler === false`.
8. **`WORKLOAD_MONITOR_PAIRING`**: Suggests workload-suited monitors (`>= 120 Hz` for gaming) when none is selected.

## 3. Limitations
- Suggestions evaluate candidates present in the approved master catalogue pool; if a shop does not stock a candidate, availability is explicitly flagged (`OUT_OF_STOCK` / `NOT_STOCKED`).
- Exact FPS, render speed, and thermal curves cannot be predicted without verified benchmarks and are never fabricated.
