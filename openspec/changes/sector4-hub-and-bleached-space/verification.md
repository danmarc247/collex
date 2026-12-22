# Verification Traceability: sector4-hub-and-bleached-space

Planned test targets:
- Unit suite: `hubBleach.test.ts`, `bleachedZones.test.ts` (hub calibration tier progression, photometric glare accumulation, CAD wireframe alignment snapping, cryo-lock freeze hazard determinism)
- Browser suite: `bleachedZones.browser.test.ts` (TSL high-key white emission, wireframe grid projection, frost monolith refraction, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Hub blueprint catalog and calibration tier progression | Planned unit test (hubBleach) | TBD | Pending implementation |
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
| Zones missing | Unit test of the closed way (`tests/unit/sim/sectorTransitions.test.ts`); the text on the gate panel comes with the panel | Collex-9wpb | Closed way: test passed (2026-12-22). Panel text: not on `main` yet, waits for the owner |
| Signature missing | Unit test of the closed way (`tests/unit/sim/sectorTransitions.test.ts`); the text on the gate panel comes with the panel | Collex-9wpb | Closed way: test passed (2026-12-22). Panel text: not on `main` yet, waits for the owner |
| Open | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-x2f6 | Test passed (2026-12-22) |
