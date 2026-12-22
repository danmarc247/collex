# Verification Traceability: class-arc-technician

Planned test targets:
- Unit suite: `arcTechnician.test.ts` (capacitor buildup, overdrive, chain-lightning arcs, shock amplification, blink-dodge)
- Browser suite: `arcTechnician.browser.test.ts` (TSL arc rendering, static debt glow, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Capacitor accumulates static debt on skill use | Planned check in `tests/unit/sim/chassisProfiles.test.ts` | Collex-lmux | Pending implementation |
| Capacitor enters overdrive when reaching threshold | Planned check in `tests/unit/sim/chassisProfiles.test.ts` | Collex-lmux | Pending implementation |
| Baton strike spawns chain-lightning arc | Planned check in `tests/unit/sim/chassisProfiles.test.ts` | Collex-lmux | Pending implementation |
| Shock ailment amplifies incoming hit damage | Planned check in `tests/unit/sim/chassisProfiles.test.ts` | Collex-lmux | Pending implementation |
| Blink-dodge repositions player deterministically | Planned check in `tests/unit/sim/chassisProfiles.test.ts` | Collex-lmux | Pending implementation |

## Additional checks outside the current scenarios

- Player TSL glow reflects static debt capacitor state — Planned browser test (arcTechnician) — TBD — Pending implementation
- Chain-lightning arcs render correctly in WebGL 2 fallback — Planned browser test (arcTechnician) — TBD — Pending implementation
