# Phase 04 – Component Data Model & Extensibility Architecture

**Date:** 2026-12-11  
**Scope:** Task 4 — Structured 18-category hardware model supporting fast compatibility queries and new categories without schema rewrites.

---

## 1. Design Pattern: Hybrid Core Columns + Validated `JSONB` Specs

Why **Hybrid (`components` typed core columns + `specs JSONB` + `component_categories.spec_schema`)** instead of 18 separate sparse subtype tables?
1. **No Schema Redesign for New Categories:** Adding Category #19 (e.g., *Capture Card*, *VR Headset*, *Sound Card*) requires only inserting a row into `component_categories` with its `spec_schema`, zero `CREATE TABLE` migrations.
2. **Fast Indexed Compatibility Queries:** The attributes used heavily in SQL `WHERE` clauses (`socket`, `ddr_generation`, `form_factor`, `tdp_watts`, `peak_watts`, `wattage_rating`, `has_igpu`, `length_mm`, `height_mm`) live as typed B-tree-indexed columns directly on `components`.
3. **Strict Category Validation:** Application & SQL/Zod validators enforce required keys inside `specs JSONB` per `category.slug`, while PostgreSQL `GIN (jsonb_path_ops)` accelerates arbitrary technical filtering (e.g., `refreshHz >= 144`, `vramGb >= 12`).

---

## 2. Seeded Categories (`component_categories` — All 18)

| Order | `slug` | Display Name | Required? | Multi-Qty? | Max Qty |
| :---: | :--- | :--- | :---: | :---: | :---: |
| 1 | `processor` | Processor (CPU) | Yes | No | 1 |
| 2 | `motherboard` | Motherboard | Yes | No | 1 |
| 3 | `ram` | RAM (Memory) | Yes | Yes | 4 |
| 4 | `gpu` | Graphics Card | Conditional (`!has_igpu`) | Yes (`<=2`) | 2 |
| 5 | `ssd` | SSD | Yes | Yes | 4 |
| 6 | `hdd` | HDD | No | Yes | 4 |
| 7 | `psu` | Power Supply | Yes | No | 1 |
| 8 | `cabinet` | Cabinet | Yes | No | 1 |
| 9 | `cpu-cooler` | CPU Cooler | Conditional (`!includes_stock_cooler`) | No | 1 |
| 10 | `case-fans` | Case Fans | No | Yes | 12 |
| 11 | `monitor` | Monitor | No | Yes | 3 |
| 12 | `keyboard` | Keyboard | No | No | 1 |
| 13 | `mouse` | Mouse | No | No | 1 |
| 14 | `headset` | Headset | No | No | 1 |
| 15 | `wifi-bluetooth` | Wi-Fi & Bluetooth Adapters | No | No | 1 |
| 16 | `ups` | UPS | No | No | 1 |
| 17 | `os` | Operating System | No | No | 1 |
| 18 | `accessories` | Accessories | No | Yes | 10 |

---

## 3. Core Column + `specs JSONB` Mapping Across All 18 Categories

| Category | Core Typed Columns on `components` | Structured `specs` JSONB Keys |
| :--- | :--- | :--- |
| **1. Processor** | `brand`, `model_name`, `socket`, `tdp_watts`, `peak_watts`, `has_igpu` | `manufacturer`, `series`, `cores`, `threads`, `baseClockGhz`, `boostClockGhz`, `supportedRamTypes[]`, `maxMemorySpeedMhz`, `includesStockCooler`, `pcieGen` |
| **2. Motherboard** | `brand`, `model_name`, `socket`, `ddr_generation` (or `supportedRamTypes`), `form_factor`, `peak_watts` | `chipset`, `supportedRamTypes[]`, `ramSlots`, `maxRamGb`, `maxRamSpeedMhz`, `biosVersionNote`, `biosFlashback`, `m2SlotCount`, `sataPorts`, `epsConnectors`, `wifiBuiltIn` |
| **3. RAM** | `brand`, `model_name`, `ddr_generation`, `peak_watts`, `height_mm` | `capacityPerStickGb`, `sticksInKit`, `totalCapacityGb`, `frequencyMhz`, `casLatency`, `wattsPerStick`, `rgb` |
| **4. Graphics Card** | `brand`, `model_name`, `length_mm`, `tdp_watts`, `peak_watts`, `wattage_rating` (`recommendedMinPsuWatts`) | `chipset`, `gpuFamily`, `vramGb`, `vramType`, `widthMm`, `slotWidth`, `powerRequirementWatts`, `powerConnectors[]` (`8-pin`, `16-pin`), `displayOutputs[]` |
| **5. SSD** | `brand`, `model_name`, `form_factor` (`M.2 2280` / `2.5"`), `peak_watts` | `interface` (`NVMe Gen5/4/3` / `SATA III`), `capacityGb`, `supportedConnection` (`M.2` / `SATA`), `readMbps`, `heatsinkIncluded` |
| **6. HDD** | `brand`, `model_name`, `form_factor` (`3.5"` / `2.5"`), `peak_watts` | `interface` (`SATA III`), `capacityGb`, `rpm`, `supportedConnection` (`SATA`), `workloadClass` |
| **7. Power Supply** | `brand`, `model_name`, `wattage_rating`, `form_factor` (`ATX` / `SFX`), `length_mm` | `efficiencyRating`, `modularity`, `atxStandard` (`ATX 2.x/3.0/3.1`), `connectors`: `{ native16Pin, pcie8Pin, eps8Pin, sata }` |
| **8. Cabinet** | `brand`, `model_name`, `form_factor` | `supportedMoboFormFactors[]`, `maxGpuLengthMm`, `maxCpuCoolerHeightMm`, `supportedRadiatorSizesMm[]`, `supportedPsuFormFactors[]`, `maxPsuLengthMm`, `driveBays35`, `driveBays25`, `maxFanSlots`, `preinstalledFans` |
| **9. CPU Cooler** | `brand`, `model_name`, `height_mm` (Air height), `peak_watts` | `coolerType` (`AIR` / `AIO`), `supportedSockets[]`, `radiatorSizeMm`, `tdpCoolingCapacityWatts`, `ramClearanceMm` |
| **10. Case Fans** | `brand`, `model_name`, `peak_watts` | `sizeMm` (`120` / `140`), `packCount`, `pwm`, `rgbType`, `connectorType`, `airflowCfm` |
| **11. Monitor** | `brand`, `model_name` | `screenSizeInch`, `resolution`, `panelType`, `refreshRateHz`, `responseTimeMs`, `inputs[]`, `adaptiveSync` |
| **12. Keyboard** | `brand`, `model_name` | `sizeLayout`, `switchType`, `connectivity`, `backlight`, `interfaceType` |
| **13. Mouse** | `brand`, `model_name` | `sensorDpi`, `weightGrams`, `connectivity`, `pollingRateHz`, `ergonomics` |
| **14. Headset** | `brand`, `model_name` | `driverSizeMm`, `connectivity`, `micType`, `surround`, `interfaceType` |
| **15. Wi-Fi & BT** | `brand`, `model_name` | `wifiStandard`, `bluetoothVersion`, `formFactor` (`PCIe x1` / `USB`), `osSupport[]` |
| **16. UPS** | `brand`, `model_name`, `wattage_rating` (`outputWatts`) | `capacityVa`, `outputWatts`, `waveType`, `batteryCount`, `outlets` |
| **17. Operating System** | `brand` (`Microsoft`/`Linux`), `model_name` | `edition`, `licenseType`, `architecture`, `tpmRequired`, `minRamGb`, `minStorageGb` |
| **18. Accessories** | `brand`, `model_name` | `subCategory`, `interfaceOrMountType`, `compatibilityNotes` |

---

## 4. Historical Snapshot Integrity (`pc_build_items` & `enquiry_items`)

- When a customer saves a build (`pc_build_items`) or submits an enquiry (`enquiry_items`), the system captures:
  - `component_id` (`ON DELETE SET NULL`)
  - Immutable `component_snapshot` / `specs_snapshot` (`{ brand, modelName, skuCode, categorySlug, keySpecs }`)
- Even if a Super Admin later edits a component's specs or soft-deletes (`deleted_at`) the master SKU, existing customer builds and historical shop enquiries remain 100% intact and readable.
