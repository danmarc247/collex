# Design: Hub Sector 1 Gear Foundry and Rig Inspection

## Architecture & Data Flow
1. **Pure Sim State** (`src/sim/items/weaponRack.ts`):
   - Defines Zod schema for weapon unlocks (`Record<WeaponClass, boolean>`) and calibration levels (`Record<WeaponClass, number>` spanning `0..15`).
   - Integrated into `save.ts` with backward-compatible defaults.
   - Pure-sim functions update unlock flags and calibration levels deterministically without touching `three` or DOM.

2. **Hub Weapon Rack View** (`src/game/view/level/hubWeaponRack.ts`):
   - Instanced WebGPU/TSL meshes (`three/webgpu`, `three/tsl`) rendering 5 silhouette models for Halberd, Baton, Shotgun, Rifle, and Proptool.
   - Unlocked weapons glow with neon sodium/cyan highlights; locked silhouettes render as dim wireframe/metallic placeholders.
   - Fully compatible with `?forceWebGL=1` (WebGL 2 fallback).

3. **Rig Inspection Pad & Character Sheet Integration**:
   - Floor pad mesh placed adjacent to Dr. Maren Solis in Outpost-04 (`projection_sanctuary`).
   - Interaction trigger opens the 3-column Character Sheet directly into Rig Calibration & 3D K-04 Viewport mode (`src/game/hud/characterSheet.ts`).

4. **Visual & HUD Feedback**:
   - Diegetic spark/servo particle burst triggered via WebGPU TSL point clusters on successful calibration level increments.
   - HUD floating stat delta reporting (`rollCounter` style toast/counter).
