# Verification Traceability: sector4-hub-and-bleached-space

Planned test targets:
- Unit suite: `hubBleach.test.ts` (hub calibration tier progression), `lateZoneHazards.test.ts` (glare, drafting grid, cryo field)
- Browser suite: `bleachedZones.browser.test.ts` (TSL high-key white emission, wireframe grid projection, frost monolith refraction, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Hub blueprint catalog and calibration tier progression | Planned unit test (hubBleach) | TBD | Pending implementation |
| Photometric glare accumulation in white void | `tests/unit/sim/lateZoneHazards.test.ts` | Collex-ta5j.2 | unit test |
| CAD wireframe grid alignment snapping and cover | `tests/unit/sim/lateZoneHazards.test.ts` | Collex-ta5j.3 | unit test |
| Cryo-lock freezing hazard and thermal refraction pacing | `tests/unit/sim/lateZoneHazards.test.ts` | Collex-ta5j.4 | unit test |
