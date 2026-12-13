# Component Selection Rules & Baseline Compatibility Engine

## 1. Required vs. Optional Categories (`src/lib/builder/selection-rules.ts`)

- **Core Required Steps (6)** tracked by `computeBuilderProgress()`:
  1. `Processor` (`processor`)
  2. `Motherboard` (`motherboard`)
  3. `RAM` (`ram`)
  4. `Storage` — satisfied by selecting either `SSD` (`ssd`) or `HDD` (`hdd`)
  5. `Power Supply` (`psu`)
  6. `Cabinet` (`cabinet`)
- **Conditional / Optional Hardware**:
  - `Graphics Card` (`gpu`): optional when CPU includes integrated graphics (`hasIgpu === true`) and workload does not require discrete GPU; flags a **Needs Review** advisory when `hasIgpu === false` or when purpose is `GAMING` / `VIDEO_EDITING` / `RENDERING_3D` / `STREAMING`.
  - `CPU Cooler` (`cpu-cooler`): advised when `specs.includesStockCooler === false`.
  - Peripherals & Networking (`case-fans`, `monitor`, `keyboard`, `mouse`, `headset`, `wifi-adapter`, `bluetooth-adapter`, `ups`, `os`, `accessories`): optional.

## 2. Multi-Item Quantity Caps (`resolveCategoryBuilderRules`)

- **Single-Item (`allowMultiple = false`, `maxQuantity = 1`)**: `processor`, `motherboard`, `gpu`, `psu`, `cabinet`, `cpu-cooler`, `wifi-adapter`, `bluetooth-adapter`, `ups`, `os`, `keyboard`, `mouse`, `headset`.
- **Multi-Item (`allowMultiple = true`)**: `ram` (max 4), `ssd` (max 6), `hdd` (max 6), `case-fans` (max 10), `monitor` (max 4), `accessories` (max 10) — also respecting DB `component_categories.allow_multiple` and `max_quantity`.
- `validateCategoryQuantities()` blocks duplicate `componentId` entries and quantities exceeding category caps (`400 VALIDATION_ERROR`).

## 3. Baseline Compatibility & Wattage Evaluation (`src/lib/builder/compatibility.ts`)

`evaluateBuilderConfiguration()` evaluates:
- Estimated full system load (`estimatedLoadWatts`) and `+25%` PSU tier (`recommendedPsuWatts`).
- CPU <-> Motherboard socket compatibility (`blocking`).
- Motherboard <-> RAM DDR generation & DIMM slot count limits (`blocking`).
- GPU length vs. Cabinet `maxGpuLengthMm` (`blocking`).
- Cooler height vs. Cabinet `maxCpuCoolerHeightMm` (`blocking`).
- PSU `wattageRating` vs. estimated load (`blocking`) and recommended `+25%` tier (`warning`).
- Incomplete master specification readiness (`INCOMPLETE_SPECS` — never marks compatible when compatibility attributes are null).
