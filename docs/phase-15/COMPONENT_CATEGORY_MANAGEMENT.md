# Phase 15 – Component Category Management (`/admin/categories`)

## 1. Seeded 19 Categories (`SEEDED_CATEGORY_SLUGS`)

1. `processor` — Processor *(Required, Qty 1)*
2. `motherboard` — Motherboard *(Required, Qty 1)*
3. `ram` — RAM *(Required, Max 4)*
4. `gpu` — Graphics Card *(Max 2)*
5. `ssd` — SSD *(Required, Max 4)*
6. `hdd` — HDD *(Max 4)*
7. `psu` — Power Supply *(Required, Qty 1)*
8. `cabinet` — Cabinet *(Required, Qty 1)*
9. `cpu-cooler` — CPU Cooler *(Qty 1)*
10. `case-fans` — Case Fans *(Max 12)*
11. `monitor` — Monitor *(Max 3)*
12. `keyboard` — Keyboard
13. `mouse` — Mouse
14. `headset` — Headset
15. `wifi-adapter` — Wi-Fi Adapter
16. `bluetooth-adapter` — Bluetooth Adapter
17. `ups` — UPS
18. `os` — Operating System
19. `accessories` — Accessories *(Max 10)*

---

## 2. Category Management Operations (`src/services/category.service.ts`)

- **UI:** `src/components/admin/admin-categories-client.tsx` (`AdminCategoriesClient`).
- **APIs:** `GET /api/v1/admin/categories`, `POST /api/v1/admin/categories`, `PATCH /api/v1/admin/categories/[id]`, `DELETE /api/v1/admin/categories/[id]`, `POST /api/v1/admin/categories/[id]/image`.
- **Safe Deletion Guard (`deleteOrDeactivateCategory`):** Queries dependent `components` count; if `> 0`, refuses hard deletion with HTTP `409 CONFLICT` so admins safely deactivate (`is_active = false`) instead.
