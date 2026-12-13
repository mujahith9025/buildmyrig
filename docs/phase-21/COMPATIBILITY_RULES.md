# BuildMyRig – Phase 21 Compatibility Rules Matrix

Every rule returns an explicit `CompatibilityRuleFinding` with `ruleId`, `ruleName`, `categoryPair`, `status` (`COMPATIBLE` | `INCOMPATIBLE` | `NEEDS_REVIEW`), `severityClass`, `componentsInvolved`, `explanation`, `technicalValues`, `missingInfo`, `suggestedAction`, and `validatedAt`.

## 1. Processor & Motherboard

| Rule ID | Condition Checked | `COMPATIBLE` | `INCOMPATIBLE` | `NEEDS_REVIEW` |
| --- | --- | --- | --- | --- |
| `CPU_MOBO_SOCKET` | CPU `socket` vs Motherboard `socket` | Case-insensitive match | Non-matching sockets | Either `socket` is missing |
| `CPU_MOBO_CHIPSET_BIOS` | `cpu.specs.architecture`/`generation` against `mobo.specs.supportedCpuGenerations` & `requiresBiosUpdateFor` | Architecture listed natively without required flash | Architecture missing from `supportedCpuGenerations` | `cpuGen` listed under `requiresBiosUpdateFor`, OR `cpuGen`/`supportedCpuGenerations` omitted |

*Important guardrail:* Matching socket alone skips chipsets only when socket fails (`CPU_MOBO_SOCKET` conflict); when sockets match, `CPU_MOBO_CHIPSET_BIOS` still prevents false confirmation if CPU architecture or chipset BIOS metadata is missing.

## 2. Memory (RAM) & Motherboard / CPU

| Rule ID | Condition Checked | `COMPATIBLE` | `INCOMPATIBLE` | `NEEDS_REVIEW` |
| --- | --- | --- | --- | --- |
| `RAM_MOBO_DDR` | `mobo.ddrGeneration` vs `ram.ddrGeneration` | DDR generation matches | DDR4 vs DDR5 mismatch | Either generation missing |
| `RAM_MOBO_CAPACITY_SLOTS` | Total sticks (`sticksInKit * quantity`) vs `mobo.specs.ramSlots`; total GB vs `maxRamGb` | Fits within slots and max capacity | Exceeds DIMM slot limit or capacity limit | `ramSlots`, `maxRamGb`, `sticksInKit`, or `totalCapacityGb` missing |
| `RAM_FREQ_ECC` | ECC flag vs `mobo.specs.supportsEcc`; kit `frequencyMhz` vs `min(mobo.maxMemorySpeedMhz, cpu.maxMemorySpeedMhz)` | Non-ECC (or supported ECC) & clock within platform ceiling | ECC kit on `supportsEcc: false` motherboard | Frequency exceeds platform ceiling (may downclock to JEDEC) or frequency ceiling missing |

## 3. Graphics Card, Motherboard & Cabinet

| Rule ID | Condition Checked | `COMPATIBLE` | `INCOMPATIBLE` | `NEEDS_REVIEW` |
| --- | --- | --- | --- | --- |
| `GPU_CABINET_CLEARANCE` | `gpu.lengthMm` vs `cabinet.specs.maxGpuLengthMm`; `gpu.specs.slotThickness` vs `cabinet.specs.expansionSlots` | Length `<= maxGpuLengthMm` (and slot thickness fits if known) | `gpu.lengthMm > maxGpuLengthMm` or slot thickness > cabinet expansion slots | `gpu.lengthMm` or `maxGpuLengthMm` missing |
| `GPU_MOBO_EXPANSION` | `mobo.specs.pcieX16Slots` | `>= 1` x16 slot | `0` x16 slots | `pcieX16Slots` missing |

## 4. CPU Cooler, Processor & Cabinet

| Rule ID | Condition Checked | `COMPATIBLE` | `INCOMPATIBLE` | `NEEDS_REVIEW` |
| --- | --- | --- | --- | --- |
| `COOLER_CPU_SOCKET` | `cpu.socket` inside `cooler.specs.supportedSockets` | Socket listed | Socket unsupported | CPU socket or cooler `supportedSockets` missing |
| `COOLER_CABINET_CLEARANCE` (`AIR`) | `cooler.heightMm` vs `cabinet.specs.maxCpuCoolerHeightMm` | Height `<= maxCpuCoolerHeightMm` | Height exceeds clearance | Either height dimension missing |
| `COOLER_CABINET_CLEARANCE` (`AIO` / `CUSTOM_LOOP`) | `cooler.specs.radiatorSizeMm` inside `cabinet.specs.supportedRadiatorSizesMm` | Radiator size listed in cabinet support array | Radiator size not supported by cabinet | `radiatorSizeMm` or `supportedRadiatorSizesMm` missing |
| `CPU_STOCK_COOLER_CHECK` | Selected CPU without cooler where `includesStockCooler === false` | — | — | Advisory prompting compatible Air or Liquid cooler |

## 5. Motherboard & Cabinet Form Factor

| Rule ID | Condition Checked | `COMPATIBLE` | `INCOMPATIBLE` | `NEEDS_REVIEW` |
| --- | --- | --- | --- | --- |
| `MOBO_CABINET_FORM_FACTOR` | `mobo.formFactor` inside `cabinet.specs.supportedMoboFormFactors` (normalizing `mATX` / `Micro-ATX`) | Standoff form factor supported | Unsupported board size (e.g., ATX board in Mini-ITX case) | Either attribute missing |

## 6. Storage (SSD / HDD) & Motherboard

| Rule ID | Condition Checked | `COMPATIBLE` | `INCOMPATIBLE` | `NEEDS_REVIEW` |
| --- | --- | --- | --- | --- |
| `STORAGE_MOBO_INTERFACE` | Sum of M.2 drives vs `m2SlotCount`; SATA drives vs `sataPorts`; M.2 SATA drives vs `storageSlots.supportsM2Sata`; `storageSlots.sharedLaneNote` | Fits slots/ports cleanly with supported protocols | M.2 count > `m2SlotCount`, SATA count > `sataPorts`, or M.2 SATA on NVMe-only board | Missing interface/slot counts, undocumented `supportsM2Sata`, or shared PCIe/SATA lane note |

## 7. Power Supply (PSU)

| Rule ID | Condition Checked | `COMPATIBLE` | `INCOMPATIBLE` | `NEEDS_REVIEW` |
| --- | --- | --- | --- | --- |
| `PSU_WATTAGE_HEADROOM` | `psu.wattageRating` vs `estimatedSystemLoadWatts` & `recommendedPsuWatts` + missing power data | `>= recommendedPsuWatts` with no power metadata gaps | `< estimatedSystemLoadWatts` | Missing wattage/TDP specs or between continuous load and `+25%` recommended tier |
| `PSU_CONNECTORS_FIT` | `psu.specs.connectors` (`native16Pin`, `pcie8Pin`, `eps8Pin`, `sata`) vs computed connector demand | All native cable counts satisfy demand | Insufficient 16-pin, 8-pin PCIe, EPS 8-pin, or SATA connectors | PSU connector inventory or GPU connector specs missing |
| `PSU_CABINET_FORM_FACTOR` | `psu.formFactor` vs `cabinet.specs.supportedPsuFormFactors` | — (covered by PSU/case check) | Form factor unsupported (e.g., ATX PSU in SFX-only enclosure) | — |

## 8. System Peripherals & Workload

| Rule ID | Condition Checked | `INCOMPATIBLE` | `NEEDS_REVIEW` |
| --- | --- | --- | --- |
| `DISPLAY_OUTPUT_CHECK` | CPU selected without discrete GPU (`hasIgpu`) | `hasIgpu === false` | `hasIgpu === null` (unknown video capability) |
| `PURPOSE_GPU_ADVISORY` | Intensive visual purpose (`GAMING`, `VIDEO_EDITING`, `RENDERING_3D`, `STREAMING`) without GPU when `hasIgpu !== false` | — | Advisory recommending dedicated GPU |
| `MONITOR_GPU_SUITABILITY` | High-refresh monitor (`>= 144Hz`) without dedicated GPU | — | Advisory on integrated graphics frame-rate limits |
| `UPS_CAPACITY_CHECK` | UPS `specs.maxOutputWatts` (or `capacityVa * 0.6` estimate) vs `recommendedPsuWatts` / `estimatedSystemLoadWatts` | — | Under-capacity UPS or undocumented VA/watt rating |
