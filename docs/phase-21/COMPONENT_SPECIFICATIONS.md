# BuildMyRig – Phase 21 Component Specification Metadata Guide

Phase 21 relies on existing PostgreSQL `public.components` columns and structured `specs` JSONB keys validated during Admin catalogue management (Stage 3 Phase 15), plus documented compatibility attributes below. When any required specification is `null` or omitted, the engine surfaces it verbatim in `missingInfo` and `missingSpecGaps` rather than fabricating defaults.

## 1. Required Compatibility Fields by Category

### Processor (`processor`)
- **Top-level columns:** `socket`, `ddr_generation`, `tdp_watts`, `peak_watts`, `has_igpu`
- **Structured `specs`:**
  - `architecture` or `generation` (e.g., `"Zen 4"`, `"14th Gen"`) — required for `CPU_MOBO_CHIPSET_BIOS`
  - `maxMemorySpeedMhz` — used by `RAM_FREQ_ECC`
  - `includesStockCooler` (`boolean`) — drives `CPU_STOCK_COOLER_CHECK`

### Motherboard (`motherboard`)
- **Top-level columns:** `socket`, `ddr_generation`, `form_factor`, `tdp_watts`
- **Structured `specs`:**
  - `chipset`, `supportedCpuGenerations` (`string[]`), optional `requiresBiosUpdateFor` (`string[]`), `biosInfo` (`string`)
  - `ramSlots` (`number`), `maxRamGb` (`number`), `maxMemorySpeedMhz` (`number`), `supportsEcc` (`boolean`)
  - `m2SlotCount` (`number`), `sataPorts` (`number`), `pcieX16Slots` (`number`)
  - `storageSlots`: optional `{ supportsM2Sata?: boolean, sharedLaneNote?: string }`
  - `epsConnectors`: optional `number`

### RAM (`ram`)
- **Top-level columns:** `ddr_generation`, `form_factor`
- **Structured `specs`:**
  - `sticksInKit` (`number`), `totalCapacityGb` (`number`), `frequencyMhz` (`number`), `memoryType` (`string`, checked for `"ECC"` vs `"Non-ECC"`)

### Graphics Card (`gpu`)
- **Top-level columns:** `tdp_watts`, `peak_watts`, `length_mm`
- **Structured `specs`:**
  - `powerConnectors` (`string[]`, e.g., `["1x 16-pin"]` or `["2x 8-pin"]`)
  - `slotThickness` (`number`, optional PCIe slot width check against cabinet)

### SSD / HDD (`ssd`, `hdd`)
- **Top-level columns:** `form_factor` (e.g., `"M.2 2280"`, `"2.5-inch"`, `"3.5-inch"`)
- **Structured `specs`:**
  - `interface` (`string`, e.g., `"NVMe PCIe 4.0"`, `"M.2 SATA"`, `"SATA III 6Gbps"`)
  - `capacityGb` (`number`)

### Power Supply (`psu`)
- **Top-level columns:** `form_factor` (e.g., `"ATX"`, `"SFX"`), `wattage_rating`, `length_mm`
- **Structured `specs`:**
  - `connectors`: `{ native16Pin?: number, pcie8Pin?: number, eps8Pin?: number, sata?: number }`

### Cabinet (`cabinet`)
- **Top-level columns:** `form_factor`
- **Structured `specs`:**
  - `supportedMoboFormFactors` (`string[]`)
  - `supportedPsuFormFactors` (`string[]`)
  - `maxGpuLengthMm` (`number`), `maxCpuCoolerHeightMm` (`number`), optional `maxPsuLengthMm` (`number`)
  - `supportedRadiatorSizesMm` (`number[]`), optional `expansionSlots` (`number`)

### CPU Cooler (`cpu-cooler`)
- **Top-level columns:** `height_mm` (required for `AIR`)
- **Structured `specs`:**
  - `coolerType`: `"AIR"` | `"AIO"` | `"CUSTOM_LOOP"`
  - `supportedSockets` (`string[]`)
  - `radiatorSizeMm` (`number`, required for `"AIO"` / `"CUSTOM_LOOP"`)

### Monitor & UPS (`monitor`, `ups`)
- **Monitor `specs`:** `refreshRateHz` (`number`), `resolution` (`string`)
- **UPS `specs`:** `capacityVa` (`number`), `maxOutputWatts` (`number`)
