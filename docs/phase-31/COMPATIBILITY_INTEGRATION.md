# Phase 31 – Compatibility Engine Integration (`COMPATIBILITY_INTEGRATION.md`)

Phase 31 directly reuses the Phase 21 deterministic compatibility engine and PSU calculator (`src/lib/compatibility/engine.ts`, `src/lib/compatibility/psu-calculator.ts`, `src/lib/compatibility/rules.ts`):
- **Single Source of Truth**: No compatibility rules or PSU wattage formulas are duplicated inside comparison or recommendation services.
- **Live Simulation**: Both alternative candidate selection and smart recommendation checks construct a virtual build snapshot (`[...otherItems, candidate]`) and evaluate `evaluateHardwareCompatibility` so socket, BIOS/chipset, DDR generation, RAM capacity/slots, GPU clearance, cooler height, motherboard form factor, PSU wattage headroom, and PSU connector requirements stay 100% consistent across Builder, Build Summary, Comparison, and Recommendations.
