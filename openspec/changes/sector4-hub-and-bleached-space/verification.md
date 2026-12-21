# Verification Traceability: sector4-hub-and-bleached-space

Planned test targets:
- Unit suite: `hubBleach.test.ts` (hub calibration tier progression), `lateZoneHazards.test.ts` (glare, drafting grid, cryo field)
- Browser suite: `bleachedZones.browser.test.ts` (TSL high-key white emission, wireframe grid projection, frost monolith refraction, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Hub blueprint catalog and calibration tier progression | Planned unit test (hubBleach) | TBD | Pending implementation |
| Photometric glare accumulation in white void | `tests/unit/sim/lateZoneHazards.test.ts` | Collex-ta5j.2 | Passed 2026-12-22 at commit 94ff7e6: `npx vitest run tests/unit/sim/lateZoneHazards.test.ts` (20 of 20) |
| CAD wireframe grid alignment snapping and cover | `tests/unit/sim/lateZoneHazards.test.ts` | Collex-ta5j.3 | Passed 2026-12-22 at commit 94ff7e6: `npx vitest run tests/unit/sim/lateZoneHazards.test.ts` (20 of 20) |
| Cryo-lock freezing hazard and thermal refraction pacing | `tests/unit/sim/lateZoneHazards.test.ts` | Collex-ta5j.4 | Passed 2026-12-22 at commit 94ff7e6: `npx vitest run tests/unit/sim/lateZoneHazards.test.ts` (20 of 20) |
