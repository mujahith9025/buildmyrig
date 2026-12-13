# Phase 02 – Component Catalogue, Compatibility & PSU Requirements

**Audit Date:** 2026-12-11  
**Scope:** Canonical hardware & peripheral catalogue across all **18 required categories**, compatibility rules, and embedded PSU wattage calculation.  
**Commercial Privacy Constraint:** Master `components` records and all Customer-facing projections contain **ZERO price, cost, MRP, or margin fields**.

---

## 1. Universal Canonical Component Fields (All 18 Categories)

Every record in the master catalogue (`components`) carries:
- **Identity & Status:** `id` (UUID), `categoryId`, `slug` (valid non-empty slug), `skuCode` (unique manufacturer model/part code), `brand`, `name`, `shortSpecSummary`, `description`, `warrantyText`, `isActive`, `approvalStatus`.
- **Media:** `thumbnailUrl`, `galleryImages[]` (with explicit width/height for `CLS < 0.05`).
- **Search & Shop Context:** `searchTokens`, `popularityScore`, plus runtime join to `shop_component_inventory` (`availabilityStatus`: `IN_STOCK | ON_ORDER | OUT_OF_STOCK`, `leadTimeNote`).
- **Power:** `tdpWatts` / `estimatedLoadWatts` (where applicable).

---

## 2. Category-by-Category Technical Attribute Matrix (All 18 Categories)

| # | Category | Role in Builder | Browsing & Filter Attributes | Compatibility & Configuration Attributes |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Processor (CPU)** | Core (Required, Qty 1) | `brand` (`AMD \| Intel`), `series` (`Ryzen 5/7/9`, `Core Ultra`, `Core i3/i5/i7/i9`), `cores`, `threads`, `boostClockGhz`, `hasIgpu` (`Boolean`) | `socket` (`AM5`, `AM4`, `LGA1851`, `LGA1700`, etc.), `supportedRamTypes[]` (`DDR5`, `DDR4`, `DDR3`), `maxMemorySpeedMhz`, `baseTdpWatts`, `peakWatts` (used by PSU engine), `includesStockCooler` (`Boolean`), `pcieGen` (`4.0 \| 5.0`). |
| **2** | **Motherboard** | Core (Required, Qty 1) | `brand`, `chipset`, `formFactor`, `wifiBuiltIn` (`Boolean`), `pcieX16Gen`, `m2SlotCount` | `socket` (must match CPU), `supportedRamType` (`DDR5 \| DDR4 \| DDR3`), `ramSlots` (`2 \| 4 \| 8`), `maxRamGb`, `maxRamSpeedMhz`, `formFactor` (`mini-itx \| micro-atx \| atx \| e-atx \| workstation`), `m2Slots[]` (key/gen/max length), `sataPorts` (`Int`), `epsConnectors` (`8-pin \| 8-pin + 8-pin`), `estimatedWatts` (`30–80W`), `argbHeaders`. |
| **3** | **RAM (Memory)** | Core (Required, Multi-Kit/Qty) | `brand`, `ddrGeneration` (`DDR5 \| DDR4 \| DDR3`), `totalCapacityGb`, `speedMhz`, `casLatency`, `rgb` (`Boolean`) | `ddrGeneration` (must match CPU & Motherboard), `capacityPerStickGb`, `sticksInKit` (`1 \| 2 \| 4`), `speedMhz`, `heightMm` (for air cooler clearance), `wattsPerStick` (`2–10W`). Builder tracks `totalSticks <= motherboard.ramSlots` & `totalGb <= motherboard.maxRamGb`. |
| **4** | **Graphics Card (GPU)** | Core (Required unless `cpu.hasIgpu === true`, Qty 1–2*) | `brand` (`NVIDIA \| AMD \| Intel`), `chipsetModel`, `vramGb`, `vramType` (`GDDR6/6X/7`), `fanCount` (`1 \| 2 \| 3`), `pcieGen` | `lengthMm` (checked vs `cabinet.maxGpuLengthMm`), `slotWidth` (`2 \| 2.5 \| 3 \| 3.5` slots), `tdpWatts`, `recommendedMinPsuWatts`, `powerConnectors[]` (`8-pin`, `2x 8-pin`, `16-pin / 12V-2x6`), `displayOutputs`. |
| **5** | **SSD (Solid State Drive)** | Core (Required Primary, Multi-Qty) | `brand`, `interfaceType` (`NVMe Gen5 \| NVMe Gen4 \| NVMe Gen3 \| SATA 2.5"`), `capacityGb`, `readSpeedMbps`, `heatsinkIncluded` | `formFactor` (`M.2 2280 \| M.2 2242 \| 2.5" SATA`), `slotRequirement` (`m2` vs `sata`, checked against motherboard M.2/SATA port counts), `watts` (`3–15W`). |
| **6** | **HDD (Hard Disk Drive)** | Optional (Multi-Qty) | `brand`, `capacityGb`, `rpm` (`5400 \| 7200`), `cacheMb`, `workloadClass` (`Desktop \| NAS \| Enterprise`) | `formFactor` (`3.5" \| 2.5"`), `interface` (`SATA III`), `watts` (`3–11W`), consumes `1` SATA port & `1` cabinet drive bay (`3.5"` / `2.5"`). |
| **7** | **Power Supply (PSU / SMPS)** | Core (Required, Qty 1) | `brand`, `wattage` (`450W–2000W`), `efficiencyRating` (`80+ Bronze/Gold/Platinum/Titanium`), `modularity` (`Non \| Semi \| Full`) | `wattage` (must be `>= recommendedPsuWatts`), `formFactor` (`ATX \| SFX \| SFX-L`), `lengthMm` (vs `cabinet.maxPsuLengthMm`), `atxStandard` (`ATX 2.x \| ATX 3.0 \| ATX 3.1`), `native16PinCount`, `pcie8PinCount`, `eps8PinCount`. |
| **8** | **Cabinet (PC Case)** | Core (Required, Qty 1) | `brand`, `color`, `caseType` (`Mini Tower \| Mid Tower \| Full Tower \| Panoramic`), `sidePanel` (`Tempered Glass \| Mesh`), `preinstalledFans` | `supportedMoboFormFactors[]` (`mini-itx`, `micro-atx`, `atx`, `e-atx`), `maxGpuLengthMm`, `maxCoolerHeightMm`, `supportedRadiatorSizesMm[]` (`120`, `240`, `280`, `360`, `420`), `maxPsuLengthMm`, `supportedPsuFormFactors[]` (`ATX`, `SFX`), `driveBays35`, `driveBays25`, `maxFanSlots`, `frontUsbC` (`Boolean`). |
| **9** | **CPU Cooler** | Core (Required unless `cpu.includesStockCooler` & user accepts stock, Qty 1) | `brand`, `coolerType` (`Air Tower \| Low-Profile Air \| AIO Liquid`), `radiatorSizeMm` (`null \| 120 \| 240 \| 280 \| 360 \| 420`), `rgb` (`Boolean`) | `supportedSockets[]` (must include `cpu.socket`), `heightMm` (if Air: `<= cabinet.maxCoolerHeightMm`), `radiatorSizeMm` (if Liquid: must be in `cabinet.supportedRadiatorSizesMm`), `tdpCoolingCapacityWatts`, `estimatedWatts` (`5–30W`). |
| **10** | **Case Fans** | Optional (Multi-Qty) | `brand`, `sizeMm` (`120 \| 140`), `packCount` (`1 \| 3 \| 5`), `rgbType` (`None \| ARGB \| RGB`), `pwm` (`Boolean`), `airflowCfm` | `fanSizeMm`, `totalFanUnits` (`<= cabinet.maxFanSlots - cabinet.preinstalledFans` advisory), `connectorType` (`3-pin \| 4-pin PWM \| Proprietary hub`), `wattsPerFan` (`~3–5W`). |
| **11** | **Monitor** | Optional Peripheral (Multi-Qty) | `brand`, `screenSizeInch`, `resolution` (`1080p \| 1440p \| 4K \| Ultrawide`), `panelType` (`IPS \| VA \| OLED \| TN`), `refreshRateHz`, `responseTimeMs`, `adaptiveSync` | `inputs[]` (`HDMI 2.0/2.1`, `DisplayPort 1.4/2.1`, `USB-C`), matched against GPU/Motherboard display outputs (`advisory`). |
| **12** | **Keyboard** | Optional Peripheral | `brand`, `sizeLayout` (`Full \| TKL \| 75% \| 65% \| 60%`), `switchType` (`Mechanical \| Hall Effect \| Membrane`), `connectivity` (`Wired \| 2.4GHz \| Bluetooth \| Tri-Mode`), `backlight` | `interfaceType` (`USB-A \| USB-C \| Wireless Dongle`), `osCompatibility[]`. |
| **13** | **Mouse** | Optional Peripheral | `brand`, `sensorDpi`, `weightGrams`, `connectivity` (`Wired \| Wireless \| Tri-Mode`), `ergonomics` (`Right \| Ambidextrous`) | `interfaceType` (`USB-A \| Wireless Dongle \| Bluetooth`), `pollingRateHz`. |
| **14** | **Headset** | Optional Peripheral | `brand`, `driverSizeMm`, `connectivity` (`3.5mm \| USB \| Wireless 2.4GHz \| Bluetooth`), `micType`, `surround` | `interfaceType`, `platformSupport[]`. |
| **15** | **Wi-Fi & Bluetooth Adapters** | Optional Expansion | `brand`, `wifiStandard` (`Wi-Fi 6 \| Wi-Fi 6E \| Wi-Fi 7`), `bluetoothVersion` (`5.2 \| 5.3 \| 5.4`), `formFactor` (`PCIe x1 Card \| USB Dongle`) | `interface` (`PCIe x1` checked for free slot vs GPU thickness, or `USB`), `osSupport[]`; displays advisory if Motherboard already has `wifiBuiltIn: true`. |
| **16** | **UPS (Uninterruptible Power Supply)** | Optional Power Protection | `brand`, `capacityVa` (`600VA \| 1000VA \| 1100VA \| 1500VA \| 2000VA \| 3000VA`), `outputWatts`, `waveType` (`Pure Sine \| Simulated Sine`), `backupMinutesEst` | `capacityVa` compared against `calculatedRequiredUpsVa` (`Math.round(load / 0.9) / 0.6` from PSU engine) with `"Insufficient VA"` warning if undersized; `outputWatts >= psuLoadWatts`. |
| **17** | **Operating System** | Optional Software | `vendor` (`Microsoft \| Linux Distro`), `edition` (`Windows 11 Home \| Windows 11 Pro \| Ubuntu LTS \| None`), `licenseType` (`OEM \| Retail \| Open Source`) | `architecture` (`64-bit`), `tpmRequired` (`Boolean`), `minRamGb`, `minStorageGb` (checked against build RAM/SSD). |
| **18** | **Accessories** | Optional Add-Ons (Multi-Qty) | `brand`, `subCategory` (`Webcam \| Mousepad \| Gaming Chair \| Cables/DP/HDMI \| Thermal Paste \| Vertical GPU Mount \| Capture Card \| Speakers`), `compatibilityTag` | `subCategory`, `interfaceOrMountType`, `notes` (e.g., thermal paste, GPU support bracket, DP 1.4/2.1 cable). |

*\*Note: Multi-GPU (`>1`) optional or capped per unresolved compatibility scope; primary consumer builds default to 1 GPU.*

---

## 3. Hardware Compatibility Rules Engine (`COMPAT-01`)

- **Description:** Shared deterministic TypeScript validation engine running identically on Customer Builder UI (`< 50ms` response) and Backend Enquiry/Save validation.
- **User Role:** `CUSTOMER` (live feedback), `SHOP_OWNER` (enquiry badge), `SUPER_ADMIN` (rule metadata).
- **Blocking Compatibility Rules (Prevent `"Compatible"` badge / block submit unless resolved):**
  1. `motherboard.socket === cpu.socket`
  2. `ram.ddrGeneration === motherboard.supportedRamType` AND `cpu.supportedRamTypes.includes(ram.ddrGeneration)`
  3. `totalRamSticks <= motherboard.ramSlots` AND `totalRamGb <= motherboard.maxRamGb`
  4. `cabinet.supportedMoboFormFactors.includes(motherboard.formFactor)`
  5. `gpu.lengthMm <= cabinet.maxGpuLengthMm`
  6. If Air Cooler: `cooler.heightMm <= cabinet.maxCoolerHeightMm`; If Liquid AIO: `cabinet.supportedRadiatorSizesMm.includes(cooler.radiatorSizeMm)`
  7. `cooler.supportedSockets.includes(cpu.socket)`
  8. `m2SsdCount <= motherboard.m2SlotCount` AND `(sataSsdCount + hddCount) <= motherboard.sataPorts`
  9. `psu.wattage >= recommendedPsuWatts` (or blocking if `psu.wattage < fullLoadWatts`) AND `psu.formFactor` supported by `cabinet.supportedPsuFormFactors` AND `psu.lengthMm <= cabinet.maxPsuLengthMm`
  10. `psu.native16PinCount` / `pcie8PinCount` satisfies `gpu.powerConnectors` (unless verified adapter policy)
- **Advisory / Warning Rules (Allowed with explicit customer acknowledgment):**
  1. `!cpu.hasIgpu && gpu == null` → *"Processor has no integrated graphics; add a GPU for display output."*
  2. `psu.wattage >= fullLoadWatts && psu.wattage < recommendedPsuWatts` → *"PSU covers base load but falls below recommended headroom (+25%/+40%)."*
  3. `ups.capacityVa < requiredUpsVa` → *"Selected UPS VA is lower than recommended for full-load backup."*
  4. `motherboard.wifiBuiltIn && wifiAdapter != null` → *"Selected motherboard already includes built-in Wi-Fi."*
  5. `!cpu.includesStockCooler && cooler == null` → *"This CPU does not include a stock cooler."*

---

## 4. Embedded PSU Wattage Calculation Specification (`PSU-01`)

Adapts NukePC's verified `Kf()` engine (`07_backend_analysis/PSU_CALCULATION_LOGIC.md`) directly inside the BuildMyRig Custom PC Builder:
- **Load Sum:** `fullLoadWatts = round(cpuPeakWatts + gpuTdpWatts + moboWatts + coolerWatts + ramTotalWatts + storageTotalWatts + fansWatts + 15W fixed USB/RGB overhead)`.
- **Headroom Multiplier:** Configurable via Platform Settings (`ADM-12`), default **`1.25×` (+25%)** standard (or **`1.40×` (+40%)** upgrade headroom toggle).
- **Recommended Wattage:** `requiredWatts = max(round(fullLoadWatts * headroom), gpu.recommendedMinPsuWatts ?? 0)` → mapped to smallest standard PSU tier `[450, 550, 650, 750, 850, 1000, 1200, 1300, 1600, 2000]`.
- **Telemetry Outputs:** `fullLoadWatts`, `recommendedPsuWatts`, `estimated12VAmps = round((fullLoadWatts / 12) * 10) / 10`, `requiredEpsPins` (`8-pin` vs `8-pin + 8-pin` if `cpuPeakWatts >= 180W`), `requires16Pin` (`ATX 3.0/3.1`), `recommendedEfficiency` (`80+ Bronze / Gold / Platinum`), and `recommendedUpsVa = smallestTier([600..3000] >= round(fullLoadWatts / 0.9) / 0.6)`.
- **Commercial Restriction:** **No TNPDCL electricity ₹ bill calculator and no PSU retail price tiers appear on Customer UI.**
