# Design: Sector 01 Character & 3D Rig Visual Polish

## Architecture & Components
- **`src/game/view/actors/heroMesh.ts`**: Assembles Unit K-04 geometry using Three.js WebGPU / TSL materials (`MeshPhysicalNodeMaterial`), implementing the 3-material split (glossy ceramic helmet `#F5F5F7`, matte charcoal carapace `#1C1C1E`, asymmetric arterial-crimson right pauldron `#FF2442`, titanium bracers/boots `#8C8C94`).
- **`src/game/view/actors/playerGlow.ts`**: Provides TSL emission nodes linked to active combat ailments (`burn`, `poison`, `shock`, `low_hp`) and dynamic point light (`k04_player_light`).
- **`src/game/view/items/weaponMounts.ts`**: Manages weapon attachment synchronisation for the 5 Sector 01 weapon classes (`halberd`, `baton`, `shotgun`, `rifle`, `proptool`) with shared cached geometry and zero frame-lag swaps.
- **`src/game/view/level/shadows.ts` & `tilesets.ts`**: Configures texel-snapped PCF shadows (`1024` for low/mid, `2048` for high/ultra, `radius: 2.5`) and pure `#000000` matte void framing for unwalkable ceilings and wall tops.
- **`src/game/hud/characterModal.ts`**: Implements the 3-column Character Sheet modal with an integrated orbital 3D viewport supporting mouse drag, touch, keyboard, and gamepad rotation, with strict render loop pausing on modal close (`<= 16.6 ms`).

## Data Flow & State Integration
1. ECS components (`AilmentComponent`, `InventoryComponent`, `EquipmentComponent`) feed live status and equipment data into view bindings.
2. `heroMesh.ts` updates TSL `userData` emissive properties and weapon socket attachments during the render sync phase.
3. Character Sheet orbital viewport runs an isolated render pass when open, unsubscribing immediately on close to maintain 60 FPS performance.

## Correctness & Verification Plan
- Unit tests verifying weapon attachment mapping, shadow parameter bounds, and TSL emissive node structure.
- Browser integration tests verifying zero-lag weapon swaps, stable orbital camera rotation, and correct PCF shadow resolution.
