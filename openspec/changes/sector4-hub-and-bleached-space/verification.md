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
| Photometric glare accumulation in white void | Planned unit test (bleachedZones) | TBD | Pending implementation |
| CAD wireframe grid alignment snapping and cover | Planned unit test (bleachedZones) | TBD | Pending implementation |
| Cryo-lock freezing hazard and thermal refraction pacing | Planned unit test (bleachedZones) | TBD | Pending implementation |
