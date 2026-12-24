# Tasks: Sector IV — Blueprint & Bleached Space

- [x] 1.1 Implement the services of Outpost IV (recipes, shop, calibration, standing) in `src/sim/systems/outpostCommands.ts`
- [x] 1.2 Implement the `white_void` glare flash in `src/sim/systems/lateZoneHazards.ts`
- [x] 1.3 Implement the `schematic_vellum` drafting grid with its safe squares in the same module
- [x] 1.4 Implement the `frost_monolith` cryo field on the chill meter in the same module
- [x] 1.5 Draw the Zones and their effects: floors and light in `src/game/view/level/`, enemy, boss and hazard effects in `src/game/view/fx/sectors/`
- [x] 1.6 Shop, restock, recipes and calibration of Outpost IV in the station panels (`src/game/hud/stations/outpostShop.ts`, `outpostBench.ts`); no zone hazard meters
- [x] 1.7 Add unit tests in `hubBleach.test.ts` for the services of Outpost IV
- [x] 1.8 Add unit tests in `lateZoneHazards.test.ts` for glare, drafting grid, cryo field and determinism
- [x] 1.9 Browser test of the effects on WebGL 2 (`tests/browser/sectorEffects.browser.test.ts`): visible in every phase, no shader compiled during play
- [x] 1.10 Run `npm run verify` and attach verification evidence and screenshots — tested and pushed in a1b53d19
- [x] 1.11 (`Collex-dfz0`) Route: shared rules and run of a Zone for Sectors IV and V, deploy, floors, boss, extraction, death, save and load; tests in `tests/unit/sim/sectorTransitions.test.ts`
- [x] 1.12 (`Collex-x2f6`, `Collex-2thy`) The operators of Outposts III and IV sign the way onward, `travel_hub` leads there, and the gate starts the chosen Zone
- [x] 1.13 (`Collex-9wpb`) Gate panel of Outposts II to V: own Zones and the reason why the way onward is closed; owner signs off the look
