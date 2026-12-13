# BuildMyRig – Phase 21 PSU Power Calculation Specification

Implemented in [src/lib/compatibility/psu-calculator.ts](file:///d:/My%20Project/BuildMyRig/src/lib/compatibility/psu-calculator.ts).

## 1. Calculation Formula

```
estimatedSystemLoadWatts =
    cpuWatts
  + gpuWatts
  + motherboardMemoryWatts
  + storageWatts
  + coolingAndFansWatts
  + peripheralsExpansionWatts

loadWithSpikes = estimatedSystemLoadWatts + transientSpikeHeadroomWatts

recommendedPsuWatts =
  roundUpToStandardPsuTier(loadWithSpikes * headroomMultiplier)
```

Where:
- `headroomMultiplier`: default `1.25` (`+25%` efficiency & capacitor aging buffer, configurable via `CompatibilityEngineConfig`).
- `gpuSpikeAllowanceRatio`: default `0.25` applied to GPUs with `draw >= 150W` to accommodate modern transient power excursions.
- `roundUpToStandardPsuTier(watts)`: floors non-zero systems at `350W` and rounds up to the nearest `50W` commercial PSU increment (`Math.ceil(Math.max(watts, 350) / 50) * 50`).

## 2. Subsystem Allowances & Fallbacks

| Category (`slug`) | Power Source Used | Fallback / Notes | Connector Demand Emitted |
| --- | --- | --- | --- |
| `processor` | `peakWatts` if documented; otherwise `Math.round(tdpWatts * 1.25)` for turbo boost power | Missing `tdpWatts` & `peakWatts` adds to `missingPowerData` and flags `NEEDS_REVIEW` | `cpuEps8Pin`: `2` if `draw >= 140W`, else `1` |
| `gpu` | `(peakWatts ?? tdpWatts) * quantity` | Missing GPU power draw adds to `missingPowerData`; `draw >= 150W` adds `Math.round(draw * 0.25)` transient allowance | Parses `specs.powerConnectors` (`"1x 16-pin"`, `"12VHPWR"`, `"2x 8-pin"`, `"6+2"`) |
| `motherboard` | `tdpWatts ?? 45` W per board (covers chipset, VRM losses, USB/audio) | Implicitly `45W` if CPU selected without motherboard | `motherboard24Pin = 1`; optional `specs.epsConnectors` |
| `ram` | `5W * sticksInKit * quantity` | Assumes `sticksInKit = 1` if omitted | — |
| `ssd` | `8W` (NVMe / PCIe) or `4W` (SATA) per drive | SATA SSD increments `sataPower` | `sataPower += quantity` when SATA interface |
| `hdd` | `10W` per mechanical drive (accounts for spin-up) | — | `sataPower += quantity` |
| `cpu-cooler` | `18W` (`AIO` / `CUSTOM_LOOP` pump + fans) or `6W` (`AIR`) | Defaults to `"AIR"` (`6W`) | `sataPower += 1` when `AIO` |
| `case-fans` | `4W * packCount * quantity` | Defaults to `packCount = 1` | — |
| `wifi-adapter`, `bluetooth-adapter`, `accessories` | `5W * quantity` | General peripheral/header allowance | — |

## 3. PSU Status Classification

- **`COMPATIBLE`**: PSU selected, `wattageRating >= recommendedPsuWatts`, and `missingPowerData.length === 0`. (Note: PSU connector validation still runs separately in `PSU_CONNECTORS_FIT`, so high-wattage units missing `16-pin` or `8-pin` PCIe connectors are still flagged `INCOMPATIBLE`!)
- **`INCOMPATIBLE`**: PSU `wattageRating < estimatedSystemLoadWatts`.
- **`NEEDS_REVIEW`**: Core parts empty, no PSU selected yet, PSU missing `wattageRating`, `wattageRating` sits between continuous load and `recommendedPsuWatts`, or `missingPowerData` is non-empty.

## 4. Disclosed Assumptions & Non-Measured Disclaimer

Every `PsuPowerRecommendation` includes:
> *"Estimated wattage only — calculated from manufacturer TDP ratings, subsystem allowances, and transient spike headroom; never an exact wall measurement."*

Overclocking voltage excursions, RGB controller chains, and external USB-C PD charging draws from motherboard headers are not included in base subsystem budgets and justify the `+25%` headroom multiplier.
