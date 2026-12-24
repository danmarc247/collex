# Design: Hub Sector 1 Gear Foundry and Rig Inspection

## Architecture & Data Flow
1. **Pure Sim State** (`src/sim/items/weaponRack.ts`):
   - Defines Zod schema for weapon unlocks (`Record<WeaponClass, boolean>`) and calibration levels (`Record<WeaponClass, number>` spanning `0..15`).
   - Integrated into `save.ts` with backward-compatible defaults.
   - The rack view reads owned weapons and their calibration; nothing writes a second set of flags.

2. **Hub Weapon Rack View** (`src/game/view/level/hubWeaponRack.ts`):
   - Instanced WebGPU/TSL meshes (`three/webgpu`, `three/tsl`) rendering 5 silhouette models for Halberd, Baton, Shotgun, Rifle, and Proptool.
   - Unlocked weapons glow with neon sodium/cyan highlights; locked silhouettes render as dim wireframe/metallic placeholders.
   - Fully compatible with `?forceWebGL=1` (WebGL 2 fallback).

3. **Rig Inspection Pad**:
   - Floor pad beside Dr. Solis in Outpost-04. The interact key opens the character sheet, which starts on the character with the 3D rig.
   - The pad lies inside the reach of Dr. Solis' station. Options: move the pad, shrink the reach of the station, or let the pad win inside its circle. Chosen: the pad wins, so nothing moves and the talk still opens one step beside it.

4. **Feedback of a calibration**:
   - The event of the sale names the station; the view finds the bench in the level. No position goes through the simulation.
   - The panel compares calibration levels between two states, so it works at every bench and for worn and carried items. It clears when the panel closes.
   - Calibration happens at the bench, not in the character sheet, so the numbers stand in the bench panel.
