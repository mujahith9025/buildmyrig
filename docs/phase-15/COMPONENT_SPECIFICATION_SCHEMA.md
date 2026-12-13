# Phase 15 – Structured Category Specification Schemas (`src/lib/validation/catalogue.ts`)

Every component's `specs` payload is validated against its category rule set (`validateSpecsForCategory()`) instead of unvalidated free text:

| Category Slug | Core Typed Columns on `components` | Required / Validated `specs JSONB` Attributes |
| --- | --- | --- |
| `processor` | `socket`, `tdp_watts`, `peak_watts`, `has_igpu` | `cores`, `threads`, `supportedRamTypes[]`, `baseClockGhz?`, `boostClockGhz?`, `maxMemorySpeedMhz?` |
| `motherboard` | `socket`, `ddr_generation`, `form_factor`, `peak_watts` | `chipset`, `ramSlots`, `maxRamGb`, `m2SlotCount`, `sataPorts`, `expansionSlots?`, `biosInfo?` |
| `ram` | `ddr_generation`, `height_mm` | `capacityPerStickGb`, `sticksInKit`, `totalCapacityGb`, `frequencyMhz`, `memoryType?` |
| `gpu` | `length_mm`, `tdp_watts`, `wattage_rating` | `chipset`, `vramGb`, `widthMm?`, `slotWidth?`, `powerConnectors[]` |
| `psu` | `wattage_rating`, `form_factor`, `length_mm` | `efficiencyRating`, `modularity?`, `connectors` (`native16Pin`, `pcie8Pin`, `eps8Pin`, `sata`) |
| `ssd` / `hdd` | `form_factor` | `capacityGb`, `interface`, `readMbps?`, `writeMbps?`, `rpm?` |
| `cabinet` | `form_factor` | `supportedMoboFormFactors[]`, `maxGpuLengthMm`, `maxCpuCoolerHeightMm`, `supportedRadiatorSizesMm[]`, `fanSupport?` |
| `cpu-cooler` | `height_mm` | `coolerType` (`AIR` \| `AIO` \| `CUSTOM_LOOP`), `supportedSockets[]`, `radiatorSizeMm?`, `clearanceNote?` |
| `case-fans` | `peak_watts` | `sizeMm`, `packCount`, `pwm?`, `connectorType?` |
| `monitor` | — | `screenSizeInch`, `resolution`, `refreshRateHz`, `panelType`, `connectivity[]` |
| `keyboard` / `mouse` / `headset` | — | Category-specific `layout`, `switchType`, `sensorDpi`, `driverSizeMm`, `connectivity` |
| `wifi-adapter` / `bluetooth-adapter` | — | `wifiStandard` / `bluetoothVersion`, `interface` |
| `ups` | `wattage_rating` | `capacityVa`, `outputWatts`, `waveType?` |
| `os` / `accessories` | — | `edition`, `licenseType`, `architecture`, `subCategory`, `compatibilityNotes` |
