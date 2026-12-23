# Verification Traceability: sector4-hub-and-bleached-space

Planned test targets:
- Unit suite: `hubBleach.test.ts`, `bleachedZones.test.ts` (hub calibration tier progression, photometric glare accumulation, CAD wireframe alignment snapping, cryo-lock freeze hazard determinism)
- Browser suite: `bleachedZones.browser.test.ts` (TSL high-key white emission, wireframe grid projection, frost monolith refraction, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Standing opens a recipe | `tests/unit/sim/hubBleach.test.ts` | Collex-ta5j.1, Collex-ta5j.7 | Passed 2026-12-22: `npx vitest run tests/unit/sim/hubBleach.test.ts` (9 of 9) |
| An offer is sold once per restock | `tests/unit/sim/hubBleach.test.ts` | Collex-ta5j.1, Collex-ta5j.7 | Passed 2026-12-22: `npx vitest run tests/unit/sim/hubBleach.test.ts` (9 of 9) |
| Calibration stops at the limit of the outpost | `tests/unit/sim/hubBleach.test.ts` | Collex-ta5j.1, Collex-ta5j.7 | Passed 2026-12-22: `npx vitest run tests/unit/sim/hubBleach.test.ts` (9 of 9) |
| Rarity limit of the character | `tests/unit/sim/hubBleach.test.ts` | Collex-ta5j.1, Collex-ta5j.7 | Passed 2026-12-22: `npx vitest run tests/unit/sim/hubBleach.test.ts` (9 of 9) |
| Refused in other outposts | `tests/unit/sim/hubBleach.test.ts` | Collex-ta5j.1, Collex-ta5j.7 | Passed 2026-12-22: `npx vitest run tests/unit/sim/hubBleach.test.ts` (9 of 9) |
| The chosen Zone starts | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| A locked Zone stays closed | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| Not from elsewhere | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| A Zone from start to end | Unit test (`tests/unit/sim/sectorTransitions.test.ts`, `tests/unit/sim/lateSectors.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| Game closed on floor 2 | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| Death on floor 2 | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| Replay | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| Zones missing | `tests/unit/hud/outpostGate.test.ts`, `tests/unit/sim/sectorTransitions.test.ts`, `tests/browser/hubServices.browser.test.ts`, `tests/e2e/sector-transitions.spec.ts` | Collex-9wpb | Tests passed 2026-12-22. Owner approved the gate panels for Outposts II to V on 2026-12-22. |
| Signature missing | `tests/unit/hud/outpostGate.test.ts`, `tests/unit/sim/sectorTransitions.test.ts`, `tests/browser/hubServices.browser.test.ts`, `tests/e2e/sector-transitions.spec.ts` | Collex-9wpb | Tests passed 2026-12-22. Owner approved the gate panels for Outposts II to V on 2026-12-22. |
| Open | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-x2f6 | Test passed (2026-12-22) |
| Photometric glare accumulation in white void | `tests/unit/sim/lateZoneHazards.test.ts` | Collex-ta5j.2 | Passed 2026-12-22 at commit 94ff7e6: `npx vitest run tests/unit/sim/lateZoneHazards.test.ts` (20 of 20) |
| CAD wireframe grid alignment snapping and cover | `tests/unit/sim/lateZoneHazards.test.ts` | Collex-ta5j.3 | Passed 2026-12-22 at commit 94ff7e6: `npx vitest run tests/unit/sim/lateZoneHazards.test.ts` (20 of 20) |
| Cryo-lock freezing hazard and thermal refraction pacing | `tests/unit/sim/lateZoneHazards.test.ts` | Collex-ta5j.4 | Passed 2026-12-22 at commit 94ff7e6: `npx vitest run tests/unit/sim/lateZoneHazards.test.ts` (20 of 20) |
| Every service has a button | `tests/browser/outpostServices.browser.test.ts` | Collex-ta5j.6 | Passed 2026-12-22 |
| The services of Outpost IV work from the panels | `tests/browser/outpostServices.browser.test.ts` | Collex-ta5j.6 | Passed 2026-12-22 |
| A closed service names the reason | `tests/browser/outpostServices.browser.test.ts` | Collex-ta5j.6 | Passed 2026-12-22 |
| One calibration at a time | `tests/browser/outpostServices.browser.test.ts` | Collex-ta5j.6 | Passed 2026-12-22 |
| Chain of conversions | `tests/unit/sim/outpostMoneyLoops.test.ts` | Collex-ta5j.6 | Passed 2026-12-22 |
| Bought and brought back | `tests/unit/sim/outpostMoneyLoops.test.ts` | Collex-ta5j.6 | Passed 2026-12-22 |
| The lamps count the warning | `tests/unit/fx/sectors/zoneHazards.test.ts` | Collex-dj57 | Vitest passed 2026-12-23 — the lamps light up one after another and all burn at the end |
| Cover is visible | `tests/unit/fx/sectors/zoneHazards.test.ts` | Collex-dj57 | Vitest passed 2026-12-23 — plates lie exactly on the squares that hit, and they swap |

## Additional checks outside the current scenarios

- Photometric glare accumulation in white void — Planned unit test (bleachedZones) — TBD — Pending implementation
- CAD wireframe grid alignment snapping and cover — Planned unit test (bleachedZones) — TBD — Pending implementation
- Cryo-lock freezing hazard and thermal refraction pacing — Planned unit test (bleachedZones) — TBD — Pending implementation

Owner review 21 on 23 December 2026 — Review again. Distinguish the Astrolabe Abyss effect from its warning before enabling all six for playtesting only.

Collex-cy1p · Decision 21. Debug → REVIEW starts at the first floor device with enemies cleared. All six seed 7 worlds warn and complete a cycle within 420 steps. Six WebGL 2 checks passed with the capture enabled, including the first active amber frame and no additional shader compilation. Owner playtest pending.
