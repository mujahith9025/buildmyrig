# Interactive PC Builder Workflow (Phase 19)

## 1. End-to-End Customer Flow (`/builder`)

1. **Shop Binding**: Customer arrives via `/builder?shop=<slug>` or restored `bmr_selected_shop` session cookie (`BuilderShopContext` prompts selecting an approved shop if unset).
2. **Configuration Identity & Purpose**: Customer sets an editable **Custom Build Name** (`#builder-name-input`), chooses an optional **PC Purpose** (`GAMING`, `OFFICE_PRODUCTIVITY`, `PROGRAMMING_DEV`, `VIDEO_EDITING`, `RENDERING_3D`, `STREAMING`, `GENERAL_USE`, `OTHER`), and adds optional workload notes (`purposeNotes`).
3. **Category-by-Category Hardware Selection**:
   - **Core PC Components**: `Processor`, `Motherboard`, `RAM`, `Graphics Card`, `SSD`, `HDD`, `Power Supply`, `Cabinet`, `CPU Cooler`.
   - **Optional & Peripherals Accordion**: `Case Fans`, `Monitor`, `Keyboard`, `Mouse`, `Headset`, `Wi-Fi Adapter`, `Bluetooth Adapter`, `UPS`, `Operating System`, `Accessories`.
4. **Picker Sheet & Live Revalidation**: Clicking **Add <Category>** or **Change** opens a mobile-first bottom `Sheet` querying `GET /api/v1/components?category=<slug>&shop=<shopSlug>&availability=AVAILABLE_ONLY`. Selecting an item updates React state immediately, runs `evaluateBuilderConfiguration()`, and persists draft state via `PUT /api/v1/builder/draft`.
5. **Component Replacement & Removal**:
   - Replacing a component swaps only that slot (`replaceTargetComponentId`), preserves all valid remaining components, revalidates stock, and recalculates compatibility/power headroom immediately.
   - Multi-item slots (`allowMultiple = true`) display `- / qty / +` steppers bounded by `maxQuantity`.
6. **Save to Customer Account**: Authenticated customers tap **Save Build** (`POST /api/v1/builder/builds`) storing `pc_builds` and immutable `pc_build_items` snapshots viewable anytime under `/my-builds`. Guests are cleanly redirected to `/login?next=/builder` while draft selections stay intact in the server-validated cookie.
