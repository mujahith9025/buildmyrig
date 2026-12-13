# Phase 32 – Cabinet Model Specification (`CABINET_MODEL_SPECIFICATION.md`)

## 1. Archetype Library (`src/lib/three/cabinet-library.ts`)
`resolveCabinetModelSpec` maps any catalogue `cabinet` component (or null fallback) to one of 4 structured chassis archetypes, dynamically expanded to honor real manufacturer clearance specs (`maxGpuLengthMm`, `maxCpuCoolerHeightMm`, `supportedMoboFormFactors`, `supportedRadiatorSizesMm`):

| Archetype | Default Dimensions (mm) | Supported Boards | Default Max GPU / Cooler |
|---|---|---|---|
| `MID_TOWER_ATX` | `215 x 460 x 430` | ATX, Micro-ATX, Mini-ITX | `350 mm` / `165 mm` |
| `COMPACT_MATX` | `205 x 395 x 385` | Micro-ATX, Mini-ITX | `315 mm` / `155 mm` |
| `FULL_TOWER_EATX` | `235 x 515 x 485` | E-ATX, ATX, Micro-ATX, Mini-ITX | `400 mm` / `185 mm` |
| `MINI_ITX_SFF` | `175 x 320 x 335` | Mini-ITX | `280 mm` / `135 mm` |

Each archetype defines deterministic internal `mountingZones`: `motherboardCenter`, `psuBayCenter`, `psuShroudHeightMm`, `driveBayCenter`, `frontFanCenter`, `topRadiatorCenter`, and `rearFanCenter`.
