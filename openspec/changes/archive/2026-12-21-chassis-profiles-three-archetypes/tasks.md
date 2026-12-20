# Tasks

## 1. Core Pure-Sim Chassis Profiles Implementation

- [x] 1.1 Implement pure-sim module `src/sim/systems/chassisProfiles.ts` defining Vanguard Breacher, Arc Technician, and Optic Marksman profiles, level tiers (early Lv 1–5, mid Lv 6–15, endgame Lv 16–30+), stat modifiers, and keystone combat triggers without using Math.random(), Date.now(), or frame deltas, and verify unit tests pass.
- [x] 1.2 Extend adaptive `SaveData` schema to persist `chassisProfileId` and verify save/load roundtrips preserve active profile state correctly.

## 2. Outpost Calibration Bench and UI Integration

- [x] 2.1 Implement Dr. Maren Solis's Calibration Bench interaction logic in outposts allowing free profile reconfiguration at levels 1 to 5 and Scrip/Alloy fee deduction at level 6 and above while preserving all inventory, equipment, level, and campaign progress, and verify via unit test.
- [x] 2.2 Audit all outpost and character sheet HUD UI strings and ensure zero occurrences of the forbidden word "class", replacing with "Chassis Profile", and verify UI renders profile names correctly.

## 3. Comprehensive Verification and Test Suite

- [x] 3.1 Implement unit tests in `tests/` covering all scenarios for Chassis Profile selection, universal equipment equippability, level-tier stat divergence curves, keystone triggers, and calibration bench reconfigurations, and verify `npm test` passes.
- [x] 3.2 Run `npm run verify` and attach verification evidence confirming all checks pass successfully.

## Workflow follow-up

- Archive the change after review requirements are satisfied.
- Verify the archived result.
