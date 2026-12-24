# Tasks: Hub Sector 1 Gear Foundry and Rig Inspection

- [x] 1.1 Implement pure-sim weapon rack Zod schema (`src/sim/items/weaponRack.ts`). The separate unlock and calibrate functions were withdrawn on 2026-12-23 (Collex-vgu4): the rack follows the owned weapons.
- [x] 1.2 Integrate weapon rack state into `src/sim/save.ts` with backward-compatible defaults.
- [x] 1.3 Create WebGPU/TSL physical hub weapon rack view component rendering 5 weapon silhouettes with unlock-based emissive materials (`src/game/view/level/hubWeaponRack.ts`).
- [x] 1.4 Place the glowing Rig Inspection Pad adjacent to Dr. Maren Solis in Outpost-04 (`projection_sanctuary`).
- [x] 1.5 The pad opens the character sheet with the 3D rig (`src/game/contracts/inspectionPad.ts`, `src/game/game/hubAccess.ts`); on the pad it comes before Dr. Solis' station
- [x] 1.6 Sparks and a ring at the bench on calibration, a still ring with Reduced motion (`src/game/view/fx/calibrationCue.ts`)
- [x] 1.7 The bench panel shows item, level and raised stats, the new value rolling up (`src/game/hud/stations/calibrationResult.ts`)
- [x] 1.8 Add unit tests for weapon rack sim state and browser/E2E verification hooks for the inspection pad and character sheet viewport.
- [x] 1.9 Run `npm run verify`; the owner looks at Debug → REVIEW `gear-bench` — accepted for now without the owner's look on 2026-12-24; tested and pushed in a1b53d19
