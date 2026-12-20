# Verification: Sector 1 Zone Clearance Overview and Hub Gating

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Sector 1 zones start uncleared | Planned unit test (`tests/sectorProgress.test.ts`) | bd-sec-1 | Unit test assertion on initial state |
| Zone transitions to cleared upon completion | Planned unit test (`tests/sectorProgress.test.ts`) | bd-sec-2 | Unit test assertion on zone clearance |
| Overview reports accurate counts and remaining zones | Planned unit test (`tests/sectorProgress.test.ts`) | bd-sec-3 | Unit test assertion on `getSector1Overview` |
| Travel to Outpost II rejected when zones remain uncleared | Planned unit test (`tests/sectorProgress.test.ts`) | bd-sec-4 | Unit test assertion on `canTravelToHub` |
| Final zone clearance unlocks Outpost II | Planned unit test (`tests/sectorProgress.test.ts`) | bd-sec-5 | Unit test assertion on event emission and travel |
| HUD renders zone checklist and progress | Planned browser test (`tests/sectorOverviewHUD.test.ts`) | bd-sec-6 | Browser DOM check for checklist badges |
| Final sector predicate returns false until all required sectors completed | Planned unit test (`tests/sectorProgress.test.ts`) | bd-sec-7 | Unit test assertion on `isFinalSectorUnlocked` |
