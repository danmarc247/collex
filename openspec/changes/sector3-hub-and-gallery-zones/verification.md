# Verification Traceability: sector3-hub-and-gallery-zones

Planned test targets:
- Unit suite: `sector3.test.ts` (hub init, triptych light walls, laser raycast hazards, determinism)
- Browser suite: `sector3.browser.test.ts` (mirror-floor reflections, laser beams, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Bloom gallery zone loads with refractive flora traits | `tests/unit/sim/sector3Live.test.ts` | Collex-or6m | Partial: flora obstacles verified, bloom color grading is not applied to scene lighting |
| Triptych monolith light wall blocks path until synchronized | `tests/unit/sim/sector3Live.test.ts` | Collex-or6m | vitest pass, `npm run verify` 2026-12-21 |
| Polarized prism laser deals deterministic damage on intersection | `tests/unit/sim/sector3Live.test.ts` | Collex-or6m | vitest pass, `npm run verify` 2026-12-21 |
| Hub gallery initializes with safe zones and portal anchors | `tests/unit/sim/sector3Live.test.ts` | Collex-or6m | vitest pass, `npm run verify` 2026-12-21 |

## Additional checks outside the current scenarios

- Mirror-floor reflection renders correctly on WebGPU and WebGL 2 — Planned browser test (sector3) — TBD — Pending implementation
- Laser beam hazards emit accurate light and hazard particles — Planned browser test (sector3) — TBD — Pending implementation
