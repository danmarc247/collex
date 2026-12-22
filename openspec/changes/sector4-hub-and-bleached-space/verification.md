# Verification Traceability: sector4-hub-and-bleached-space

Planned test targets:
- Unit suite: `hubBleach.test.ts` (hub calibration tier progression), `lateZoneHazards.test.ts` (glare, drafting grid, cryo field)
- Browser suite: `bleachedZones.browser.test.ts` (TSL high-key white emission, wireframe grid projection, frost monolith refraction, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Photometric glare accumulation in white void | `tests/unit/sim/lateZoneHazards.test.ts` | Collex-ta5j.2 | Passed 2026-12-22 at commit 94ff7e6: `npx vitest run tests/unit/sim/lateZoneHazards.test.ts` (20 of 20) |
| CAD wireframe grid alignment snapping and cover | `tests/unit/sim/lateZoneHazards.test.ts` | Collex-ta5j.3 | Passed 2026-12-22 at commit 94ff7e6: `npx vitest run tests/unit/sim/lateZoneHazards.test.ts` (20 of 20) |
| Cryo-lock freezing hazard and thermal refraction pacing | `tests/unit/sim/lateZoneHazards.test.ts` | Collex-ta5j.4 | Passed 2026-12-22 at commit 94ff7e6: `npx vitest run tests/unit/sim/lateZoneHazards.test.ts` (20 of 20) |
| Standing opens a recipe | `tests/unit/sim/hubBleach.test.ts` | Collex-ta5j.1, Collex-ta5j.7 | Passed 2026-12-22: `npx vitest run tests/unit/sim/hubBleach.test.ts` (9 of 9) |
| An offer is sold once per restock | `tests/unit/sim/hubBleach.test.ts` | Collex-ta5j.1, Collex-ta5j.7 | Passed 2026-12-22: `npx vitest run tests/unit/sim/hubBleach.test.ts` (9 of 9) |
| Calibration stops at the limit of the outpost | `tests/unit/sim/hubBleach.test.ts` | Collex-ta5j.1, Collex-ta5j.7 | Passed 2026-12-22: `npx vitest run tests/unit/sim/hubBleach.test.ts` (9 of 9) |
| Rarity limit of the character | `tests/unit/sim/hubBleach.test.ts` | Collex-ta5j.1, Collex-ta5j.7 | Passed 2026-12-22: `npx vitest run tests/unit/sim/hubBleach.test.ts` (9 of 9) |
| Refused in other outposts | `tests/unit/sim/hubBleach.test.ts` | Collex-ta5j.1, Collex-ta5j.7 | Passed 2026-12-22: `npx vitest run tests/unit/sim/hubBleach.test.ts` (9 of 9) |
| Every service has a button | `tests/browser/outpostServices.browser.test.ts` | Collex-ta5j.6 | Passed 2026-12-22 |
| The services of Outpost IV work from the panels | `tests/browser/outpostServices.browser.test.ts` | Collex-ta5j.6 | Passed 2026-12-22 |
| A closed service names the reason | `tests/browser/outpostServices.browser.test.ts` | Collex-ta5j.6 | Passed 2026-12-22 |
| One calibration at a time | `tests/browser/outpostServices.browser.test.ts` | Collex-ta5j.6 | Passed 2026-12-22 |
| Chain of conversions | `tests/unit/sim/outpostMoneyLoops.test.ts` | Collex-ta5j.6 | Passed 2026-12-22 |
| Bought and brought back | `tests/unit/sim/outpostMoneyLoops.test.ts` | Collex-ta5j.6 | Passed 2026-12-22 |
| Photometric glare accumulation in white void | Planned unit test (bleachedZones) | TBD | Pending implementation |
| CAD wireframe grid alignment snapping and cover | Planned unit test (bleachedZones) | TBD | Pending implementation |
| Cryo-lock freezing hazard and thermal refraction pacing | Planned unit test (bleachedZones) | TBD | Pending implementation |
| The chosen Zone starts | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| A locked Zone stays closed | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| Not from elsewhere | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| A Zone from start to end | Unit test (`tests/unit/sim/sectorTransitions.test.ts`, `tests/unit/sim/lateSectors.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| Game closed on floor 2 | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| Death on floor 2 | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| Replay | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| Zones missing | Unit tests (`tests/unit/sim/sectorTransitions.test.ts`, `tests/unit/hud/outpostGate.test.ts`) | Collex-9wpb | Test passed (2026-12-22); the look waits for the owner |
| Signature missing | Unit tests (`tests/unit/sim/sectorTransitions.test.ts`, `tests/unit/hud/outpostGate.test.ts`) | Collex-9wpb | Test passed (2026-12-22); the look waits for the owner |
| Open | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-x2f6 | Test passed (2026-12-22) |

## Additional checks outside the current scenarios

- Photometric glare accumulation in white void — Planned unit test (bleachedZones) — TBD — Pending implementation
- CAD wireframe grid alignment snapping and cover — Planned unit test (bleachedZones) — TBD — Pending implementation
- Cryo-lock freezing hazard and thermal refraction pacing — Planned unit test (bleachedZones) — TBD — Pending implementation
