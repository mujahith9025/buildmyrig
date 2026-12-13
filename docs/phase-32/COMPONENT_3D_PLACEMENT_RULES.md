# Phase 32 – Component 3D Placement & Coordinate Rules

## 1. Coordinate Convention (`src/lib/three/coordinate-system.ts`)
- **Units**: `1 Three.js world unit = 1 meter` (`SCALE_MM_TO_M = 0.001`).
- **Origin `(0, 0, 0)`**: Bottom center of cabinet footprint (`y = 0` studio floor).
- **Orientation (Right-Handed Y-Up)**:
  - `+Y`: Roof / top exhaust & AIO radiator zone.
  - `+Z`: Front intake bezel & intake fan column.
  - `-Z`: Rear motherboard I/O & PSU exhaust chamber.
  - `+X`: Tempered glass viewing side panel.
  - `-X`: Steel motherboard tray chamber.

## 2. Category Placement (`build3DAssemblyPlan`)
- **Motherboard**: Sized dynamically (`ATX 305x244mm`, `Micro-ATX 244x244mm`, `Mini-ITX 170x170mm`, `E-ATX 305x277mm`) on `motherboardCenter`.
- **CPU / RAM / M.2 SSD / Air & Liquid Cooler**: Anchored relative to `motherboardCenter` socket and DIMM offset coordinates (`heightMm` & `sticksInKit` respected); AIO coolers render both CPU pump block + top radiator at `topRadiatorCenter`.
- **GPU**: Anchored at PCIe expansion offset from rear I/O (`lengthMm`, `slotWidth`, `widthMm`). Highlights red if `GPU_CABINET_CLEARANCE` fails in the Phase 21 engine!
- **PSU & Storage**: Positioned in bottom shroud `psuBayCenter` and front `driveBayCenter`.
- **Non-Chassis Items**: Monitors, keyboards, mice, headsets, UPS units, OS licenses, and external adapters are cleanly separated into `unvisualizedComponents` instead of being forced inside the case.
