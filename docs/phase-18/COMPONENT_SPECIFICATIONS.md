# Component Specifications Architecture (`src/lib/catalogue/spec-sections.ts`)

## 1. Structured Category Specification Layouts

`buildComponentSpecSections(component)` renders category-aware specification sections on `/components/[slug]` and compact summary badges via `formatCompactCardSpecs(component)` on mobile cards.

| Category Slug | Displayed Structured Attributes |
|---|---|
| `processor` | Brand, Model, Socket, Architecture, Cores, Threads, Base & Boost Clock (GHz), TDP, Peak Watts, Integrated Graphics, Supported Memory, Max Memory Speed, PCIe Gen, Stock Cooler |
| `motherboard` | Socket, Chipset, Form Factor, DDR Generation, Supported RAM Types, RAM Slots, Max RAM Capacity (GB), M.2 Slots, SATA Ports, Expansion Slots, Power Connectors, BIOS Info |
| `ram` | DDR Generation, Total Capacity (GB), Capacity per Module, Module Count, Memory Speed (MHz), Memory Type, CAS Latency, Form Factor |
| `gpu` | Brand, Model, GPU Chipset, VRAM Capacity & Type, Length (mm), Width (mm), Slot Thickness, TDP/Peak Power, Recommended PSU (W), Power Connectors |
| `psu` | Rated Wattage (W), Efficiency Certification, Form Factor, Modularity, Available Connectors (`native16Pin`, `pcie8Pin`, `eps8Pin`, `sata`) |
| `ssd` / `hdd` | Capacity (GB), Interface (e.g. NVMe PCIe 4.0 / SATA III), Form Factor, Sequential Read/Write (MB/s), RPM (HDD) |
| `cabinet` | Form Factor, Supported Motherboard Form Factors, Max GPU Length (mm), Max CPU Cooler Height (mm), Radiator Support (mm), Fan Support |
| `cpu-cooler` | Cooler Type (`AIR | AIO | CUSTOM_LOOP`), Supported Sockets, Height / Radiator Size (mm), Clearance Notes |
| Peripherals, Networking, UPS, OS, Accessories | Category-specific structured JSONB spec fields (`screenSizeInches`, `resolution`, `refreshRateHz`, `panelType`, `connectivity`, `wirelessStandard`, `vaRating`, `edition`, `licenseType`, etc.) rendered cleanly with human-readable labels |

## 2. Missing Specification & Compatibility Transparency

- Missing specification keys are **never fabricated**; empty/null attributes are omitted cleanly.
- `assessCompatibilityReadiness()` checks essential build parameters (`socket`, `ddrGeneration`, `formFactor`, `tdpWatts`, `wattageRating`, `lengthMm`, `heightMm`, category `specs`). When attributes are missing, `/components/[slug]` displays a clear **Compatibility Attributes Under Review** warning banner listing `missingAttributes`.
