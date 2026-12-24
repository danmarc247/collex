# Tasks: Hub Sector 1 Gear Foundry and Rig Inspection

- [x] 1.1 Implement pure-sim weapon rack Zod schema (`src/sim/items/weaponRack.ts`). The separate unlock and calibrate functions were withdrawn on 2026-12-23 (Collex-vgu4): the rack follows the owned weapons.
- [x] 1.2 Integrate weapon rack state into `src/sim/save.ts` with backward-compatible defaults.
- [x] 1.3 Create WebGPU/TSL physical hub weapon rack view component rendering 5 weapon silhouettes with unlock-based emissive materials (`src/game/view/level/hubWeaponRack.ts`).
- [x] 1.4 Place the glowing Rig Inspection Pad adjacent to Dr. Maren Solis in Outpost-04 (`projection_sanctuary`).
- [ ] 1.5 Wire pad interaction to open the 3-column Character Sheet directly into Rig Calibration & 3D K-04 Viewport mode (`src/game/hud/characterSheet.ts`).
- [ ] 1.6 Implement diegetic spark and servo pulse particle effects at the bench prop on calibration upgrades.
- [ ] 1.7 Add `rollCounter` stat delta HUD toast feedback for calibration upgrades.
- [x] 1.8 Add unit tests for weapon rack sim state and browser/E2E verification hooks for the inspection pad and character sheet viewport.
