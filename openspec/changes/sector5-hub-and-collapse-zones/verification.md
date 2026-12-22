# Verification Traceability: sector5-hub-and-collapse-zones

Planned test targets:
- Unit suite: `collapse.test.ts` (hub integrity, splintered web fracture, astrolabe alignment, synaptic surge, wet room flooding)
- Browser suite: `collapseZones.browser.test.ts` (rendering, hazard shaders, webgpu fallback)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Hub integrity degrades on Act V trigger | Planned check in `tests/unit/sim/lateSectors.test.ts` | Collex-lmux | Pending implementation |
| Splintered web struts collapse under load | Planned check in `tests/unit/sim/lateSectors.test.ts` | Collex-lmux | Pending implementation |
| Synaptic surge inflicts electrical buildup | Planned check in `tests/unit/sim/lateSectors.test.ts` | Collex-lmux | Pending implementation |
| Wet room chamber floods and conducts current | Planned check in `tests/unit/sim/lateSectors.test.ts` | Collex-lmux | Pending implementation |
| A Zone from start to end | Unit test (`tests/unit/sim/sectorTransitions.test.ts`, `tests/unit/sim/lateSectors.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| Ludo at the last gate | Planned unit test (`tests/unit/hud/outpostGateBeats.test.ts`), built on `impl/sector45-route` | Collex-nlrc | On the branch: test passed (2026-12-22). Not on `main` yet: the owner reads the text of Outposts III to V first |
| A condition is missing | `tests/unit/hud/outpostGate.test.ts`, `tests/unit/sim/sectorTransitions.test.ts`, `tests/browser/hubServices.browser.test.ts`, `tests/e2e/sector-transitions.spec.ts` | Collex-9wpb | Tests passed 2026-12-22. Owner approved the gate panels for Outposts II to V on 2026-12-22. |
| All conditions met | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| Back to an old Zone | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| A ring beam hits once | `tests/unit/sim/lateZoneHazards.test.ts` | Collex-cdp0.3 | Passed 2026-12-22 at commit 94ff7e6: `npx vitest run tests/unit/sim/lateZoneHazards.test.ts` (20 of 20) |
