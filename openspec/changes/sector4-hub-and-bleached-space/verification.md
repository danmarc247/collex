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
| Cryo-lock hazard accumulation and freeze | Planned check in `tests/unit/sim/hazardTicks.test.ts` | Collex-lmux | Pending |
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

## Additional checks outside the current scenarios

- Photometric glare accumulation in white void — Planned unit test (bleachedZones) — TBD — Pending implementation
- CAD wireframe grid alignment snapping and cover — Planned unit test (bleachedZones) — TBD — Pending implementation
- Cryo-lock freezing hazard and thermal refraction pacing — Planned unit test (bleachedZones) — TBD — Pending implementation
