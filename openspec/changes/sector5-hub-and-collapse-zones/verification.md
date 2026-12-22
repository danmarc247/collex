# Verification Traceability: sector5-hub-and-collapse-zones

Planned test targets:
- Unit suite: `collapse.test.ts` (hub integrity, splintered web fracture, astrolabe alignment, synaptic surge, wet room flooding)
- Browser suite: `collapseZones.browser.test.ts` (rendering, hazard shaders, webgpu fallback)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Hub integrity degrades on Act V trigger | Planned check in `tests/unit/sim/lateSectors.test.ts` | Collex-lmux | Pending implementation |
| Splintered web struts collapse under load | Planned check in `tests/unit/sim/lateSectors.test.ts` | Collex-lmux | Pending implementation |
| Astrolabe rings rotate and align platforms | Planned check in `tests/unit/sim/lateSectors.test.ts` | Collex-lmux | Pending implementation |
| Synaptic surge inflicts electrical buildup | Planned check in `tests/unit/sim/lateSectors.test.ts` | Collex-lmux | Pending implementation |
| Wet room chamber floods and conducts current | Planned check in `tests/unit/sim/lateSectors.test.ts` | Collex-lmux | Pending implementation |
| A Zone from start to end | Unit test (`tests/unit/sim/sectorTransitions.test.ts`, `tests/unit/sim/lateSectors.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| Ludo at the last gate | Unit test (`tests/unit/hud/outpostGateBeats.test.ts`) | Collex-nlrc | Test passed (2026-12-22) |
| A condition is missing | Unit tests (`tests/unit/sim/sectorTransitions.test.ts`, `tests/unit/hud/outpostGate.test.ts`) | Collex-9wpb | Test passed (2026-12-22); the look waits for the owner |
| All conditions met | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| Back to an old Zone | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
