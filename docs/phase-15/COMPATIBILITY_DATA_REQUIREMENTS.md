# Phase 15 – Compatibility Data Readiness Preparation (`Task 9`)

*(Note: Full runtime compatibility & PSU calculation executes in later builder phases; Phase 15 stores and validates the structured technical data required for those engines.)*

## 1. Compatibility & PSU Attribute Coverage (`assessCompatibilityReadiness`)

| Rule Domain | Attributes Stored & Verified | Missing-Data Behavior |
| --- | --- | --- |
| **CPU ↔ Motherboard** | `processor.socket`, `motherboard.socket`, `processor.tdp_watts`, `processor.has_igpu` | Flagged in `missingAttributes` (`ready = false`), preventing Admin auto-publish |
| **RAM Generation & Capacity** | `motherboard.ddr_generation`, `specs.ramSlots`, `specs.maxRamGb`, `ram.ddr_generation`, `specs.totalCapacityGb`, `specs.frequencyMhz`, `processor.specs.supportedRamTypes[]` | Flagged in Admin & displayed as `"Compatibility Attributes Under Review"` on `/components/[slug]` |
| **GPU & Cabinet Clearance** | `gpu.length_mm`, `gpu.specs.powerConnectors[]`, `cabinet.specs.supportedMoboFormFactors[]`, `cabinet.specs.maxGpuLengthMm`, `cabinet.specs.maxCpuCoolerHeightMm` | Missing clearance dimensions explicitly surfaced instead of falsely claiming compatibility |
| **CPU Cooler Clearance** | `cpu-cooler.height_mm` (Air) / `specs.radiatorSizeMm` (AIO), `specs.supportedSockets[]` | Enforced conditionally by `coolerType` |
| **PSU Wattage & Connectors** | `psu.wattage_rating`, `psu.form_factor`, `psu.specs.connectors` (`native16Pin`, `pcie8Pin`, `eps8Pin`, `sata`), `gpu.tdp_watts` | Supports future `fullLoadWatts` & headroom calculation cleanly |
| **Storage Interfaces** | `ssd/hdd.form_factor`, `specs.interface`, `specs.capacityGb`, `motherboard.specs.m2SlotCount`, `motherboard.specs.sataPorts` | Prevents M.2 vs SATA ambiguity |
