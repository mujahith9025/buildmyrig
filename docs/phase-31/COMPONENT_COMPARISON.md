# Phase 31 – Individual Component Comparison (`COMPONENT_COMPARISON.md`)

## 1. Supported Categories & Specification Alignment
Implemented in [`compareComponentsByCategory`](file:///d:/My%20Project/BuildMyRig/src/lib/comparison/engine.ts):
- **Processors (`processor`)**: Manufacturer, Model, Socket, Architecture/Gen, Core Count, Thread Count, Base & Boost Frequency, TDP, Integrated Graphics, Supported Memory.
- **Motherboards (`motherboard`)**: Socket, Chipset, Form Factor, Supported RAM Type, RAM Slots, Max RAM Capacity, M.2 Slots, BIOS Information.
- **RAM (`ram`)**: DDR Generation, Total Capacity, Frequency, Module Configuration (`sticks x capacity`), Form Factor, CAS Latency.
- **Graphics Cards (`gpu`)**: GPU Chipset, VRAM Capacity, Memory Type, Power Draw (TDP/Peak), Recommended PSU, Card Length, Power Connectors.
- **SSDs & HDDs (`ssd`, `hdd`)**: Capacity, Interface, Form Factor, Sequential Read/Write or Spindle Speed.
- **Power Supplies (`psu`)**: Rated Output (W), Efficiency Rating, Modularity, Form Factor, Connectors.
- **Cabinets (`cabinet`) & CPU Coolers (`cpu-cooler`)**: Supported Motherboard Form Factors, Max GPU Length, Max Cooler Height, Radiator Support, Supported Sockets.
- **Monitors (`monitor`) & Other Categories**: Screen Size, Resolution, Refresh Rate, Panel Type, Ports/Connectivity, with structured fallback for other active categories.

## 2. Rules & Constraints
- **Category Enforcement**: Only 2–4 components of the same `category.slug` can be compared side by side; mixed unrelated categories throw `400 VALIDATION_ERROR`.
- **Missing Specs & No Fake Benchmarks**: Missing fields explicitly render `"Not specified"` and increment `missingSpecCount`; synthetic benchmark scores or FPS claims are never fabricated.
- **Mobile-First Stacked Layout**: [`CompareWorkspaceClient`](file:///d:/My%20Project/BuildMyRig/src/components/customer/compare-workspace-client.tsx) renders responsive attribute cards instead of forcing wide horizontal tables on 320px–430px screens, plus a **Show Differences Only** toggle.
- **Price Privacy**: Enforced via `assertCustomerPricePrivacy` across DTOs and API responses.
