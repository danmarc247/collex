# Proposal: Hub Sector 1 Gear Foundry and Rig Inspection

Inspired by `sector1_polish_plan.md` (`sector1-weapons-and-gear`, `gorgeous-character-sheet-and-inventory`, `slick-animated-hud-and-ux-overhaul`), we introduce a physical **Weapon Rack & Calibration Rig Inspection Pad** in Outpost-04 (`projection_sanctuary`) next to Dr. Maren Solis. This gives players a tangible hub prop to track weapon unlocks across the 5 Sector 01 weapon classes and an inspection pad to open the 3-column Character Sheet directly into Rig Calibration & 3D K-04 Viewport mode.

## Why
- Outpost-04 currently lacks a diegetic weapon showcase reflecting K-04's progression through the 5 weapon classes (Halberd, Baton, Shotgun, Rifle, Proptool).
- Inspecting or upgrading gear requires navigating menu abstractions; tying it to a physical Rig Inspection Pad near Dr. Maren Solis anchors gear upgrading in the world.
- Upgrading calibration levels needs satisfying diegetic feedback (sparks/servo pulse at the bench) combined with stat delta reporting in the HUD.

## What Changes
- **Physical Hub Weapon Rack** (`src/game/view/level/hubWeaponRack.ts`): Instanced WebGPU/TSL silhouette meshes for the 5 weapon classes, dynamically displaying unlocked status based on pure-sim unlock state.
- **Rig Inspection Pad**: A glowing floor pad next to Dr. Maren Solis in Outpost-04 that opens the 3-column Character Sheet into Rig Calibration mode upon interaction.
- **Visual Calibration Feedback**: Diegetic spark/servo particle pulse at the prop on calibration upgrades (`0..15`), accompanied by `rollCounter` stat delta feedback in the HUD.
- **Pure-sim Unlock & Calibration Tracking** (`src/sim/items/weaponRack.ts`): Zod-validated persistence in `save.ts` with backward-compatible defaults.
