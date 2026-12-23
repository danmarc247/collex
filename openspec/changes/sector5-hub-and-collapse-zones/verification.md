# Verification Traceability: sector5-hub-and-collapse-zones

The [six hazard pairs](../../../docs/engineering/media/decisions/late-hazards.png)
show the last warning frame above the first effect frame. The WebGL 2
test isolates the effects layer. Only the test world enables these
hazards. They remain off during normal play until visual review. Hub
collapse and Wet Room conduction are separate outstanding mechanics.

On 23 December, 102 checks passed across lateZoneHazards, outpostGateBeats
and sectorTransitions. Six Chromium checks passed with
`VITE_REVIEW_SHOTS=../../docs/engineering/media/decisions npm run test:browser -- sectorEffects.browser`.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Hub integrity degrades on Act V trigger | Planned check in `tests/unit/sim/lateSectors.test.ts` | Collex-lmux | Pending implementation |
| Splintered web struts collapse under load | `tests/unit/sim/lateZoneHazards.test.ts`, `tests/browser/sectorEffects.browser.test.ts` | Collex-7tlk | PASS 2026-12-23 with opt-in simulation and rendering. One hit after the warning, slower walking and a return to idle after 180 active steps. |
| Synaptic surge inflicts electrical buildup | `tests/unit/sim/lateZoneHazards.test.ts`, `tests/browser/sectorEffects.browser.test.ts` | Collex-7tlk | PASS 2026-12-23 with opt-in simulation and rendering. Each of the three pulses increased shock buildup. |
| Wet room chamber floods and conducts current | Planned check in `tests/unit/sim/lateSectors.test.ts` | Collex-lmux | Pending implementation |
| A Zone from start to end | Unit test (`tests/unit/sim/sectorTransitions.test.ts`, `tests/unit/sim/lateSectors.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| Ludo at the last gate | `tests/unit/hud/outpostGateBeats.test.ts` | Collex-nlrc | PASS 2026-12-23 on main. Outpost V plays the Ludo knot once across three gate visits after clearance and never after only two Zones. |
| A condition is missing | `tests/unit/hud/outpostGate.test.ts`, `tests/unit/sim/sectorTransitions.test.ts`, `tests/browser/hubServices.browser.test.ts`, `tests/e2e/sector-transitions.spec.ts` | Collex-9wpb | Tests passed 2026-12-22. Owner approved the gate panels for Outposts II to V on 2026-12-22. |
| All conditions met | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| Back to an old Zone | Unit test (`tests/unit/sim/sectorTransitions.test.ts`) | Collex-dfz0 | Test passed (2026-12-22) |
| A ring beam hits once | `tests/unit/sim/lateZoneHazards.test.ts` | Collex-cdp0.3 | Passed 2026-12-22 at commit 94ff7e6: `npx vitest run tests/unit/sim/lateZoneHazards.test.ts` (20 of 20) |

Owner review 21 on 23 December 2026 — Review again. Distinguish the Astrolabe Abyss effect from its warning before enabling all six for playtesting only.
